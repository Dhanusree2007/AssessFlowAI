import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { assertStudentEnrolled, handleApiError, requireApiAuth } from "@/lib/rbac";

const submitCaseSchema = z.object({
  caseStudyId: z.string().min(1),
  analysisText: z.string().trim().min(15, "Please provide your case study analysis (min 15 chars)").max(10000),
});

export async function POST(request: Request) {
  try {
    const user = await requireApiAuth(["STUDENT"]);
    if (!user.studentProfileId) {
      return NextResponse.json({ error: "Student profile missing" }, { status: 403 });
    }

    const body = await request.json();
    const parsed = submitCaseSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid case study submission" },
        { status: 400 }
      );
    }

    const cs = await prisma.caseStudy.findUnique({ where: { id: parsed.data.caseStudyId } });
    if (!cs) {
      return NextResponse.json({ error: "Case study not found" }, { status: 404 });
    }

    await assertStudentEnrolled(user.studentProfileId, cs.subjectId);

    const submission = await prisma.caseStudySubmission.upsert({
      where: {
        caseStudyId_studentId: {
          caseStudyId: cs.id,
          studentId: user.studentProfileId,
        },
      },
      update: {
        analysisText: parsed.data.analysisText,
        status: new Date() > cs.dueDate ? "LATE" : "SUBMITTED",
        submittedAt: new Date(),
      },
      create: {
        caseStudyId: cs.id,
        studentId: user.studentProfileId,
        analysisText: parsed.data.analysisText,
        status: new Date() > cs.dueDate ? "LATE" : "SUBMITTED",
      },
    });

    return NextResponse.json({ submission }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
