import { prisma } from "@/lib/prisma";
import { round2 } from "@/lib/utils";
import {
  DEFAULT_WEIGHT_CONFIG,
  type AR2025GradeResult,
  type AttendanceCalculationMode,
  type WeightConfig,
} from "@/types/academic";

export interface ComponentAverages {
  assignmentPct: number; // 0..100
  quizPct: number;       // 0..100
  caseStudyPct: number;  // 0..100
  labPct: number;        // 0..100
  attendancePct: number; // 0..100
  medicalCondonation?: boolean;
}

export interface InternalBreakdown {
  assignmentMarks: number;
  quizMarks: number;
  caseStudyMarks: number;
  labMarks: number;
  attendanceMarks: number;
  totalMarks: number;
  maxTotalMarks: number;
  attendancePct: number;
  isExamEligible: boolean;
  ar2025AttendanceBandMarks: number; // Raw 0, 1, 2, 3, or 5 per AR2025 Clause 11.3
}

/**
 * AR2025-UG(Affl.) Clause 11.3:
 * 80–85% -> 1, 86–90% -> 2, 91–95% -> 3, >95% -> 5, <80% -> 0.
 */
export function computeAR2025AttendanceBandPoints(attendancePct: number): number {
  const pct = Math.round(attendancePct * 100) / 100;
  if (pct > 95) return 5;
  if (pct >= 91) return 3;
  if (pct >= 86) return 2;
  if (pct >= 80) return 1;
  return 0;
}

/**
 * AR2025-UG(Affl.) Table 13 & 14 Absolute Grading System.
 */
export function scoreToAR2025Grade(
  totalOutOf100: number,
  attendancePct = 100,
  minAttendancePct = 80
): AR2025GradeResult {
  if (attendancePct < minAttendancePct) {
    return { grade: "SA", gradePoints: 0, description: "Shortage of Attendance (AR2025 Clause 11.6)" };
  }
  const rounded = Math.round(totalOutOf100);
  if (rounded >= 91) return { grade: "S", gradePoints: 10, description: "Outstanding" };
  if (rounded >= 81) return { grade: "A+", gradePoints: 9, description: "Excellent" };
  if (rounded >= 71) return { grade: "A", gradePoints: 8, description: "Very Good" };
  if (rounded >= 66) return { grade: "B+", gradePoints: 7, description: "Good" };
  if (rounded >= 61) return { grade: "B", gradePoints: 6.5, description: "Above Average" };
  if (rounded >= 56) return { grade: "C+", gradePoints: 6, description: "Average" };
  if (rounded >= 50) return { grade: "C", gradePoints: 5, description: "Satisfactory" };
  return { grade: "U", gradePoints: 0, description: "Re-appearance" };
}

/**
 * Pure configurable internal assessment calculator (default 8+8+8+8+8 = 40 marks).
 */
export function calculateInternalMarks(
  averages: ComponentAverages,
  weights: WeightConfig = DEFAULT_WEIGHT_CONFIG,
  attendanceMode: AttendanceCalculationMode = "PROPORTIONAL",
  minAttendancePct = 80
): InternalBreakdown {
  const clampPct = (v: number) => Math.max(0, Math.min(100, Number.isFinite(v) ? v : 0));

  const assignmentPct = clampPct(averages.assignmentPct);
  const quizPct = clampPct(averages.quizPct);
  const caseStudyPct = clampPct(averages.caseStudyPct);
  const labPct = clampPct(averages.labPct);
  const attendancePct = clampPct(averages.attendancePct);

  const assignmentMarks = round2((assignmentPct / 100) * weights.assignment);
  const quizMarks = round2((quizPct / 100) * weights.quiz);
  const caseStudyMarks = round2((caseStudyPct / 100) * weights.caseStudy);
  const labMarks = round2((labPct / 100) * weights.lab);

  const ar2025Band = computeAR2025AttendanceBandPoints(attendancePct);
  const attendanceMarks =
    attendanceMode === "AR2025_BANDS"
      ? round2((ar2025Band / 5) * weights.attendance)
      : round2((attendancePct / 100) * weights.attendance);

  const maxTotalMarks = round2(
    weights.assignment + weights.quiz + weights.caseStudy + weights.lab + weights.attendance
  );
  const totalMarks = round2(
    assignmentMarks + quizMarks + caseStudyMarks + labMarks + attendanceMarks
  );

  const isExamEligible =
    attendancePct >= minAttendancePct ||
    (Boolean(averages.medicalCondonation) && attendancePct >= 70);

  return {
    assignmentMarks,
    quizMarks,
    caseStudyMarks,
    labMarks,
    attendanceMarks,
    totalMarks,
    maxTotalMarks,
    attendancePct: round2(attendancePct),
    isExamEligible,
    ar2025AttendanceBandMarks: ar2025Band,
  };
}

