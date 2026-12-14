import { prisma } from "@/lib/prisma";
import { scoreToAR2025Grade } from "@/services/internal-marks.service";

export async function generateStudentSubjectAnalytics(studentId: string, subjectId: string) {
  const [internal, quizAttempts, labRecords, subject] = await Promise.all([
    prisma.internalAssessment.findUnique({
      where: { studentId_subjectId: { studentId, subjectId } },
    }),
    prisma.quizAttempt.findMany({
      where: { studentId, quiz: { subjectId }, submittedAt: { not: null } },
      orderBy: { submittedAt: "asc" },
    }),
    prisma.labRecord.findMany({
      where: { studentId, subjectId, marks: { not: null } },
      orderBy: { experimentNo: "asc" },
    }),
    prisma.subject.findUnique({ where: { id: subjectId }, select: { code: true, name: true, internalMaxMarks: true } }),
  ]);

  if (!subject) return null;

  const maxMarks = subject.internalMaxMarks || 40;
  const totalMarks = internal?.totalMarks ?? 0;
  const internalPct = maxMarks > 0 ? (totalMarks / maxMarks) * 100 : 0;
  const attendancePct = internal?.attendancePct ?? 100;

  let trendDirection: "IMPROVING" | "STABLE" | "DECLINING" = "STABLE";
  const series: number[] = [
    ...quizAttempts.map((q) => (q.maxScore > 0 ? (q.score / q.maxScore) * 100 : 0)),
    ...labRecords.map((l) => (l.maxMarks > 0 ? ((l.marks ?? 0) / l.maxMarks) * 100 : 0)),
  ];

  if (series.length >= 2) {
    const mid = Math.floor(series.length / 2);
    const earlyAvg = series.slice(0, mid).reduce((a, b) => a + b, 0) / mid;
    const lateAvg = series.slice(mid).reduce((a, b) => a + b, 0) / (series.length - mid);
    if (lateAvg - earlyAvg >= 5) trendDirection = "IMPROVING";
    else if (earlyAvg - lateAvg >= 5) trendDirection = "DECLINING";
  }

  const projectedGrade = scoreToAR2025Grade(internalPct, attendancePct);

  const summaryParts: string[] = [
    `${subject.code} (${subject.name}): Current continuous assessment standing is ${totalMarks.toFixed(1)}/${maxMarks} (${internalPct.toFixed(0)}%).`,
    `Attendance stands at ${attendancePct.toFixed(1)}% (${attendancePct >= 80 ? "meets AR2025 80% threshold" : "below AR2025 80% threshold"}).`,
  ];

  if (trendDirection === "IMPROVING") {
    summaryParts.push("Recent quiz and lab scores show an upward trajectory.");
  } else if (trendDirection === "DECLINING") {
    summaryParts.push("Recent evaluations show a downward dip; targeted revision on upcoming deliverables is advised.");
  } else {
    summaryParts.push("Performance has remained steady across recent continuous assessments.");
  }

  const metricsSnapshot = {
    totalMarks,
    maxMarks,
    internalPct: Math.round(internalPct * 10) / 10,
    attendancePct: Math.round(attendancePct * 10) / 10,
    quizCount: quizAttempts.length,
    labCount: labRecords.length,
  };

  return prisma.performanceAnalytic.upsert({
    where: { studentId_subjectId: { studentId, subjectId } },
    update: {
      summaryText: summaryParts.join(" "),
      trendDirection,
      predictedBand: projectedGrade.grade,
      metricsSnapshot,
      generatedAt: new Date(),
    },
    create: {
      studentId,
      subjectId,
      summaryText: summaryParts.join(" "),
      trendDirection,
      predictedBand: projectedGrade.grade,
      metricsSnapshot,
    },
  });
}
