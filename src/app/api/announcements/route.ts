import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  assertHodDepartment,
  assertTeacherAssignedToSubject,
  handleApiError,
  requireApiAuth,
} from "@/lib/rbac";
import { announcementSchema } from "@/lib/validators";
import { notifyDepartmentUsers, notifySubjectStudents } from "@/services/notification.service";

export async function GET() {
  try {
    const user = await requireApiAuth();

    let enrolledSubjectIds: string[] = [];
    if (user.role === "STUDENT" && user.studentProfileId) {
      const enrollments = await prisma.enrollment.findMany({
        where: { studentId: user.studentProfileId },
        select: { subjectId: true },
      });
      enrolledSubjectIds = enrollments.map((e) => e.subjectId);
    } else if (user.role === "TEACHER" && user.teacherProfileId) {
      const assigned = await prisma.teacherAssignment.findMany({
        where: { teacherId: user.teacherProfileId },
        select: { subjectId: true },
      });
      enrolledSubjectIds = assigned.map((a) => a.subjectId);
    }

    const whereClause =
      user.role === "ADMIN"
        ? {}
        : {
            OR: [
              { scope: "INSTITUTION" as const },
              ...(user.departmentId
                ? [{ scope: "DEPARTMENT" as const, departmentId: user.departmentId }]
                : []),
              ...(enrolledSubjectIds.length > 0
                ? [{ scope: "SUBJECT" as const, subjectId: { in: enrolledSubjectIds } }]
                : []),
            ],
          };

    const announcements = await prisma.announcement.findMany({
      where: whereClause,
      include: {
        author: { select: { name: true, role: true } },
        department: { select: { code: true, name: true } },
        subject: { select: { code: true, name: true } },
      },
      orderBy: [{ isPinned: "desc" }, { createdAt: "desc" }],
      take: 40,
    });

    return NextResponse.json({ announcements });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireApiAuth(["ADMIN", "HOD", "TEACHER"]);
    const body = await request.json();
    const parsed = announcementSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid announcement data" },
        { status: 400 }
      );
    }

    const data = parsed.data;
    let departmentId = data.departmentId ?? user.departmentId ?? null;
    let subjectId = data.subjectId ?? null;

    if (user.role === "HOD") {
      if (!departmentId) {
        return NextResponse.json({ error: "Department ID is required for HOD announcements" }, { status: 400 });
      }
      await assertHodDepartment(user.userId, departmentId);
      data.scope = "DEPARTMENT";
      subjectId = null;
    } else if (user.role === "TEACHER") {
      if (!subjectId) {
        return NextResponse.json({ error: "Subject ID is required for teacher announcements" }, { status: 400 });
      }
      await assertTeacherAssignedToSubject(user.teacherProfileId, subjectId);
      data.scope = "SUBJECT";
      departmentId = null;
    }

    const created = await prisma.announcement.create({
      data: {
        title: data.title,
        content: data.content,
        scope: data.scope,
        isPinned: Boolean(data.isPinned),
        departmentId: data.scope === "DEPARTMENT" ? departmentId : null,
        subjectId: data.scope === "SUBJECT" ? subjectId : null,
        authorId: user.userId,
      },
      include: {
        author: { select: { name: true, role: true } },
        department: { select: { code: true, name: true } },
        subject: { select: { code: true, name: true } },
      },
    });

    if (data.scope === "DEPARTMENT" && departmentId) {
      await notifyDepartmentUsers({
        departmentId,
        title: `Department Notice: ${data.title}`,
        message: data.content.slice(0, 140),
        type: "ANNOUNCEMENT",
      });
    } else if (data.scope === "SUBJECT" && subjectId) {
      await notifySubjectStudents({
        subjectId,
        title: `Course Notice: ${data.title}`,
        message: data.content.slice(0, 140),
        type: "ANNOUNCEMENT",
        link: "/student?tab=announcements",
      });
    }

    return NextResponse.json({ announcement: created }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
