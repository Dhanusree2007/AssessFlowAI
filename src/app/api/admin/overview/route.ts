import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { handleApiError, requireApiAuth } from "@/lib/rbac";

export async function GET() {
  try {
    await requireApiAuth(["ADMIN"]);

    const [
      totalStudents,
      totalTeachers,
      departments,
      subjects,
      users,
      teacherAssignments,
      settings,
      internalStats,
    ] = await Promise.all([
      prisma.studentProfile.count(),
      prisma.teacherProfile.count(),
      prisma.department.findMany({
        include: {
          hod: { select: { id: true, name: true, email: true } },
          _count: { select: { students: true, teachers: true, subjects: true } },
        },
        orderBy: { code: "asc" },
      }),
      prisma.subject.findMany({
        include: {
          department: { select: { id: true, code: true, name: true } },
          _count: { select: { enrollments: true, teacherAssignments: true } },
        },
        orderBy: [{ semester: "asc" }, { code: "asc" }],
      }),
      prisma.user.findMany({
        select: {
          id: true,
          email: true,
          name: true,
          role: true,
          isActive: true,
          createdAt: true,
          studentProfile: {
            select: { id: true, registerNumber: true, semester: true, section: true, departmentId: true },
          },
          teacherProfile: {
            select: { id: true, employeeId: true, designation: true, departmentId: true },
          },
        },
        orderBy: { createdAt: "desc" },
      }),
      prisma.teacherAssignment.findMany({
        include: {
          teacher: { include: { user: { select: { name: true, email: true } } } },
          subject: { select: { id: true, code: true, name: true, semester: true } },
        },
        orderBy: { assignedAt: "desc" },
      }),
      prisma.academicSetting.findUnique({ where: { id: "default" } }),
      prisma.internalAssessment.findMany({
        include: {
          subject: { select: { code: true, departmentId: true } },
        },
      }),
    ]);

    const departmentPerformance = departments.map((dept) => {
      const deptRecords = internalStats.filter((r) => r.subject.departmentId === dept.id);
      const avgMarks =
        deptRecords.length > 0
          ? deptRecords.reduce((acc, r) => acc + r.totalMarks, 0) / deptRecords.length
          : 0;
      const avgAttendance =
        deptRecords.length > 0
          ? deptRecords.reduce((acc, r) => acc + r.attendancePct, 0) / deptRecords.length
          : 0;
      return {
        code: dept.code,
        name: dept.name,
        students: dept._count.students,
        teachers: dept._count.teachers,
        subjects: dept._count.subjects,
        avgInternalMarks: Math.round(avgMarks * 10) / 10,
        avgAttendancePct: Math.round(avgAttendance * 10) / 10,
      };
    });

    return NextResponse.json({
      stats: {
        totalStudents,
        totalTeachers,
        totalDepartments: departments.length,
        totalSubjects: subjects.length,
        activeUsers: users.filter((u) => u.isActive).length,
      },
      departments,
      subjects,
      users,
      teacherAssignments,
      settings,
      departmentPerformance,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
