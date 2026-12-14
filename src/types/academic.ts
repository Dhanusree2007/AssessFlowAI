import type { Role } from "@prisma/client";

export interface WeightConfig {
  assignment: number;
  quiz: number;
  caseStudy: number;
  lab: number;
  attendance: number;
}

export interface RiskThresholds {
  attendanceWarning: number;
  marksWarningPct: number;
  missingAssignmentsLimit: number;
}

export type AttendanceCalculationMode = "PROPORTIONAL" | "AR2025_BANDS";

export interface SessionUser {
  userId: string;
  email: string;
  name: string;
  role: Role;
  studentProfileId?: string | null;
  teacherProfileId?: string | null;
  departmentId?: string | null;
}

export interface AR2025GradeResult {
  grade: "S" | "A+" | "A" | "B+" | "B" | "C+" | "C" | "U" | "SA" | "WC";
  gradePoints: number;
  description: string;
}

export const DEFAULT_WEIGHT_CONFIG: WeightConfig = {
  assignment: 8,
  quiz: 8,
  caseStudy: 8,
  lab: 8,
  attendance: 8,
};

export const DEFAULT_RISK_THRESHOLDS: RiskThresholds = {
  attendanceWarning: 80,
  marksWarningPct: 55,
  missingAssignmentsLimit: 2,
};
