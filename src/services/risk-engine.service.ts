import { prisma } from "@/lib/prisma";
import type { RiskLevel } from "@prisma/client";
import { DEFAULT_RISK_THRESHOLDS, type RiskThresholds } from "@/types/academic";

export interface RiskEvaluationInput {
  attendancePct: number;
  internalMarksPct: number; // 0..100 normalized internal marks percentage
  missingAssignmentsCount: number;
  recentScoreDeltaPct: number; // e.g. -15 means 15% drop between earlier & latest assessments
}

export interface RiskEvaluationResult {
  riskLevel: RiskLevel;
  reasons: string[];
  recommendedActions: string[];
  advisoryNote: string;
}

/**
 * Pure, explainable rule-based Academic Risk Engine.
 * Indicators remain strictly advisory for teacher/faculty-advisor review.
 */
export function evaluateAcademicRisk(
  input: RiskEvaluationInput,
  thresholds: RiskThresholds = DEFAULT_RISK_THRESHOLDS
): RiskEvaluationResult {
  const reasons: string[] = [];
  const recommendedActions: string[] = [];
  let severityScore = 0;

  if (input.attendancePct < 75) {
    reasons.push(
      `Critical attendance (${input.attendancePct.toFixed(1)}%) — below 75% minimum even with AR2025 medical condonation.`
    );
    recommendedActions.push(
      "Schedule immediate Faculty Advisor counseling and check AR2025 Clause 11.4 medical condonation documentation."
    );
    severityScore += 3;
  } else if (input.attendancePct < thresholds.attendanceWarning) {
    reasons.push(
      `Attendance (${input.attendancePct.toFixed(1)}%) is below the AR2025 ${thresholds.attendanceWarning}% eligibility threshold.`
    );
    recommendedActions.push(
      "Issue attendance recovery target so the student crosses 80% before End-Semester eligibility lock."
    );
    severityScore += 2;
  }

  if (input.internalMarksPct > 0 && input.internalMarksPct < thresholds.marksWarningPct) {
    reasons.push(
      `Continuous assessment standing (${input.internalMarksPct.toFixed(1)}%) is below the ${thresholds.marksWarningPct}% support threshold.`
    );
    recommendedActions.push(
      "Assign targeted remedial practice sheets and pair with peer/faculty mentoring hours."
    );
    severityScore += 2;
  }

  if (input.missingAssignmentsCount >= thresholds.missingAssignmentsLimit) {
    reasons.push(
      `${input.missingAssignmentsCount} overdue assignment(s) have not been submitted.`
    );
    recommendedActions.push(
      "Set a structured catch-up submission window for missing assignments."
    );
    severityScore += 2;
  } else if (input.missingAssignmentsCount === 1) {
    reasons.push(`1 overdue assignment is pending submission.`);
    recommendedActions.push("Send reminder for the 1 overdue assignment.");
    severityScore += 1;
  }

  if (input.recentScoreDeltaPct <= -12) {
    reasons.push(
      `Assessment scores declined by ${Math.abs(input.recentScoreDeltaPct).toFixed(1)}% compared to earlier work.`
    );
    recommendedActions.push(
      "Review recent unit topics with the student to address conceptual gaps."
    );
    severityScore += 1;
  }

  let riskLevel: RiskLevel = "LOW";
  if (severityScore >= 4) {
    riskLevel = "HIGH";
  } else if (severityScore >= 2) {
    riskLevel = "MEDIUM";
  }

  if (recommendedActions.length === 0) {
    recommendedActions.push("Maintain current study cadence and regular class attendance.");
  }

  const advisoryNote =
    riskLevel === "HIGH"
      ? "Advisory Only: High support priority based on current rules. Predictions are indicative—final intervention decisions belong to the course instructor."
      : riskLevel === "MEDIUM"
      ? "Advisory Only: Moderate support recommended. Predictions are indicative—final decisions belong to the course instructor."
      : "Advisory Only: Student is currently meeting AR2025 continuous assessment and attendance benchmarks.";

  return { riskLevel, reasons, recommendedActions, advisoryNote };
}

export function deriveRecommendedActionsFromReasons(reasons: string[]): string[] {
  const actions: string[] = [];
  for (const r of reasons) {
    const lower = r.toLowerCase();
    if (lower.includes("attendance")) {
      actions.push("Schedule Faculty Advisor attendance review & verify AR2025 condonation/on-duty records.");
    } else if (lower.includes("assignment")) {
      actions.push("Open a catch-up submission plan for overdue assignment(s).");
    } else if (lower.includes("continuous assessment")) {
      actions.push("Recommend targeted remedial tutoring for weak assessment components.");
    } else if (lower.includes("declined")) {
      actions.push("Conduct topic-level revision check-in on recent units.");
    }
  }
  return actions.length > 0
    ? Array.from(new Set(actions))
    : ["Continue current learning pace and regular attendance."];
}

export async function syncStudentSubjectRisk(studentId: string, subjectId: string) {
  const [internal, assignments, quizAttempts, settings] = await Promise.all([
    prisma.internalAssessment.findUnique({
      where: { studentId_subjectId: { studentId, subjectId } },
    }),
    prisma.assignment.findMany({
      where: { subjectId, dueDate: { lt: new Date() } },
      include: { submissions: { where: { studentId } } },
    }),
    prisma.quizAttempt.findMany({
      where: { studentId, quiz: { subjectId }, submittedAt: { not: null } },
      orderBy: { submittedAt: "asc" },
    }),
    prisma.academicSetting.findUnique({ where: { id: "default" } }),
  ]);

  const thresholds = (settings?.riskThresholds as unknown as RiskThresholds) ?? DEFAULT_RISK_THRESHOLDS;
  const missingAssignmentsCount = assignments.filter((a) => a.submissions.length === 0).length;

  let recentScoreDeltaPct = 0;
  if (quizAttempts.length >= 2) {
    const first = quizAttempts[0];
    const last = quizAttempts[quizAttempts.length - 1];
    const firstPct = first.maxScore > 0 ? (first.score / first.maxScore) * 100 : 0;
    const lastPct = last.maxScore > 0 ? (last.score / last.maxScore) * 100 : 0;
    recentScoreDeltaPct = lastPct - firstPct;
  }

  const attendancePct = internal?.attendancePct ?? 100;
  const internalMarksPct = internal ? (internal.totalMarks / 40) * 100 : 0;

  const evaluation = evaluateAcademicRisk(
    {
      attendancePct,
      internalMarksPct,
      missingAssignmentsCount,
      recentScoreDeltaPct,
    },
    thresholds
  );

  return prisma.academicRiskIndicator.upsert({
    where: { studentId_subjectId: { studentId, subjectId } },
    update: {
      riskLevel: evaluation.riskLevel,
      reasons: evaluation.reasons,
      advisoryNote: evaluation.advisoryNote,
    },
    create: {
      studentId,
      subjectId,
      riskLevel: evaluation.riskLevel,
      reasons: evaluation.reasons,
      advisoryNote: evaluation.advisoryNote,
    },
  });
}
