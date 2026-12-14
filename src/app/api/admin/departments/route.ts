import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { handleApiError, requireApiAuth } from "@/lib/rbac";
import { departmentSchema } from "@/lib/validators";

export async function POST(request: Request) {
  try {
    await requireApiAuth(["ADMIN"]);
    const body = await request.json();
    const parsed = departmentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid department payload" },
        { status: 400 }
      );
    }

    const department = await prisma.department.upsert({
      where: { code: parsed.data.code },
      update: {
        name: parsed.data.name,
        description: parsed.data.description ?? null,
        hodId: parsed.data.hodId || null,
      },
      create: {
        code: parsed.data.code,
        name: parsed.data.name,
        description: parsed.data.description ?? null,
        hodId: parsed.data.hodId || null,
      },
    });

    return NextResponse.json({ department }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
