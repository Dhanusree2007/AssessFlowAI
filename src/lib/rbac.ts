import { NextResponse } from "next/server";
import type { Role } from "@prisma/client";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import type { SessionUser } from "@/types/academic";

export class AuthorizationError extends Error {
  status: number;
  constructor(message: string, status = 403) {
    super(message);
    this.status = status;
  }
}

/**
 * Verify authenticated session and optional allowed roles.
 * Also confirms user still exists and is active in the database.
 */
export async function requireApiAuth(allowedRoles?: Role[]): Promise<SessionUser> {
  const session = await getSessionUser();
  if (!session) {
    throw new AuthorizationError("Authentication required", 401);
  }

  const dbUser = await prisma.user.findUnique({
    where: { id: session.userId },
    select: {
      id: true,
      role: true,
      isActive: true,
      email: true,
      name: true,
      studentProfile: { select: { id: true, departmentId: true } },
      teacherProfile: { select: { id: true, departmentId: true } },
      headedDepartments: { select: { id: true }, take: 1 },
    },
  });

  if (!dbUser || !dbUser.isActive) {
    throw new AuthorizationError("Account is inactive or unavailable", 401);
  }

  if (allowedRoles && !allowedRoles.includes(dbUser.role)) {
    throw new AuthorizationError("You do not have permission to perform this action", 403);
  }

  return {
    userId: dbUser.id,
    email: dbUser.email,
    name: dbUser.name,
    role: dbUser.role,
    studentProfileId: dbUser.studentProfile?.id ?? null,
    teacherProfileId: dbUser.teacherProfile?.id ?? null,
    departmentId:
      dbUser.headedDepartments[0]?.id ??
      dbUser.teacherProfile?.departmentId ??
      dbUser.studentProfile?.departmentId ??
      null,
  };
}

/**
 * Ensure a teacher only manages subjects explicitly assigned to them.
 */
export async function assertTeacherAssignedToSubject(
  teacherProfileId: string | null | undefined,
  subjectId: string
): Promise<void> {
  if (!teacherProfileId) {
    throw new AuthorizationError("Teacher profile is required", 403);
  }
  const assignment = await prisma.teacherAssignment.findFirst({
    where: { teacherId: teacherProfileId, subjectId },
    select: { id: true },
  });
  if (!assignment) {
    throw new AuthorizationError("You are not assigned to this subject", 403);
  }
}

/**
 * Ensure an HOD only accesses their own department.
 */
export async function assertHodDepartment(userId: string, departmentId: string): Promise<void> {
  const dept = await prisma.department.findFirst({
    where: { id: departmentId, hodId: userId },
    select: { id: true },
  });
  if (!dept) {
    throw new AuthorizationError("Department access denied", 403);
  }
}

/**
 * Ensure a student is enrolled in a given subject before accessing or submitting work.
 */
export async function assertStudentEnrolled(
  studentProfileId: string | null | undefined,
  subjectId: string
): Promise<void> {
  if (!studentProfileId) {
    throw new AuthorizationError("Student profile is required", 403);
  }
  const enrollment = await prisma.enrollment.findFirst({
    where: { studentId: studentProfileId, subjectId },
    select: { id: true },
  });
  if (!enrollment) {
    throw new AuthorizationError("You are not enrolled in this subject", 403);
  }
}

export function handleApiError(error: unknown) {
  if (error instanceof AuthorizationError) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }
  if (error instanceof Error && error.name === "ZodError") {
    return NextResponse.json({ error: "Invalid request payload", details: error }, { status: 400 });
  }
  console.error("[AssessFlowAI API Error]", error);
  return NextResponse.json({ error: "Internal server error" }, { status: 500 });
}
