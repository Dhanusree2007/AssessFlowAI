import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  getDashboardPathForRole,
  setSessionCookie,
  verifyPassword,
} from "@/lib/auth";
import { loginSchema } from "@/lib/validators";
import type { SessionUser } from "@/types/academic";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid email or password format" },
        { status: 400 }
      );
    }

    const email = parsed.data.email.toLowerCase();
    const user = await prisma.user.findUnique({
      where: { email },
      include: {
        studentProfile: { select: { id: true, departmentId: true } },
        teacherProfile: { select: { id: true, departmentId: true } },
        headedDepartments: { select: { id: true }, take: 1 },
      },
    });

    if (!user || !verifyPassword(parsed.data.password, user.passwordHash)) {
      return NextResponse.json({ error: "Invalid email or password" }, { status: 401 });
    }

    if (!user.isActive) {
      return NextResponse.json(
        { error: "Your account has been deactivated. Contact the Administrator." },
        { status: 403 }
      );
    }

    const sessionUser: SessionUser = {
      userId: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      studentProfileId: user.studentProfile?.id ?? null,
      teacherProfileId: user.teacherProfile?.id ?? null,
      departmentId:
        user.headedDepartments[0]?.id ??
        user.teacherProfile?.departmentId ??
        user.studentProfile?.departmentId ??
        null,
    };

    await setSessionCookie(sessionUser);

    return NextResponse.json({
      user: sessionUser,
      redirectTo: getDashboardPathForRole(user.role),
    });
  } catch (error) {
    console.error("[Auth Login Error]", error);
    return NextResponse.json({ error: "Unable to sign in right now" }, { status: 500 });
  }
}
