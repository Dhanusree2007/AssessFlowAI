import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  assertTeacherAssignedToSubject,
  handleApiError,
  requireApiAuth,
} from "@/lib/rbac";
import { assignmentCreateSchema, assignmentGradeSchema } from "@/lib/validators";
import { syncStudentSubjectInternal } from "@/services/internal-marks.service";
import { syncStudentSubjectRisk } from "@/services/risk-engine.service";
import { generateStudentSubjectAnalytics } from "@/services/analytics.service";
import { notifySubjectStudents, notifyUser } from "@/services/notification.service";

export async function POST(request: Request) {
  try {
    const user = await requireApiAuth(["TEACHER"]);
    const body = await request.json();
    const parsed = assignmentCreateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid assignment payload" },
        { status: 400 }
      );
    }

    await assertTeacherAssignedToSubject(user.teacherProfileId, parsed.data.subjectId);

    const assignment = await prisma.assignment.create({
      data: {
        subjectId: parsed.data.subjectId,
        title: parsed.data.title,
        description: parsed.data.description,
        maxMarks: parsed.data.maxMarks,
        dueDate: new Date(parsed.data.dueDate),
        createdById: user.userId,
      },
    });

    await notifySubjectStudents({
      subjectId: parsed.data.subjectId,
      title: `New Assignment: ${parsed.data.title}`,
      message: `Due on ${new Date(parsed.data.dueDate).toLocaleDateString("en-IN")} (${parsed.data.maxMarks} marks).`,
      type: "ASSIGNMENT",
      link: "/student?tab=assignments",
    });

    return NextResponse.json({ assignment }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(request: Request) {
  try {
    const user = await requireApiAuth(["TEACHER"]);
    const body = await request.json();
    const parsed = assignmentGradeSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid grading payload" },
        { status: 400 }
      );
    }

    const existing = await prisma.assignmentSubmission.findUnique({
      where: { id: parsed.data.submissionId },
      include: {
        assignment: { select: { subjectId: true, title: true, maxMarks: true } },
        student: { select: { id: true, userId: true } },
      },
    });

    if (!existing) {
      return NextResponse.json({ error: "Submission not found" }, { status: 404 });
    }

    await assertTeacherAssignedToSubject(user.teacherProfileId, existing.assignment.subjectId);

    if (parsed.data.marks > existing.assignment.maxMarks) {
      return NextResponse.json(
        { error: `Marks cannot exceed ${existing.assignment.maxMarks}` },
        { status: 400 }
      );
    }

    const updated = await prisma.assignmentSubmission.update({
      where: { id: existing.id },
      data: {
        marks: parsed.data.marks,
        feedback: parsed.data.feedback ?? null,
        status: "GRADED",
        gradedAt: new Date(),
      },
    });

    await syncStudentSubjectInternal(existing.studentId, existing.assignment.subjectId);
    await syncStudentSubjectRisk(existing.studentId, existing.assignment.subjectId);
    await generateStudentSubjectAnalytics(existing.studentId, existing.assignment.subjectId);

    await notifyUser({
      userId: existing.student.userId,
      title: `Assignment Graded: ${existing.assignment.title}`,
      message: `You scored ${parsed.data.marks}/${existing.assignment.maxMarks}.`,
      type: "MARKS",
      link: "/student?tab=assignments",
    });

    return NextResponse.json({ submission: updated });
  } catch (error) {
    return handleApiError(error);
  }
}
