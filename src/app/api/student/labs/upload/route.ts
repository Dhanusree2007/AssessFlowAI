import fs from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { assertStudentEnrolled, handleApiError, requireApiAuth } from "@/lib/rbac";
import {
  evaluateLabContent,
  extractLabPdfContent,
  normalizeLabRubric,
  PdfValidationError,
  RESPONSIBLE_AI_NOTICE,
} from "@/services/pdf-evaluator.service";
import { notifyUser } from "@/services/notification.service";

const MAX_PDF_BYTES = 10 * 1024 * 1024; // 10 MB

export async function POST(request: Request) {
  try {
    const user = await requireApiAuth(["STUDENT"]);
    if (!user.studentProfileId) {
      return NextResponse.json({ error: "Student profile missing" }, { status: 403 });
    }

    const formData = await request.formData();
    const file = formData.get("file");
    const subjectId = String(formData.get("subjectId") ?? "").trim();
    const expNoRaw = formData.get("experimentNo");
    const topicOverride = String(formData.get("topic") ?? "").trim();
    const dateOverride = String(formData.get("experimentDate") ?? "").trim();

    if (!subjectId) {
      return NextResponse.json({ error: "Subject selection is required." }, { status: 400 });
    }
    await assertStudentEnrolled(user.studentProfileId, subjectId);

    if (!(file instanceof File)) {
      return NextResponse.json({ error: "Please attach a PDF lab record file." }, { status: 400 });
    }

    const lowerName = file.name.toLowerCase();
    if (!lowerName.endsWith(".pdf") && file.type !== "application/pdf") {
      return NextResponse.json(
        { error: "Unsupported file format. Only PDF files (.pdf) are accepted." },
        { status: 400 }
      );
    }

    if (file.size <= 0 || file.size > MAX_PDF_BYTES) {
      return NextResponse.json(
        { error: "PDF file size must be between 1 byte and 10 MB." },
        { status: 400 }
      );
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    const subject = await prisma.subject.findUnique({
      where: { id: subjectId },
      include: {
        teacherAssignments: {
          include: { teacher: { select: { userId: true } } },
        },
      },
    });
    if (!subject) {
      return NextResponse.json({ error: "Subject not found." }, { status: 404 });
    }

    // Extract PDF text & run OCR fallback if scanned
    let extracted;
    try {
      extracted = await extractLabPdfContent(buffer);
    } catch (err) {
      if (err instanceof PdfValidationError) {
        return NextResponse.json({ error: err.message, code: err.code }, { status: 422 });
      }
      return NextResponse.json(
        { error: "Failed to process PDF file. Please verify the document is valid." },
        { status: 422 }
      );
    }

    const rubric = normalizeLabRubric(subject.labRubricConfig);
    const maxMarks = rubric.reduce((acc, r) => acc + r.maxPoints, 0);

    // Run AI / Rubric Evaluation
    let evaluation;
    let aiStatus: "PROVISIONAL" | "MANUAL_REQUIRED" = "PROVISIONAL";
    try {
      evaluation = await evaluateLabContent(extracted, rubric, {
        code: subject.code,
        name: subject.name,
      });
      if (evaluation.needsManualReview) {
        aiStatus = "MANUAL_REQUIRED";
      }
    } catch {
      aiStatus = "MANUAL_REQUIRED";
      evaluation = {
        criterionScores: rubric.map((r) => ({
          criterionId: r.id,
          criterion: r.criterion,
          maxPoints: r.maxPoints,
          aiScore: 0,
          rationale: "AI evaluation encountered an unexpected error; flagged for manual grading.",
          pageRefs: [],
        })),
        totalMarks: 0,
        maxMarks,
        confidence: "LOW" as const,
        needsManualReview: true,
        missingSections: [],
        technicalIssues: ["AI evaluation failed; manual instructor review required."],
        suggestedFeedback: "Automatic evaluation could not complete. Please evaluate manually.",
        responsibleAiNotice: RESPONSIBLE_AI_NOTICE,
        engineUsed: "DETERMINISTIC_RUBRIC_ANALYZER" as const,
      };
    }

    // Store PDF securely outside public/
    const uploadDir = path.resolve(process.cwd(), "uploads", "labs", user.studentProfileId);
    await fs.mkdir(uploadDir, { recursive: true });
    const safeOrigName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 120);
    const storedFileName = `${crypto.randomUUID()}.pdf`;
    const relativeStoragePath = path.join("uploads", "labs", user.studentProfileId, storedFileName);
    await fs.writeFile(path.resolve(process.cwd(), relativeStoragePath), buffer);

    const extractedExpNo = parseInt(extracted.experimentNo.value.match(/\d+/)?.[0] ?? "", 10);
    const experimentNo =
      expNoRaw && Number(expNoRaw) >= 1
        ? Number(expNoRaw)
        : Number.isFinite(extractedExpNo) && extractedExpNo >= 1
        ? extractedExpNo
        : 1;

    const parsedDate =
      dateOverride && !Number.isNaN(Date.parse(dateOverride))
        ? new Date(dateOverride)
        : extracted.experimentDate.value && !Number.isNaN(Date.parse(extracted.experimentDate.value))
        ? new Date(extracted.experimentDate.value)
        : new Date();

    const topic =
      topicOverride || extracted.topic.value || `Experiment #${experimentNo} (PDF Submission)`;

    const existing = await prisma.labRecord.findUnique({
      where: {
        subjectId_studentId_experimentNo: {
          subjectId,
          studentId: user.studentProfileId,
          experimentNo,
        },
      },
    });

    if (existing?.status === "GRADED") {
      return NextResponse.json(
        {
          error: `Experiment #${experimentNo} has already been graded and finalized by your instructor. Choose another experiment number.`,
        },
        { status: 409 }
      );
    }

    const record = await prisma.labRecord.upsert({
      where: {
        subjectId_studentId_experimentNo: {
          subjectId,
          studentId: user.studentProfileId,
          experimentNo,
        },
      },
      update: {
        experimentDate: parsedDate,
        topic,
        aim: extracted.aim.value || "Extracted from uploaded PDF (see PDF preview)",
        algorithm: extracted.algorithm.value || "Not detected in PDF",
        code: extracted.code.value || "Not detected in PDF",
        output: extracted.output.value || "Not detected in PDF",
        result: extracted.result.value || "Not detected in PDF",
        explanation: extracted.explanation.value || null,
        fileName: safeOrigName,
        filePath: relativeStoragePath,
        fileSize: file.size,
        mimeType: "application/pdf",
        submissionType: "PDF",
        extractionStatus: extracted.extractionStatus,
        extractedData: extracted as unknown as object,
        aiEvaluationStatus: aiStatus,
        aiCriterionScores: evaluation.criterionScores as unknown as object,
        aiTotalMarks: evaluation.totalMarks,
        aiConfidence: evaluation.confidence,
        aiMissingSections: evaluation.missingSections as unknown as object,
        aiTechnicalIssues: evaluation.technicalIssues as unknown as object,
        aiSuggestedFeedback: evaluation.suggestedFeedback,
        maxMarks: evaluation.maxMarks,
        // Marks remain NULL (provisional only) until teacher approval!
        marks: null,
        teacherDecision: null,
        status: "SUBMITTED",
        submittedAt: new Date(),
      },
      create: {
        subjectId,
        studentId: user.studentProfileId,
        experimentNo,
        experimentDate: parsedDate,
        topic,
        aim: extracted.aim.value || "Extracted from uploaded PDF (see PDF preview)",
        algorithm: extracted.algorithm.value || "Not detected in PDF",
        code: extracted.code.value || "Not detected in PDF",
        output: extracted.output.value || "Not detected in PDF",
        result: extracted.result.value || "Not detected in PDF",
        explanation: extracted.explanation.value || null,
        fileName: safeOrigName,
        filePath: relativeStoragePath,
        fileSize: file.size,
        mimeType: "application/pdf",
        submissionType: "PDF",
        extractionStatus: extracted.extractionStatus,
        extractedData: extracted as unknown as object,
        aiEvaluationStatus: aiStatus,
        aiCriterionScores: evaluation.criterionScores as unknown as object,
        aiTotalMarks: evaluation.totalMarks,
        aiConfidence: evaluation.confidence,
        aiMissingSections: evaluation.missingSections as unknown as object,
        aiTechnicalIssues: evaluation.technicalIssues as unknown as object,
        aiSuggestedFeedback: evaluation.suggestedFeedback,
        maxMarks: evaluation.maxMarks,
        status: "SUBMITTED",
      },
    });

    const updatedWithUrl = await prisma.labRecord.update({
      where: { id: record.id },
      data: { fileUrl: `/api/labs/files/${record.id}` },
    });

    await prisma.labEvaluationHistory.createMany({
      data: [
        {
          labRecordId: record.id,
          actorId: user.userId,
          actorName: user.name,
          actorRole: user.role,
          action: "UPLOADED",
          notes: `Uploaded PDF "${safeOrigName}" (${extracted.pageCount} pages, ${extracted.extractionStatus}).`,
        },
        {
          labRecordId: record.id,
          actorId: null,
          actorName: "AssessFlowAI Evaluator",
          actorRole: "SYSTEM",
          action: aiStatus === "MANUAL_REQUIRED" ? "AI_FAILED" : "AI_EVALUATED",
          provisionalMarks: evaluation.totalMarks,
          notes: evaluation.suggestedFeedback,
          details: {
            confidence: evaluation.confidence,
            engineUsed: evaluation.engineUsed,
            missingSections: evaluation.missingSections,
          },
        },
      ],
    });

    for (const ta of subject.teacherAssignments) {
      await notifyUser({
        userId: ta.teacher.userId,
        title: `Lab PDF Ready for Review (${subject.code})`,
        message: `${user.name} uploaded Exp #${experimentNo} (${safeOrigName}). Provisional AI score: ${evaluation.totalMarks}/${evaluation.maxMarks}.`,
        type: "ASSIGNMENT",
        link: "/teacher?tab=labs",
      });
    }

    return NextResponse.json(
      {
        labRecord: updatedWithUrl,
        evaluation,
        responsibleAiNotice: RESPONSIBLE_AI_NOTICE,
      },
      { status: 201 }
    );
  } catch (error) {
    return handleApiError(error);
  }
}
