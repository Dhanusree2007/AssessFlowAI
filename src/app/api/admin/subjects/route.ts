import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { handleApiError, requireApiAuth } from "@/lib/rbac";
import { subjectSchema } from "@/lib/validators";
import { DEFAULT_WEIGHT_CONFIG } from "@/types/academic";

export async function POST(request: Request) {
  try {
    await requireApiAuth(["ADMIN"]);
    const body = await request.json();
    const parsed = subjectSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid subject payload" },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const weights = data.weightConfig ?? DEFAULT_WEIGHT_CONFIG;

    const subject = await prisma.subject.upsert({
      where: { code: data.code },
      update: {
        name: data.name,
        semester: data.semester,
        credits: data.credits,
        ltp: data.ltp,
        category: data.category,
        deliveryType: data.deliveryType,
        internalMaxMarks: data.internalMaxMarks,
        weightConfig: weights as unknown as object,
        departmentId: data.departmentId,
      },
      create: {
        code: data.code,
        name: data.name,
        semester: data.semester,
        credits: data.credits,
        ltp: data.ltp,
        category: data.category,
        deliveryType: data.deliveryType,
        internalMaxMarks: data.internalMaxMarks,
        weightConfig: weights as unknown as object,
        departmentId: data.departmentId,
      },
    });

    return NextResponse.json({ subject }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
