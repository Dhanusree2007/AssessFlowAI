import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { assertStudentEnrolled, handleApiError, requireApiAuth } from "@/lib/rbac";
import { labRecordSubmitSchema, validateUploadedFile } from "@/lib/validators";
import {
  evaluateLabContent,
  normalizeLabRubric,
  RESPONSIBLE_AI_NOTICE,
} from "@/services/pdf-evaluator.service";
import { syncStudentSubjectRisk } from "@/services/risk-engine.service";

const extendedLabSchema = labRecordSubmitSchema.extend({
  explanation: z.string().trim().max(4000).optional(),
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
    const parsed = extendedLabSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid lab record payload" },
        { status: 400 }
      );
    }

    const d = parsed.data;
    await assertStudentEnrolled(user.studentProfileId, d.subjectId);

    const existing = await prisma.labRecord.findUnique({
      where: {
        subjectId_studentId_experimentNo: {
          subjectId: d.subjectId,
          studentId: user.studentProfileId,
          experimentNo: d.experimentNo,
        },
      },
    });
    if (existing?.status === "GRADED") {
      return NextResponse.json(
        { error: `Experiment #${d.experimentNo} is already graded and locked.` },
        { status: 409 }
      );
    }

    let safeFileName: string | null = null;
    if (d.fileName) {
      const check = validateUploadedFile(d.fileName, d.fileSize ?? 1024);
      if (!check.valid) {
        return NextResponse.json({ error: check.error }, { status: 400 });
      }
      safeFileName = check.safeName ?? null;
    }

    const subject = await prisma.subject.findUnique({ where: { id: d.subjectId } });
    const rubric = normalizeLabRubric(subject?.labRubricConfig);

    // Run rubric analyzer on form fields as provisional recommendation too
    const evaluation = await evaluateLabContent(
      {
        pageCount: 1,
        extractionStatus: "EXTRACTED",
        usedOcr: false,
        warnings: [],
        pages: [{ pageNumber: 1, text: `${d.topic}\n${d.aim}\n${d.algorithm}\n${d.code}\n${d.output}\n${d.result}`, source: "PDF_TEXT" }],
        experimentNo: { value: String(d.experimentNo), pageRefs: [1] },
        experimentDate: { value: d.experimentDate, pageRefs: [1] },
        topic: { value: d.topic, pageRefs: [1] },
        aim: { value: d.aim, pageRefs: [1] },
        algorithm: { value: d.algorithm, pageRefs: [1] },
        code: { value: d.code, pageRefs: [1] },
        output: { value: d.output, pageRefs: [1] },
        result: { value: d.result, pageRefs: [1] },
        explanation: { value: d.explanation ?? "", pageRefs: d.explanation ? [1] : [] },
      },
      rubric,
      subject ? { code: subject.code, name: subject.name } : undefined
    );

    const record = await prisma.labRecord.upsert({
      where: {
        subjectId_studentId_experimentNo: {
          subjectId: d.subjectId,
          studentId: user.studentProfileId,
          experimentNo: d.experimentNo,
        },
      },
      update: {
        experimentDate: new Date(d.experimentDate),
        topic: d.topic,
        aim: d.aim,
        algorithm: d.algorithm,
        code: d.code,
        output: d.output,
        result: d.result,
        explanation: d.explanation ?? null,
        fileName: safeFileName,
        fileSize: d.fileSize ?? null,
        submissionType: "FORM",
        extractionStatus: "EXTRACTED",
        aiEvaluationStatus: evaluation.needsManualReview ? "MANUAL_REQUIRED" : "PROVISIONAL",
        aiCriterionScores: evaluation.criterionScores as unknown as object,
        aiTotalMarks: evaluation.totalMarks,
        aiConfidence: evaluation.confidence,
        aiMissingSections: evaluation.missingSections as unknown as object,
        aiTechnicalIssues: evaluation.technicalIssues as unknown as object,
        aiSuggestedFeedback: evaluation.suggestedFeedback,
        maxMarks: evaluation.maxMarks,
        marks: null,
        teacherDecision: null,
        status: "SUBMITTED",
        submittedAt: new Date(),
      },
      create: {
        subjectId: d.subjectId,
        studentId: user.studentProfileId,
        experimentNo: d.experimentNo,
        experimentDate: new Date(d.experimentDate),
        topic: d.topic,
        aim: d.aim,
        algorithm: d.algorithm,
        code: d.code,
        output: d.output,
        result: d.result,
        explanation: d.explanation ?? null,
        fileName: safeFileName,
        fileSize: d.fileSize ?? null,
        submissionType: "FORM",
        extractionStatus: "EXTRACTED",
        aiEvaluationStatus: evaluation.needsManualReview ? "MANUAL_REQUIRED" : "PROVISIONAL",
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

    await prisma.labEvaluationHistory.create({
      data: {
        labRecordId: record.id,
        actorId: user.userId,
        actorName: user.name,
        actorRole: user.role,
        action: "AI_EVALUATED",
        provisionalMarks: evaluation.totalMarks,
        notes: evaluation.suggestedFeedback,
      },
    });

    await syncStudentSubjectRisk(user.studentProfileId, d.subjectId);

    return NextResponse.json(
      { labRecord: record, evaluation, responsibleAiNotice: RESPONSIBLE_AI_NOTICE },
      { status: 201 }
    );
  } catch (error) {
    return handleApiError(error);
  }
}
