import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { assertStudentEnrolled, handleApiError, requireApiAuth } from "@/lib/rbac";
import { validateUploadedFile } from "@/lib/validators";
import { syncStudentSubjectRisk } from "@/services/risk-engine.service";

const submitSchema = z.object({
  assignmentId: z.string().min(1),
  submissionText: z.string().trim().min(5, "Please include your submission notes or summary").max(8000),
  fileName: z.string().optional().nullable(),
  fileSize: z.coerce.number().optional().nullable(),
});

export async function POST(request: Request) {
  try {
    const user = await requireApiAuth(["STUDENT"]);
    if (!user.studentProfileId) {
      return NextResponse.json({ error: "Student profile missing" }, { status: 403 });
    }

    const body = await request.json();
    const parsed = submitSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid submission payload" },
        { status: 400 }
      );
    }

    const assignment = await prisma.assignment.findUnique({
      where: { id: parsed.data.assignmentId },
    });
    if (!assignment) {
      return NextResponse.json({ error: "Assignment not found" }, { status: 404 });
    }

    await assertStudentEnrolled(user.studentProfileId, assignment.subjectId);

    let safeFileName: string | null = null;
    if (parsed.data.fileName) {
      const check = validateUploadedFile(parsed.data.fileName, parsed.data.fileSize ?? 1024);
      if (!check.valid) {
        return NextResponse.json({ error: check.error }, { status: 400 });
      }
      safeFileName = check.safeName ?? null;
    }

    const isLate = new Date() > new Date(assignment.dueDate);
    const submission = await prisma.assignmentSubmission.upsert({
      where: {
        assignmentId_studentId: {
          assignmentId: assignment.id,
          studentId: user.studentProfileId,
        },
      },
      update: {
        submissionText: parsed.data.submissionText,
        fileName: safeFileName,
        fileSize: parsed.data.fileSize ?? null,
        status: isLate ? "LATE" : "SUBMITTED",
        submittedAt: new Date(),
      },
      create: {
        assignmentId: assignment.id,
        studentId: user.studentProfileId,
        submissionText: parsed.data.submissionText,
        fileName: safeFileName,
        fileSize: parsed.data.fileSize ?? null,
        status: isLate ? "LATE" : "SUBMITTED",
      },
    });

    await syncStudentSubjectRisk(user.studentProfileId, assignment.subjectId);

    return NextResponse.json({ submission }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
