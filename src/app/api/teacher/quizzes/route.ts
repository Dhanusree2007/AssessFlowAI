import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  assertTeacherAssignedToSubject,
  handleApiError,
  requireApiAuth,
} from "@/lib/rbac";
import { quizCreateSchema } from "@/lib/validators";
import { notifySubjectStudents } from "@/services/notification.service";

export async function POST(request: Request) {
  try {
    const user = await requireApiAuth(["TEACHER"]);
    const body = await request.json();
    const parsed = quizCreateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid quiz payload" },
        { status: 400 }
      );
    }

    const data = parsed.data;
    await assertTeacherAssignedToSubject(user.teacherProfileId, data.subjectId);

    const opensAt = new Date(data.opensAt);
    const closesAt = new Date(data.closesAt);
    if (closesAt <= opensAt) {
      return NextResponse.json({ error: "Quiz closing time must be after opening time." }, { status: 400 });
    }

    const totalMarks = data.questions.reduce((acc, q) => acc + q.marks, 0);

    const quiz = await prisma.quiz.create({
      data: {
        subjectId: data.subjectId,
        title: data.title,
        description: data.description ?? null,
        durationMinutes: data.durationMinutes,
        maxMarks: totalMarks,
        opensAt,
        closesAt,
        createdById: user.userId,
        questions: {
          create: data.questions.map((q, idx) => ({
            orderIndex: idx,
            prompt: q.prompt,
            options: q.options,
            correctOptionIndex: Math.min(q.correctOptionIndex, q.options.length - 1),
            explanation: q.explanation ?? null,
            marks: q.marks,
          })),
        },
      },
      include: { questions: true },
    });

    await notifySubjectStudents({
      subjectId: data.subjectId,
      title: `New Timed Quiz: ${data.title}`,
      message: `${data.durationMinutes} min • Closes ${closesAt.toLocaleDateString("en-IN")}.`,
      type: "QUIZ",
      link: "/student?tab=quizzes",
    });

    return NextResponse.json({ quiz }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
