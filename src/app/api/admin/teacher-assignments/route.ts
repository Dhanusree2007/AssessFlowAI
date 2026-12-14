import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { handleApiError, requireApiAuth } from "@/lib/rbac";

const assignSchema = z.object({
  teacherId: z.string().min(1),
  subjectId: z.string().min(1),
  section: z.string().trim().min(1).max(5).default("A"),
});

export async function POST(request: Request) {
  try {
    await requireApiAuth(["ADMIN"]);
    const body = await request.json();
    const parsed = assignSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "teacherId and subjectId are required" }, { status: 400 });
    }

    const assignment = await prisma.teacherAssignment.upsert({
      where: {
        teacherId_subjectId_section_academicYear: {
          teacherId: parsed.data.teacherId,
          subjectId: parsed.data.subjectId,
          section: parsed.data.section,
          academicYear: "2025-2026",
        },
      },
      update: {},
      create: {
        teacherId: parsed.data.teacherId,
        subjectId: parsed.data.subjectId,
        section: parsed.data.section,
      },
    });

    return NextResponse.json({ assignment }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
