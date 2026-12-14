import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { handleApiError, requireApiAuth } from "@/lib/rbac";
import { sanitizeQuizForStudent } from "@/lib/quiz-sanitizer";

export async function GET() {
  try {
    const user = await requireApiAuth(["STUDENT"]);
    if (!user.studentProfileId) {
      return NextResponse.json({ error: "Student profile not found" }, { status: 404 });
    }

    const studentId = user.studentProfileId;
    const student = await prisma.studentProfile.findUnique({
      where: { id: studentId },
      include: {
        department: { select: { id: true, code: true, name: true } },
        enrollments: {
          include: {
            subject: {
              include: {
                teacherAssignments: {
                  include: { teacher: { include: { user: { select: { name: true } } } } },
                },
              },
            },
          },
        },
      },
    });

    if (!student) {
      return NextResponse.json({ error: "Student record missing" }, { status: 404 });
    }

    const subjectIds = student.enrollments.map((e) => e.subjectId);
    const now = new Date();

    const [
      attendances,
      assignments,
      quizzes,
      caseStudies,
      labRecords,
      internals,
      analytics,
      risks,
      certificates,
      announcements,
    ] = await Promise.all([
      prisma.attendance.findMany({
        where: { studentId, subjectId: { in: subjectIds } },
        include: { subject: { select: { code: true, name: true } } },
        orderBy: { date: "desc" },
      }),
      prisma.assignment.findMany({
        where: { subjectId: { in: subjectIds } },
        include: {
          subject: { select: { code: true, name: true } },
          submissions: { where: { studentId } },
        },
        orderBy: { dueDate: "asc" },
      }),
      prisma.quiz.findMany({
        where: { subjectId: { in: subjectIds }, isPublished: true },
        include: {
          subject: { select: { code: true, name: true } },
          questions: { orderBy: { orderIndex: "asc" } },
          attempts: { where: { studentId } },
        },
        orderBy: { closesAt: "asc" },
      }),
      prisma.caseStudy.findMany({
        where: { subjectId: { in: subjectIds } },
        include: {
          subject: { select: { code: true, name: true } },
          rubrics: { orderBy: { orderIndex: "asc" } },
          submissions: { where: { studentId } },
        },
        orderBy: { dueDate: "asc" },
      }),
      prisma.labRecord.findMany({
        where: { studentId, subjectId: { in: subjectIds } },
        include: {
          subject: { select: { code: true, name: true } },
          evaluationHistory: { orderBy: { createdAt: "desc" } },
        },
        orderBy: [{ experimentNo: "asc" }],
      }),
      prisma.internalAssessment.findMany({
        where: { studentId, subjectId: { in: subjectIds } },
        include: { subject: { select: { code: true, name: true, internalMaxMarks: true } } },
      }),
      prisma.performanceAnalytic.findMany({
        where: { studentId, subjectId: { in: subjectIds } },
        include: { subject: { select: { code: true, name: true } } },
      }),
      prisma.academicRiskIndicator.findMany({
        where: { studentId, subjectId: { in: subjectIds } },
        include: { subject: { select: { code: true, name: true } } },
      }),
      prisma.certificate.findMany({
        where: { studentId },
        include: {
          subject: { select: { code: true, name: true } },
          student: {
            select: {
              registerNumber: true,
              user: { select: { name: true } },
              department: { select: { name: true } },
            },
          },
        },
        orderBy: { issuedAt: "desc" },
      }),
      prisma.announcement.findMany({
        where: {
          OR: [
            { scope: "INSTITUTION" },
            { scope: "DEPARTMENT", departmentId: student.departmentId },
            { scope: "SUBJECT", subjectId: { in: subjectIds } },
          ],
        },
        include: {
          author: { select: { name: true, role: true } },
          subject: { select: { code: true } },
        },
        orderBy: [{ isPinned: "desc" }, { createdAt: "desc" }],
        take: 25,
      }),
    ]);

    // Compute overall & subject-wise attendance
    const totalSessions = attendances.length;
    const medicalPeriods = attendances.filter((a) => a.status === "MEDICAL_LEAVE").length;
    const attendedSessions = attendances.filter(
      (a) => a.status === "PRESENT" || a.status === "LATE" || a.status === "ON_DUTY"
    ).length;
    const effectiveTotal = Math.max(0, totalSessions - medicalPeriods);
    const overallAttendancePct =
      totalSessions === 0 || effectiveTotal === 0
        ? 100
        : Math.round((attendedSessions / effectiveTotal) * 1000) / 10;

    const subjectAttendance = student.enrollments.map((enr) => {
      const subRows = attendances.filter((a) => a.subjectId === enr.subjectId);
      const subMep = subRows.filter((a) => a.status === "MEDICAL_LEAVE").length;
      const subAtt = subRows.filter(
        (a) => a.status === "PRESENT" || a.status === "LATE" || a.status === "ON_DUTY"
      ).length;
      const subEff = Math.max(0, subRows.length - subMep);
      const pct = subRows.length === 0 || subEff === 0 ? 100 : Math.round((subAtt / subEff) * 1000) / 10;
      return {
        subjectId: enr.subjectId,
        code: enr.subject.code,
        name: enr.subject.name,
        attended: subAtt,
        total: subEff,
        percentage: pct,
        ar2025Eligible: pct >= 80,
      };
    });

    const sanitizedQuizzes = quizzes.map((q) => ({
      ...sanitizeQuizForStudent(q, q.attempts[0] ?? null, now),
      subject: q.subject,
    }));

    const pendingAssignments = assignments.filter((a) => a.submissions.length === 0);
    const avgInternal =
      internals.length > 0
        ? Math.round((internals.reduce((a, i) => a + i.totalMarks, 0) / internals.length) * 10) / 10
        : 0;

    return NextResponse.json({
      profile: {
        registerNumber: student.registerNumber,
        semester: student.semester,
        section: student.section,
        department: student.department,
      },
      stats: {
        overallAttendancePct,
        pendingAssignmentsCount: pendingAssignments.length,
        upcomingQuizzesCount: sanitizedQuizzes.filter((q) => q.isOpen && !q.attempt).length,
        avgInternalMarks: avgInternal,
        certificatesCount: certificates.length,
      },
      subjects: student.enrollments.map((e) => e.subject),
      subjectAttendance,
      attendanceHistory: attendances.slice(0, 40),
      assignments,
      quizzes: sanitizedQuizzes,
      caseStudies,
      labRecords,
      internals,
      analytics,
      risks,
      certificates,
      announcements,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
