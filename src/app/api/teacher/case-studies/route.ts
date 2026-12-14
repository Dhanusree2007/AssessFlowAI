import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import {
  assertTeacherAssignedToSubject,
  handleApiError,
  requireApiAuth,
} from "@/lib/rbac";
import { caseStudyCreateSchema } from "@/lib/validators";
import { syncStudentSubjectInternal } from "@/services/internal-marks.service";
import { syncStudentSubjectRisk } from "@/services/risk-engine.service";
import { generateStudentSubjectAnalytics } from "@/services/analytics.service";
import { notifySubjectStudents, notifyUser } from "@/services/notification.service";

const gradeCaseStudySchema = z.object({
  submissionId: z.string().min(1),
  rubricScores: z.record(z.string(), z.coerce.number().min(0)),
  feedback: z.string().trim().max(1500).optional(),
});

export async function POST(request: Request) {
  try {
    const user = await requireApiAuth(["TEACHER"]);
    const body = await request.json();
    const parsed = caseStudyCreateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid case study payload" },
        { status: 400 }
      );
    }

    await assertTeacherAssignedToSubject(user.teacherProfileId, parsed.data.subjectId);

    const maxMarks = parsed.data.rubrics.reduce((a, r) => a + r.maxPoints, 0);
    const caseStudy = await prisma.caseStudy.create({
      data: {
        subjectId: parsed.data.subjectId,
        title: parsed.data.title,
        scenario: parsed.data.scenario,
        dueDate: new Date(parsed.data.dueDate),
        maxMarks,
        createdById: user.userId,
        rubrics: {
          create: parsed.data.rubrics.map((r, idx) => ({
            orderIndex: idx,
            criterion: r.criterion,
            description: r.description,
            maxPoints: r.maxPoints,
          })),
        },
      },
      include: { rubrics: true },
    });

    await notifySubjectStudents({
      subjectId: parsed.data.subjectId,
      title: `New Case Study: ${parsed.data.title}`,
      message: `Rubric-based evaluation (${maxMarks} marks). Due ${new Date(parsed.data.dueDate).toLocaleDateString("en-IN")}.`,
      type: "ASSIGNMENT",
      link: "/student?tab=casestudies",
    });

    return NextResponse.json({ caseStudy }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(request: Request) {
  try {
    const user = await requireApiAuth(["TEACHER"]);
    const body = await request.json();
    const parsed = gradeCaseStudySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid rubric grading payload" }, { status: 400 });
    }

    const existing = await prisma.caseStudySubmission.findUnique({
      where: { id: parsed.data.submissionId },
      include: {
        caseStudy: { include: { rubrics: true } },
        student: { select: { id: true, userId: true } },
      },
    });
    if (!existing) {
      return NextResponse.json({ error: "Case study submission not found" }, { status: 404 });
    }

    await assertTeacherAssignedToSubject(user.teacherProfileId, existing.caseStudy.subjectId);

    let totalScore = 0;
    const clampedScores: Record<string, number> = {};
    for (const rubric of existing.caseStudy.rubrics) {
      const val = Number(parsed.data.rubricScores[rubric.id] ?? 0);
      const safeVal = Math.max(0, Math.min(rubric.maxPoints, val));
      clampedScores[rubric.id] = safeVal;
      totalScore += safeVal;
    }

    const updated = await prisma.caseStudySubmission.update({
      where: { id: existing.id },
      data: {
        rubricScores: clampedScores,
        totalScore: Math.round(totalScore * 10) / 10,
        feedback: parsed.data.feedback ?? null,
        status: "GRADED",
        gradedAt: new Date(),
      },
    });

    await syncStudentSubjectInternal(existing.studentId, existing.caseStudy.subjectId);
    await syncStudentSubjectRisk(existing.studentId, existing.caseStudy.subjectId);
    await generateStudentSubjectAnalytics(existing.studentId, existing.caseStudy.subjectId);

    await notifyUser({
      userId: existing.student.userId,
      title: `Case Study Evaluated: ${existing.caseStudy.title}`,
      message: `Rubric score: ${updated.totalScore}/${existing.caseStudy.maxMarks}.`,
      type: "FEEDBACK",
      link: "/student?tab=casestudies",
    });

    return NextResponse.json({ submission: updated });
  } catch (error) {
    return handleApiError(error);
  }
}
