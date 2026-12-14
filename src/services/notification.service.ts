import { prisma } from "@/lib/prisma";
import type { NotificationType } from "@prisma/client";

export async function notifyUser(params: {
  userId: string;
  title: string;
  message: string;
  type: NotificationType;
  link?: string;
}) {
  return prisma.notification.create({
    data: {
      userId: params.userId,
      title: params.title,
      message: params.message,
      type: params.type,
      link: params.link ?? null,
    },
  });
}

export async function notifySubjectStudents(params: {
  subjectId: string;
  title: string;
  message: string;
  type: NotificationType;
  link?: string;
}) {
  const enrollments = await prisma.enrollment.findMany({
    where: { subjectId: params.subjectId },
    select: { student: { select: { userId: true } } },
  });

  if (enrollments.length === 0) return;

  await prisma.notification.createMany({
    data: enrollments.map((e) => ({
      userId: e.student.userId,
      title: params.title,
      message: params.message,
      type: params.type,
      link: params.link ?? null,
    })),
  });
}

export async function notifyDepartmentUsers(params: {
  departmentId: string;
  title: string;
  message: string;
  type: NotificationType;
  link?: string;
}) {
  const [students, teachers] = await Promise.all([
    prisma.studentProfile.findMany({
      where: { departmentId: params.departmentId },
      select: { userId: true },
    }),
    prisma.teacherProfile.findMany({
      where: { departmentId: params.departmentId },
      select: { userId: true },
    }),
  ]);

  const userIds = Array.from(new Set([...students.map((s) => s.userId), ...teachers.map((t) => t.userId)]));
  if (userIds.length === 0) return;

  await prisma.notification.createMany({
    data: userIds.map((userId) => ({
      userId,
      title: params.title,
      message: params.message,
      type: params.type,
      link: params.link ?? null,
    })),
  });
}
