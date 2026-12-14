import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { handleApiError, requireApiAuth } from "@/lib/rbac";

export async function GET() {
  try {
    const user = await requireApiAuth(["HOD", "ADMIN"]);

    const department = await prisma.department.findFirst({
      where: user.role === "HOD" ? { hodId: user.userId } : {},
      include: {
        subjects: {
          include: {
            teacherAssignments: {
              include: { teacher: { include: { user: { select: { name: true } } } } },
            },
            _count: { select: { enrollments: true, assignments: true, quizzes: true } },
            internalAssessments: true,
            assignments: {
              include: { _count: { select: { submissions: true } } },
            },
          },
          orderBy: [{ semester: "asc" }, { code: "asc" }],
        },
        students: {
          include: {
            user: { select: { name: true, email: true, isActive: true } },
          },
        },
        teachers: {
          include: {
            user: { select: { name: true, email: true } },
          },
        },
      },
    });

    if (!department) {
      return NextResponse.json({ error: "No department assigned to this HOD account." }, { status: 404 });
    }

    const subjectIds = department.subjects.map((s) => s.id);
    const [riskIndicators, announcements] = await Promise.all([
      prisma.academicRiskIndicator.findMany({
        where: { subjectId: { in: subjectIds } },
        include: {
          student: {
            select: {
              registerNumber: true,
              user: { select: { name: true } },
            },
          },
          subject: { select: { code: true, name: true } },
        },
        orderBy: { updatedAt: "desc" },
      }),
      prisma.announcement.findMany({
        where: {
          OR: [
            { scope: "INSTITUTION" },
            { scope: "DEPARTMENT", departmentId: department.id },
          ],
        },
        include: { author: { select: { name: true, role: true } } },
        orderBy: [{ isPinned: "desc" }, { createdAt: "desc" }],
        take: 20,
      }),
    ]);

    const subjectProgress = department.subjects.map((subj) => {
      const records = subj.internalAssessments;
      const avgMarks =
        records.length > 0
          ? Math.round((records.reduce((a, r) => a + r.totalMarks, 0) / records.length) * 10) / 10
          : 0;
      const avgAttendance =
        records.length > 0
          ? Math.round((records.reduce((a, r) => a + r.attendancePct, 0) / records.length) * 10) / 10
          : 0;
      const eligibleCount = records.filter((r) => r.isExamEligible).length;

      const totalPossibleSubmissions = subj.assignments.length * subj._count.enrollments;
      const actualSubmissions = subj.assignments.reduce((a, item) => a + item._count.submissions, 0);
      const assignmentCompletionPct =
        totalPossibleSubmissions > 0
          ? Math.round((actualSubmissions / totalPossibleSubmissions) * 100)
          : 100;

      return {
        id: subj.id,
        code: subj.code,
        name: subj.name,
        semester: subj.semester,
        credits: subj.credits,
        deliveryType: subj.deliveryType,
        facultyNames: subj.teacherAssignments.map((ta) => ta.teacher.user.name),
        enrolledCount: subj._count.enrollments,
        avgInternalMarks: avgMarks,
        avgAttendancePct: avgAttendance,
        eligibleCount,
        assignmentCompletionPct,
      };
    });

    const overallAttendancePct =
      subjectProgress.length > 0
        ? Math.round(
            (subjectProgress.reduce((a, s) => a + s.avgAttendancePct, 0) / subjectProgress.length) *
              10
          ) / 10
        : 0;

    const overallAssignmentCompletionPct =
      subjectProgress.length > 0
        ? Math.round(
            subjectProgress.reduce((a, s) => a + s.assignmentCompletionPct, 0) /
              subjectProgress.length
          )
        : 100;

    return NextResponse.json({
      department: {
        id: department.id,
        code: department.code,
        name: department.name,
        description: department.description,
      },
      stats: {
        totalStudents: department.students.length,
        totalTeachers: department.teachers.length,
        totalSubjects: department.subjects.length,
        overallAttendancePct,
        overallAssignmentCompletionPct,
        highRiskCount: riskIndicators.filter((r) => r.riskLevel === "HIGH").length,
        mediumRiskCount: riskIndicators.filter((r) => r.riskLevel === "MEDIUM").length,
      },
      subjectProgress,
      riskIndicators,
      announcements,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
