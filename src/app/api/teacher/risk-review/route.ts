import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import {
  assertTeacherAssignedToSubject,
  handleApiError,
  requireApiAuth,
} from "@/lib/rbac";
import { issueCertificateIfEligible } from "@/services/certificate.service";

const decisionSchema = z.object({
  riskId: z.string().min(1),
  teacherDecision: z.string().trim().min(3).max(600),
});

const certSchema = z.object({
  studentId: z.string().min(1),
  subjectId: z.string().min(1),
});

export async function PATCH(request: Request) {
  try {
    const user = await requireApiAuth(["TEACHER"]);
    const body = await request.json();
    const parsed = decisionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "riskId and teacherDecision are required" }, { status: 400 });
    }

    const indicator = await prisma.academicRiskIndicator.findUnique({
      where: { id: parsed.data.riskId },
    });
    if (!indicator) {
      return NextResponse.json({ error: "Risk indicator not found" }, { status: 404 });
    }

    await assertTeacherAssignedToSubject(user.teacherProfileId, indicator.subjectId);

    const updated = await prisma.academicRiskIndicator.update({
      where: { id: indicator.id },
      data: {
        teacherDecision: parsed.data.teacherDecision,
        reviewedById: user.userId,
        reviewedAt: new Date(),
      },
    });

    return NextResponse.json({ riskIndicator: updated });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireApiAuth(["TEACHER"]);
    const body = await request.json();
    const parsed = certSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "studentId and subjectId are required" }, { status: 400 });
    }

    await assertTeacherAssignedToSubject(user.teacherProfileId, parsed.data.subjectId);

    const result = await issueCertificateIfEligible(parsed.data.studentId, parsed.data.subjectId);
    if (!result.issued) {
      return NextResponse.json(
        { error: result.reason, alreadyExists: Boolean(result.alreadyExists), certificate: result.certificate },
        { status: result.alreadyExists ? 409 : 400 }
      );
    }
    return NextResponse.json({ certificate: result.certificate }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