export function normalizeWeightConfig(raw: unknown): WeightConfig {
  if (!raw || typeof raw !== "object") return DEFAULT_WEIGHT_CONFIG;
  const obj = raw as Record<string, unknown>;
  return {
    assignment: Number(obj.assignment ?? DEFAULT_WEIGHT_CONFIG.assignment),
    quiz: Number(obj.quiz ?? DEFAULT_WEIGHT_CONFIG.quiz),
    caseStudy: Number(obj.caseStudy ?? DEFAULT_WEIGHT_CONFIG.caseStudy),
    lab: Number(obj.lab ?? DEFAULT_WEIGHT_CONFIG.lab),
    attendance: Number(obj.attendance ?? DEFAULT_WEIGHT_CONFIG.attendance),
  };
}

/**
 * Recompute and persist InternalAssessment for one student in one subject from live DB records.
 */
export async function syncStudentSubjectInternal(studentId: string, subjectId: string) {
  const [subject, settings, attendances, assignments, quizzes, caseStudies, labRecords] =
    await Promise.all([
      prisma.subject.findUnique({ where: { id: subjectId } }),
      prisma.academicSetting.findUnique({ where: { id: "default" } }),
      prisma.attendance.findMany({ where: { studentId, subjectId } }),
      prisma.assignment.findMany({
        where: { subjectId },
        include: { submissions: { where: { studentId } } },
      }),
      prisma.quiz.findMany({
        where: { subjectId, isPublished: true },
        include: { attempts: { where: { studentId } } },
      }),
      prisma.caseStudy.findMany({
        where: { subjectId },
        include: { submissions: { where: { studentId } } },
      }),
      prisma.labRecord.findMany({
        where: { studentId, subjectId },
      }),
    ]);

  if (!subject) return null;

  const weights = normalizeWeightConfig(subject.weightConfig ?? settings?.defaultWeights);
  const attendanceMode = (settings?.attendanceMode as AttendanceCalculationMode) ?? "PROPORTIONAL";
  const minAttendancePct = settings?.minAttendancePct ?? 80;

  // Attendance calculation (AR2025 Clause 11.1 & 11.4 MEP support)
  const medicalPeriods = attendances.filter((a) => a.status === "MEDICAL_LEAVE").length;
  const attendedPeriods = attendances.filter(
    (a) => a.status === "PRESENT" || a.status === "LATE" || a.status === "ON_DUTY"
  ).length;
  const effectiveTotal = Math.max(0, attendances.length - medicalPeriods);
  const attendancePct =
    attendances.length === 0
      ? 100
      : effectiveTotal === 0
      ? 100
      : (attendedPeriods / effectiveTotal) * 100;

  // Assignments percentage across all graded/past-due assignments
  let assignmentEarned = 0;
  let assignmentPossible = 0;
  for (const a of assignments) {
    const sub = a.submissions[0];
    if (sub && sub.marks !== null && sub.marks !== undefined) {
      assignmentEarned += sub.marks;
      assignmentPossible += a.maxMarks;
    } else if (new Date(a.dueDate) < new Date()) {
      assignmentPossible += a.maxMarks;
    }
  }
  const assignmentPct = assignmentPossible > 0 ? (assignmentEarned / assignmentPossible) * 100 : 0;

  // Quizzes percentage across attempted or closed quizzes
  let quizEarned = 0;
  let quizPossible = 0;
  for (const q of quizzes) {
    const attempt = q.attempts[0];
    if (attempt && attempt.submittedAt) {
      quizEarned += attempt.score;
      quizPossible += attempt.maxScore > 0 ? attempt.maxScore : q.maxMarks;
    } else if (new Date(q.closesAt) < new Date()) {
      quizPossible += q.maxMarks;
    }
  }
  const quizPct = quizPossible > 0 ? (quizEarned / quizPossible) * 100 : 0;

  // Case Studies percentage
  let csEarned = 0;
  let csPossible = 0;
  for (const cs of caseStudies) {
    const sub = cs.submissions[0];
    if (sub && sub.totalScore !== null && sub.totalScore !== undefined) {
      csEarned += sub.totalScore;
      csPossible += cs.maxMarks;
    } else if (new Date(cs.dueDate) < new Date()) {
      csPossible += cs.maxMarks;
    }
  }
  const caseStudyPct = csPossible > 0 ? (csEarned / csPossible) * 100 : 0;

  // Lab Records percentage
  const gradedLabs = labRecords.filter((l) => l.marks !== null && l.marks !== undefined);
  const labEarned = gradedLabs.reduce((acc, l) => acc + (l.marks ?? 0), 0);
  const labPossible = gradedLabs.reduce((acc, l) => acc + l.maxMarks, 0);
  const labPct = labPossible > 0 ? (labEarned / labPossible) * 100 : 0;

  const breakdown = calculateInternalMarks(
    {
      assignmentPct,
      quizPct,
      caseStudyPct,
      labPct,
      attendancePct,
      medicalCondonation: medicalPeriods > 0,
    },
    weights,
    attendanceMode,
    minAttendancePct
  );

  const updated = await prisma.internalAssessment.upsert({
    where: { studentId_subjectId: { studentId, subjectId } },
    update: {
      assignmentMarks: breakdown.assignmentMarks,
      quizMarks: breakdown.quizMarks,
      caseStudyMarks: breakdown.caseStudyMarks,
      labMarks: breakdown.labMarks,
      attendanceMarks: breakdown.attendanceMarks,
      totalMarks: breakdown.totalMarks,
      attendancePct: breakdown.attendancePct,
      isExamEligible: breakdown.isExamEligible,
      medicalCondonation: medicalPeriods > 0,
      configSnapshot: weights as unknown as object,
    },
    create: {
      studentId,
      subjectId,
      assignmentMarks: breakdown.assignmentMarks,
      quizMarks: breakdown.quizMarks,
      caseStudyMarks: breakdown.caseStudyMarks,
      labMarks: breakdown.labMarks,
      attendanceMarks: breakdown.attendanceMarks,
      totalMarks: breakdown.totalMarks,
      attendancePct: breakdown.attendancePct,
      isExamEligible: breakdown.isExamEligible,
      medicalCondonation: medicalPeriods > 0,
      configSnapshot: weights as unknown as object,
    },
  });

  // Keep any issued certificate synchronized with updated marks & attendance
  const existingCert = await prisma.certificate.findUnique({
    where: { studentId_subjectId: { studentId, subjectId } },
  });
  if (existingCert) {
    const maxMarks = subject.internalMaxMarks || 40;
    const pct = maxMarks > 0 ? (updated.totalMarks / maxMarks) * 100 : 0;
    const gradeInfo = scoreToAR2025Grade(pct, updated.attendancePct);
    await prisma.certificate.update({
      where: { id: existingCert.id },
      data: {
        gradeAchieved: gradeInfo.grade,
        internalMarks: updated.totalMarks,
        maxMarks,
        attendancePct: updated.attendancePct,
        scoreSummary: `${updated.totalMarks.toFixed(1)} / ${maxMarks} (${pct.toFixed(1)}%) • Attendance ${updated.attendancePct.toFixed(1)}%`,
      },
    });
  }

  return updated;
}
