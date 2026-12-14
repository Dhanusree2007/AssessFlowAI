import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { hashPassword } from "@/lib/auth";
import { handleApiError, requireApiAuth } from "@/lib/rbac";
import { createUserSchema, updateUserSchema } from "@/lib/validators";

export async function POST(request: Request) {
  try {
    await requireApiAuth(["ADMIN"]);
    const body = await request.json();
    const parsed = createUserSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid user payload" },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const existing = await prisma.user.findUnique({ where: { email: data.email } });
    if (existing) {
      return NextResponse.json({ error: "A user with this email already exists" }, { status: 409 });
    }

    const defaultDept =
      data.departmentId ||
      (await prisma.department.findFirst({ select: { id: true } }))?.id;

    if ((data.role === "STUDENT" || data.role === "TEACHER") && !defaultDept) {
      return NextResponse.json(
        { error: "Create at least one department before adding students or teachers." },
        { status: 400 }
      );
    }

    const created = await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          name: data.name,
          email: data.email,
          passwordHash: hashPassword(data.password),
          role: data.role,
        },
      });

      if (data.role === "STUDENT" && defaultDept) {
        const regNo =
          data.registerNumber || `211425${Math.floor(100000 + Math.random() * 900000)}`;
        const student = await tx.studentProfile.create({
          data: {
            userId: user.id,
            registerNumber: regNo,
            semester: data.semester ?? 3,
            section: data.section ?? "A",
            departmentId: defaultDept,
          },
        });
        // Auto-enroll in department subjects matching semester
        const matchingSubjects = await tx.subject.findMany({
          where: { departmentId: defaultDept, semester: data.semester ?? 3 },
          select: { id: true },
        });
        if (matchingSubjects.length > 0) {
          await tx.enrollment.createMany({
            data: matchingSubjects.map((s) => ({ studentId: student.id, subjectId: s.id })),
            skipDuplicates: true,
          });
        }
      } else if (data.role === "TEACHER" && defaultDept) {
        await tx.teacherProfile.create({
          data: {
            userId: user.id,
            employeeId: data.employeeId || `FAC-${Date.now().toString().slice(-5)}`,
            designation: data.designation || "Assistant Professor",
            departmentId: defaultDept,
          },
        });
      }

      return user;
    });

    return NextResponse.json(
      {
        user: {
          id: created.id,
          name: created.name,
          email: created.email,
          role: created.role,
          isActive: created.isActive,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(request: Request) {
  try {
    const admin = await requireApiAuth(["ADMIN"]);
    const body = await request.json();
    const userId = typeof body.userId === "string" ? body.userId : "";
    if (!userId) {
      return NextResponse.json({ error: "userId is required" }, { status: 400 });
    }

    const parsed = updateUserSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid update payload" },
        { status: 400 }
      );
    }

    if (userId === admin.userId && parsed.data.isActive === false) {
      return NextResponse.json({ error: "You cannot deactivate your own active admin account" }, { status: 400 });
    }

    const updated = await prisma.user.update({
      where: { id: userId },
      data: {
        ...(parsed.data.name ? { name: parsed.data.name } : {}),
        ...(parsed.data.role ? { role: parsed.data.role } : {}),
        ...(typeof parsed.data.isActive === "boolean" ? { isActive: parsed.data.isActive } : {}),
      },
      select: { id: true, name: true, email: true, role: true, isActive: true },
    });

    return NextResponse.json({ user: updated });
  } catch (error) {
    return handleApiError(error);
  }
}
