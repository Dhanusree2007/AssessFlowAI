import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import {
  assertTeacherAssignedToSubject,
  handleApiError,
  requireApiAuth,
} from "@/lib/rbac";
import { syncStudentSubjectInternal } from "@/services/internal-marks.service";
import { syncStudentSubjectRisk } from "@/services/risk-engine.service";
import { generateStudentSubjectAnalytics } from "@/services/analytics.service";
import { notifyUser } from "@/services/notification.service";
import { round2 } from "@/lib/utils";

const reviewActionSchema = z.object({
  labRecordId: z.string().min(1),
  action: z.enum(["APPROVE_AI", "EDIT_AI", "REJECT_MANUAL"]).default("EDIT_AI"),
  marks: z.coerce.number().min(0).max(100).optional(),
  criterionScores: z
    .array(
      z.object({
        criterionId: z.string(),
        criterion: z.string(),
        maxPoints: z.coerce.number(),
        finalScore: z.coerce.number().min(0),
      })
    )
    .optional(),
  feedback: z.string().trim().max(2000).optional(),
});

const rubricUpdateSchema = z.object({
  subjectId: z.string().min(1),
  rubric: z
    .array(
      z.object({
        id: z.string().min(1),
        criterion: z.string().trim().min(2).max(100),
        description: z.string().trim().min(2).max(300),
        maxPoints: z.coerce.number().min(0.5).max(10),
      })
    )
    .min(1),
});

export async function PATCH(request: Request) {
  try {
    const user = await requireApiAuth(["TEACHER"]);
    const body = await request.json();
    const parsed = reviewActionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid lab review payload" },
        { status: 400 }
      );
    }

    const lab = await prisma.labRecord.findUnique({
      where: { id: parsed.data.labRecordId },
      include: { student: { select: { userId: true } } },
    });
    if (!lab) {
      return NextResponse.json({ error: "Lab record not found" }, { status: 404 });
    }

    await assertTeacherAssignedToSubject(user.teacherProfileId, lab.subjectId);

    const { action } = parsed.data;

    // Prevent duplicate identical AI approval
    if (action === "APPROVE_AI" && lab.teacherDecision === "APPROVED_AI" && lab.status === "GRADED") {
      return NextResponse.json(
        { error: "AI evaluation has already been approved for this lab record." },
        { status: 409 }
      );
    }

    let finalMarks = 0;
    let aiEvaluationStatus = lab.aiEvaluationStatus;
    let teacherDecision = "MANUAL_OVERRIDE";
    let historyAction = "TEACHER_REJECTED_MANUAL";
    let updatedCriterionScores = lab.aiCriterionScores;

    if (action === "APPROVE_AI") {
      if (lab.aiTotalMarks === null || lab.aiTotalMarks === undefined) {
        return NextResponse.json(
          { error: "No provisional AI score exists to approve. Please evaluate manually." },
          { status: 400 }
        );
      }
      finalMarks = round2(Math.min(lab.maxMarks, Math.max(0, lab.aiTotalMarks)));
      aiEvaluationStatus = "APPROVED";
      teacherDecision = "APPROVED_AI";
      historyAction = "TEACHER_APPROVED";
    } else if (action === "EDIT_AI") {
      if (parsed.data.criterionScores && parsed.data.criterionScores.length > 0) {
        const clamped = parsed.data.criterionScores.map((c) => ({
          ...c,
          finalScore: round2(Math.min(c.maxPoints, Math.max(0, c.finalScore))),
        }));
        finalMarks = round2(
          Math.min(
            lab.maxMarks,
            clamped.reduce((a, c) => a + c.finalScore, 0)
          )
        );
        updatedCriterionScores = clamped as unknown as object;
      } else {
        if (parsed.data.marks === undefined || Number.isNaN(parsed.data.marks)) {
          return NextResponse.json({ error: "Marks are required when editing evaluation." }, { status: 400 });
        }
        finalMarks = round2(Math.min(lab.maxMarks, Math.max(0, parsed.data.marks)));
      }
      aiEvaluationStatus = lab.submissionType === "PDF" ? "EDITED" : "APPROVED";
      teacherDecision = "EDITED_AI";
      historyAction = "TEACHER_EDITED";
    } else {
      // REJECT_MANUAL
      if (parsed.data.marks === undefined || Number.isNaN(parsed.data.marks)) {
        return NextResponse.json(
          { error: "Manual marks are required when rejecting AI evaluation." },
          { status: 400 }
        );
      }
      finalMarks = round2(Math.min(lab.maxMarks, Math.max(0, parsed.data.marks)));
      aiEvaluationStatus = "REJECTED";
      teacherDecision = "MANUAL_OVERRIDE";
      historyAction = "TEACHER_REJECTED_MANUAL";
    }

    const finalFeedback =
      parsed.data.feedback?.trim() ||
      (action === "APPROVE_AI" ? lab.aiSuggestedFeedback : null) ||
      lab.feedback ||
      null;

    const updated = await prisma.labRecord.update({
      where: { id: lab.id },
      data: {
        marks: finalMarks,
        feedback: finalFeedback,
        aiEvaluationStatus,
        aiCriterionScores: updatedCriterionScores ?? undefined,
        teacherDecision,
        reviewedById: user.userId,
        status: "GRADED",
        reviewedAt: new Date(),
      },
    });

    await prisma.labEvaluationHistory.create({
      data: {
        labRecordId: lab.id,
        actorId: user.userId,
        actorName: user.name,
        actorRole: user.role,
        action: historyAction,
        provisionalMarks: lab.aiTotalMarks,
        finalMarks,
        notes: finalFeedback ?? undefined,
      },
    });

    await syncStudentSubjectInternal(lab.studentId, lab.subjectId);
    await syncStudentSubjectRisk(lab.studentId, lab.subjectId);
    await generateStudentSubjectAnalytics(lab.studentId, lab.subjectId);

    await notifyUser({
      userId: lab.student.userId,
      title: `Lab Experiment #${lab.experimentNo} Finalized`,
      message: `Instructor awarded ${updated.marks}/${lab.maxMarks} marks for "${lab.topic}".`,
      type: "FEEDBACK",
      link: "/student?tab=labs",
    });

    return NextResponse.json({ labRecord: updated });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PUT(request: Request) {
  try {
    const user = await requireApiAuth(["TEACHER"]);
    const body = await request.json();
    const parsed = rubricUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid lab rubric configuration" },
        { status: 400 }
      );
    }

    await assertTeacherAssignedToSubject(user.teacherProfileId, parsed.data.subjectId);

    const sum = round2(parsed.data.rubric.reduce((a, r) => a + r.maxPoints, 0));
    if (Math.abs(sum - 10) > 0.01) {
      return NextResponse.json(
        { error: `Lab rubric criteria must total 10 marks (currently ${sum}).` },
        { status: 400 }
      );
    }

    const subject = await prisma.subject.update({
      where: { id: parsed.data.subjectId },
      data: { labRubricConfig: parsed.data.rubric as unknown as object },
    });

    return NextResponse.json({ subject });
  } catch (error) {
    return handleApiError(error);
  }
}
