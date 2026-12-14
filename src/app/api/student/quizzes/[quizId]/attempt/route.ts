import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { assertStudentEnrolled, handleApiError, requireApiAuth } from "@/lib/rbac";
import { quizAttemptSchema } from "@/lib/validators";
import { syncStudentSubjectInternal } from "@/services/internal-marks.service";
import { syncStudentSubjectRisk } from "@/services/risk-engine.service";
import { generateStudentSubjectAnalytics } from "@/services/analytics.service";
import { notifyUser } from "@/services/notification.service";

export async function POST(
  request: Request,
  context: { params: Promise<{ quizId: string }> }
) {
  try {
    const user = await requireApiAuth(["STUDENT"]);
    if (!user.studentProfileId) {
      return NextResponse.json({ error: "Student profile missing" }, { status: 403 });
    }

    const { quizId } = await context.params;
    const quiz = await prisma.quiz.findUnique({
      where: { id: quizId },
      include: { questions: true },
    });

    if (!quiz || !quiz.isPublished) {
      return NextResponse.json({ error: "Quiz not found" }, { status: 404 });
    }

    await assertStudentEnrolled(user.studentProfileId, quiz.subjectId);

    const now = new Date();
    if (now < quiz.opensAt || now > quiz.closesAt) {
      return NextResponse.json({ error: "This quiz is not currently open for submissions." }, { status: 400 });
    }

    const existingAttempt = await prisma.quizAttempt.findUnique({
      where: { quizId_studentId: { quizId, studentId: user.studentProfileId } },
    });
    if (existingAttempt?.submittedAt) {
      return NextResponse.json({ error: "You have already submitted this quiz." }, { status: 409 });
    }

    const body = await request.json();
    const parsed = quizAttemptSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid answers payload" }, { status: 400 });
    }

    let score = 0;
    let maxScore = 0;
    for (const q of quiz.questions) {
      maxScore += q.marks;
      const chosen = parsed.data.answers[q.id];
      if (typeof chosen === "number" && chosen === q.correctOptionIndex) {
        score += q.marks;
      }
    }

    const attempt = await prisma.quizAttempt.upsert({
      where: { quizId_studentId: { quizId, studentId: user.studentProfileId } },
      update: {
        answers: parsed.data.answers,
        score,
        maxScore,
        submittedAt: now,
      },
      create: {
        quizId,
        studentId: user.studentProfileId,
        answers: parsed.data.answers,
        score,
        maxScore,
        submittedAt: now,
      },
    });

    await syncStudentSubjectInternal(user.studentProfileId, quiz.subjectId);
    await syncStudentSubjectRisk(user.studentProfileId, quiz.subjectId);
    await generateStudentSubjectAnalytics(user.studentProfileId, quiz.subjectId);

    await notifyUser({
      userId: user.userId,
      title: `Quiz Submitted: ${quiz.title}`,
      message: `Score recorded: ${score}/${maxScore}. Answer key unlocks after quiz closure.`,
      type: "QUIZ",
      link: "/student?tab=quizzes",
    });

    // Return score only; correct answers remain withheld until quiz.closesAt
    return NextResponse.json({
      attempt: {
        id: attempt.id,
        score: attempt.score,
        maxScore: attempt.maxScore,
        submittedAt: attempt.submittedAt,
      },
      answersRevealed: false,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
