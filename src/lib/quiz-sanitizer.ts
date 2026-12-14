export interface RawQuizQuestion {
  id: string;
  orderIndex: number;
  prompt: string;
  options: unknown;
  correctOptionIndex: number;
  explanation: string | null;
  marks: number;
}

export interface RawQuiz {
  id: string;
  subjectId: string;
  title: string;
  description: string | null;
  durationMinutes: number;
  maxMarks: number;
  opensAt: Date;
  closesAt: Date;
  questions: RawQuizQuestion[];
}

export interface RawQuizAttempt {
  id: string;
  answers: unknown;
  score: number;
  maxScore: number;
  submittedAt: Date | null;
}

/**
 * Strips answer keys and explanations before quiz closure so students cannot
 * inspect solutions via network payloads or page source while the quiz is open.
 */
export function sanitizeQuizForStudent(
  quiz: RawQuiz,
  attempt: RawQuizAttempt | null,
  now: Date = new Date()
) {
  const isClosed = now.getTime() > new Date(quiz.closesAt).getTime();
  const isOpen =
    now.getTime() >= new Date(quiz.opensAt).getTime() &&
    now.getTime() <= new Date(quiz.closesAt).getTime();

  return {
    id: quiz.id,
    subjectId: quiz.subjectId,
    title: quiz.title,
    description: quiz.description,
    durationMinutes: quiz.durationMinutes,
    maxMarks: quiz.maxMarks,
    opensAt: quiz.opensAt,
    closesAt: quiz.closesAt,
    isOpen,
    isClosed,
    answersRevealed: isClosed,
    attempt: attempt
      ? {
          id: attempt.id,
          score: attempt.score,
          maxScore: attempt.maxScore,
          submittedAt: attempt.submittedAt,
          answers: attempt.answers,
        }
      : null,
    questions: quiz.questions.map((q) => ({
      id: q.id,
      orderIndex: q.orderIndex,
      prompt: q.prompt,
      options: q.options,
      marks: q.marks,
      ...(isClosed
        ? {
            correctOptionIndex: q.correctOptionIndex,
            explanation: q.explanation,
          }
        : {}),
    })),
  };
}
