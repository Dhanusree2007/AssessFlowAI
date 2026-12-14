import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { handleApiError, requireApiAuth } from "@/lib/rbac";

const settingsSchema = z.object({
  institutionName: z.string().trim().min(3).max(160),
  regulationCode: z.string().trim().min(2).max(40).default("AR2025-UG(Affl.)"),
  academicYear: z.string().trim().min(4).max(20),
  minAttendancePct: z.coerce.number().min(50).max(95),
  condonationMinPct: z.coerce.number().min(40).max(90),
  attendanceMode: z.enum(["PROPORTIONAL", "AR2025_BANDS"]),
  defaultWeights: z.object({
    assignment: z.coerce.number().min(0).max(40),
    quiz: z.coerce.number().min(0).max(40),
    caseStudy: z.coerce.number().min(0).max(40),
    lab: z.coerce.number().min(0).max(40),
    attendance: z.coerce.number().min(0).max(40),
  }),
});

export async function PATCH(request: Request) {
  try {
    await requireApiAuth(["ADMIN"]);
    const body = await request.json();
    const parsed = settingsSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid settings payload" },
        { status: 400 }
      );
    }

    const w = parsed.data.defaultWeights;
    const sum = w.assignment + w.quiz + w.caseStudy + w.lab + w.attendance;
    if (Math.abs(sum - 40) > 0.01) {
      return NextResponse.json(
        { error: `Internal assessment weights must sum to 40 (currently ${sum}).` },
        { status: 400 }
      );
    }

    const updated = await prisma.academicSetting.upsert({
      where: { id: "default" },
      update: {
        institutionName: parsed.data.institutionName,
        regulationCode: parsed.data.regulationCode,
        academicYear: parsed.data.academicYear,
        minAttendancePct: parsed.data.minAttendancePct,
        condonationMinPct: parsed.data.condonationMinPct,
        attendanceMode: parsed.data.attendanceMode,
        defaultWeights: parsed.data.defaultWeights as unknown as object,
      },
      create: {
        id: "default",
        institutionName: parsed.data.institutionName,
        regulationCode: parsed.data.regulationCode,
        academicYear: parsed.data.academicYear,
        minAttendancePct: parsed.data.minAttendancePct,
        condonationMinPct: parsed.data.condonationMinPct,
        attendanceMode: parsed.data.attendanceMode,
        defaultWeights: parsed.data.defaultWeights as unknown as object,
        riskThresholds: { attendanceWarning: 80, marksWarningPct: 55, missingAssignmentsLimit: 2 },
      },
    });

    // Update all subjects using default weights and recalculate student assessments
    await prisma.subject.updateMany({
      data: { weightConfig: parsed.data.defaultWeights as unknown as object },
    });

    const enrollments = await prisma.enrollment.findMany({
      select: { studentId: true, subjectId: true },
    });
    const { syncStudentSubjectInternal } = await import("@/services/internal-marks.service");
    const { syncStudentSubjectRisk } = await import("@/services/risk-engine.service");
    const { generateStudentSubjectAnalytics } = await import("@/services/analytics.service");

    for (const enr of enrollments) {
      await syncStudentSubjectInternal(enr.studentId, enr.subjectId);
      await syncStudentSubjectRisk(enr.studentId, enr.subjectId);
      await generateStudentSubjectAnalytics(enr.studentId, enr.subjectId);
    }

    return NextResponse.json({ settings: updated, recalculatedCount: enrollments.length });
  } catch (error) {
    return handleApiError(error);
  }
}
