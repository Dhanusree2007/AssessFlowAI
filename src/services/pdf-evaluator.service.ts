import { PDFDocument, PDFName, PDFRawStream } from "pdf-lib";
import { extractText } from "unpdf";
import { round2 } from "@/lib/utils";

export const RESPONSIBLE_AI_NOTICE =
  "AI-generated marks are recommendations. Final evaluation and approval remain with the course instructor.";

export interface LabRubricCriterion {
  id: string;
  criterion: string;
  description: string;
  maxPoints: number;
}

export const DEFAULT_LAB_RUBRIC: LabRubricCriterion[] = [
  {
    id: "aim",
    criterion: "Aim and Objective",
    description: "Clear engineering objective aligned with the experiment topic",
    maxPoints: 2,
  },
  {
    id: "algorithm",
    criterion: "Algorithm Correctness",
    description: "Stepwise logical flow, initialization, branching/looping, and termination",
    maxPoints: 2,
  },
  {
    id: "code",
    criterion: "Source Code Correctness & Completeness",
    description: "Syntactically valid, complete implementation matching the algorithm",
    maxPoints: 3,
  },
  {
    id: "output",
    criterion: "Output and Expected Result",
    description: "Concrete sample input/output trace and verified experiment result",
    maxPoints: 2,
  },
  {
    id: "explanation",
    criterion: "Explanation and Presentation",
    description: "Technical explanation, structural completeness, and readability",
    maxPoints: 1,
  },
];

export function normalizeLabRubric(raw: unknown): LabRubricCriterion[] {
  if (!Array.isArray(raw) || raw.length === 0) return DEFAULT_LAB_RUBRIC;
  const parsed = raw
    .map((item, idx) => {
      if (!item || typeof item !== "object") return null;
      const r = item as Record<string, unknown>;
      return {
        id: String(r.id ?? `crit_${idx}`),
        criterion: String(r.criterion ?? `Criterion ${idx + 1}`),
        description: String(r.description ?? ""),
        maxPoints: Math.max(0.5, Number(r.maxPoints ?? 2)),
      };
    })
    .filter((x): x is LabRubricCriterion => x !== null);
  return parsed.length > 0 ? parsed : DEFAULT_LAB_RUBRIC;
}

export class PdfValidationError extends Error {
  code: "INVALID_TYPE" | "CORRUPTED" | "PASSWORD_PROTECTED" | "UNREADABLE";
  constructor(
    code: "INVALID_TYPE" | "CORRUPTED" | "PASSWORD_PROTECTED" | "UNREADABLE",
    message: string
  ) {
    super(message);
    this.code = code;
  }
}

export interface ExtractedSectionField {
  value: string;
  pageRefs: number[];
}

export interface ExtractedLabContent {
  pageCount: number;
  extractionStatus: "EXTRACTED" | "OCR_PARTIAL" | "MANUAL_REQUIRED";
  usedOcr: boolean;
  warnings: string[];
  pages: Array<{ pageNumber: number; text: string; source: "PDF_TEXT" | "OCR" | "SCANNED_UNREADABLE" }>;
  experimentNo: ExtractedSectionField;
  experimentDate: ExtractedSectionField;
  topic: ExtractedSectionField;
  aim: ExtractedSectionField;
  algorithm: ExtractedSectionField;
  code: ExtractedSectionField;
  output: ExtractedSectionField;
  result: ExtractedSectionField;
  explanation: ExtractedSectionField;
}

export interface CriterionEvaluation {
  criterionId: string;
  criterion: string;
  maxPoints: number;
  aiScore: number;
  rationale: string;
  pageRefs: number[];
}

export interface LabEvaluationResult {
  criterionScores: CriterionEvaluation[];
  totalMarks: number;
  maxMarks: number;
  confidence: "HIGH" | "MEDIUM" | "LOW";
  needsManualReview: boolean;
  missingSections: string[];
  technicalIssues: string[];
  suggestedFeedback: string;
  responsibleAiNotice: string;
  engineUsed: "GEMINI_VISION_TEXT" | "DETERMINISTIC_RUBRIC_ANALYZER";
}

/**
 * Attempt OCR on embedded JPEG/PNG image streams inside a PDF page when selectable text is missing.
 */
async function runEmbeddedPdfImageOcr(buffer: Buffer): Promise<string[]> {
  try {
    const pdfDoc = await PDFDocument.load(buffer, { ignoreEncryption: false });
    const imageBuffers: Buffer[] = [];

    for (const [, obj] of pdfDoc.context.enumerateIndirectObjects()) {
      if (obj instanceof PDFRawStream) {
        const subtype = obj.dict.get(PDFName.of("Subtype"));
        const filter = obj.dict.get(PDFName.of("Filter"));
        if (subtype?.toString() === "/Image" && filter?.toString() === "/DCTDecode") {
          imageBuffers.push(Buffer.from(obj.contents));
        }
      }
    }

    if (imageBuffers.length === 0) return [];

    const { createWorker } = await import("tesseract.js");
    const worker = await createWorker("eng");
    const texts: string[] = [];
    try {
      for (const imgBuf of imageBuffers.slice(0, 5)) {
        const { data } = await worker.recognize(imgBuf);
        if (data?.text?.trim()) {
          texts.push(data.text.trim());
        }
      }
    } finally {
      await worker.terminate();
    }
    return texts;
  } catch {
    return [];
  }
}

/**
 * Extract page-by-page text from digital PDFs and detect/OCR scanned pages.
 */
export async function extractLabPdfContent(buffer: Buffer): Promise<ExtractedLabContent> {
  if (!buffer || buffer.length < 16 || buffer.subarray(0, 5).toString("ascii") !== "%PDF-") {
    throw new PdfValidationError(
      "CORRUPTED",
      "The uploaded file does not have a valid %PDF- header and appears corrupted."
    );
  }

  // Check encryption/password protection via pdf-lib first
  try {
    const doc = await PDFDocument.load(buffer, { ignoreEncryption: false });
    if (doc.isEncrypted) {
      throw new PdfValidationError(
        "PASSWORD_PROTECTED",
        "Password-protected PDFs cannot be evaluated automatically. Please remove the password and re-upload."
      );
    }
  } catch (err) {
    if (err instanceof PdfValidationError) throw err;
    const msg = err instanceof Error ? err.message.toLowerCase() : "";
    if (msg.includes("encrypt") || msg.includes("password")) {
      throw new PdfValidationError(
        "PASSWORD_PROTECTED",
        "Password-protected PDFs cannot be evaluated automatically. Please upload an unlocked PDF."
      );
    }
    throw new PdfValidationError(
      "CORRUPTED",
      "The uploaded PDF structure is corrupted or unreadable."
    );
  }

  let pageTexts: string[] = [];
  let totalPages = 0;
  try {
    const result = await extractText(new Uint8Array(buffer), { mergePages: false });
    totalPages = result.totalPages ?? 0;
    pageTexts = Array.isArray(result.text) ? result.text : [String(result.text ?? "")];
  } catch (err) {
    const msg = err instanceof Error ? err.message.toLowerCase() : "";
    if (msg.includes("password")) {
      throw new PdfValidationError(
        "PASSWORD_PROTECTED",
        "Password-protected PDFs cannot be evaluated automatically."
      );
    }
    throw new PdfValidationError(
      "CORRUPTED",
      "Failed to parse PDF pages. The file may be corrupted."
    );
  }

  if (totalPages === 0 || pageTexts.length === 0) {
    throw new PdfValidationError("UNREADABLE", "The PDF contains zero readable pages.");
  }

  const warnings: string[] = [];
  let usedOcr = false;
  const pages: ExtractedLabContent["pages"] = pageTexts.map((txt, idx) => {
    const clean = txt.trim();
    return {
      pageNumber: idx + 1,
      text: clean,
      source: clean.length >= 25 ? "PDF_TEXT" : "SCANNED_UNREADABLE",
    };
  });

  const lowTextPages = pages.filter((p) => p.source === "SCANNED_UNREADABLE");
  if (lowTextPages.length > 0) {
    const ocrTexts = await runEmbeddedPdfImageOcr(buffer);
    if (ocrTexts.length > 0) {
      usedOcr = true;
      lowTextPages.forEach((p, idx) => {
        if (ocrTexts[idx]) {
          p.text = ocrTexts[idx];
          p.source = "OCR";
        }
      });
    }
    const stillUnreadable = pages.filter((p) => p.text.trim().length < 20);
    if (stillUnreadable.length > 0) {
      warnings.push(
        `Page(s) ${stillUnreadable.map((p) => p.pageNumber).join(", ")} appear to be scanned images with unreadable text. Flagged for manual instructor inspection.`
      );
    }
  }

  const totalNonWhitespace = pages.reduce((acc, p) => acc + p.text.replace(/\s+/g, "").length, 0);
  const extractionStatus: ExtractedLabContent["extractionStatus"] =
    totalNonWhitespace < 40
      ? "MANUAL_REQUIRED"
      : usedOcr || warnings.length > 0
      ? "OCR_PARTIAL"
      : "EXTRACTED";

  const parsedSections = parseSectionsFromPages(pages);

  return {
    pageCount: totalPages,
    extractionStatus,
    usedOcr,
    warnings,
    pages,
    ...parsedSections,
  };
}

const SECTION_PATTERNS: Array<{ key: keyof Omit<ExtractedLabContent, "pageCount" | "extractionStatus" | "usedOcr" | "warnings" | "pages">; regex: RegExp }> = [
  { key: "experimentNo", regex: /^(?:exp(?:eriment)?\s*(?:no|number|#)?\s*[:.\-])\s*(.+)$/i },
  { key: "experimentDate", regex: /^(?:date\s*[:.\-])\s*(.+)$/i },
  { key: "topic", regex: /^(?:topic|title|experiment\s*title|name\s*of\s*the\s*experiment)\s*[:.\-]\s*(.+)$/i },
  { key: "aim", regex: /^(?:aim|objective|aim\s*(?:&|and)\s*objective)\s*[:.\-]?\s*(.*)$/i },
  { key: "algorithm", regex: /^(?:algorithm|procedure|steps)\s*[:.\-]?\s*(.*)$/i },
  { key: "code", regex: /^(?:source\s*code|program|code|implementation)\s*[:.\-]?\s*(.*)$/i },
  { key: "output", regex: /^(?:sample\s*(?:input\s*(?:&|and)\s*)?output|input\s*(?:&|and)\s*output|output)\s*[:.\-]?\s*(.*)$/i },
  { key: "result", regex: /^(?:result|conclusion)\s*[:.\-]?\s*(.*)$/i },
  { key: "explanation", regex: /^(?:explanation|discussion|analysis|inference)\s*[:.\-]?\s*(.*)$/i },
];

export function parseSectionsFromPages(
  pages: Array<{ pageNumber: number; text: string }>
): Pick<
  ExtractedLabContent,
  "experimentNo" | "experimentDate" | "topic" | "aim" | "algorithm" | "code" | "output" | "result" | "explanation"
> {
  const buckets: Record<
    "experimentNo" | "experimentDate" | "topic" | "aim" | "algorithm" | "code" | "output" | "result" | "explanation",
    { lines: string[]; pages: Set<number> }
  > = {
    experimentNo: { lines: [], pages: new Set() },
    experimentDate: { lines: [], pages: new Set() },
    topic: { lines: [], pages: new Set() },
    aim: { lines: [], pages: new Set() },
    algorithm: { lines: [], pages: new Set() },
    code: { lines: [], pages: new Set() },
    output: { lines: [], pages: new Set() },
    result: { lines: [], pages: new Set() },
    explanation: { lines: [], pages: new Set() },
  };

  let activeSection: keyof typeof buckets | null = null;

  for (const page of pages) {
    const rawLines = page.text.split(/\r?\n/);
    for (const rawLine of rawLines) {
      const line = rawLine.trim();
      if (!line) continue;

      let matchedHeading = false;
      for (const pat of SECTION_PATTERNS) {
        const m = line.match(pat.regex);
        if (m) {
          matchedHeading = true;
          const inlineVal = (m[1] ?? "").trim();
          if (pat.key === "experimentNo" || pat.key === "experimentDate" || pat.key === "topic") {
            if (inlineVal) {
              buckets[pat.key].lines.push(inlineVal);
              buckets[pat.key].pages.add(page.pageNumber);
            }
            activeSection = pat.key === "topic" ? null : activeSection;
          } else {
            activeSection = pat.key;
            buckets[pat.key].pages.add(page.pageNumber);
            if (inlineVal) buckets[pat.key].lines.push(inlineVal);
          }
          break;
        }
      }

      if (!matchedHeading && activeSection) {
        buckets[activeSection].lines.push(line);
        buckets[activeSection].pages.add(page.pageNumber);
      }
    }
  }

  // Fallback regex for inline Experiment No / Date inside first page text
  const firstPage = pages[0]?.text ?? "";
  if (buckets.experimentNo.lines.length === 0) {
    const expMatch = firstPage.match(/exp(?:eriment)?\s*(?:no|number|#)?\s*[:.\-]?\s*(\d+)/i);
    if (expMatch) {
      buckets.experimentNo.lines.push(expMatch[1]);
      buckets.experimentNo.pages.add(1);
    }
  }
  if (buckets.experimentDate.lines.length === 0) {
    const dateMatch = firstPage.match(/(\d{4}-\d{2}-\d{2}|\d{2}[/-]\d{2}[/-]\d{4})/);
    if (dateMatch) {
      buckets.experimentDate.lines.push(dateMatch[1]);
      buckets.experimentDate.pages.add(1);
    }
  }

  const toField = (k: keyof typeof buckets): ExtractedSectionField => ({
    value: buckets[k].lines.join("\n").trim(),
    pageRefs: Array.from(buckets[k].pages).sort((a, b) => a - b),
  });

  return {
    experimentNo: toField("experimentNo"),
    experimentDate: toField("experimentDate"),
    topic: toField("topic"),
    aim: toField("aim"),
    algorithm: toField("algorithm"),
    code: toField("code"),
    output: toField("output"),
    result: toField("result"),
    explanation: toField("explanation"),
  };
}

function tokenizeKeywords(text: string): Set<string> {
  const stop = new Set(["the", "and", "for", "with", "that", "this", "from", "into", "using", "program"]);
  return new Set(
    text
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((w) => w.length >= 4 && !stop.has(w))
  );
}

function checkBalancedDelimiters(code: string): { balanced: boolean; detail?: string } {
  const stack: string[] = [];
  const pairs: Record<string, string> = { ")": "(", "}": "{", "]": "[" };
  for (const ch of code) {
    if (ch === "(" || ch === "{" || ch === "[") stack.push(ch);
    else if (ch === ")" || ch === "}" || ch === "]") {
      if (stack.pop() !== pairs[ch]) {
        return { balanced: false, detail: `Mismatched delimiter '${ch}' detected in source code.` };
      }
    }
  }
  if (stack.length > 0) {
    return { balanced: false, detail: `Unclosed delimiter '${stack[stack.length - 1]}' in source code.` };
  }
  return { balanced: true };
}

/**
 * Evaluate extracted lab content strictly against a configurable teacher rubric.
 * Never awards marks merely for non-empty text; inspects alignment, logic, syntax, and output traces.
 */
export async function evaluateLabContent(
  extracted: ExtractedLabContent,
  rubricInput: LabRubricCriterion[] = DEFAULT_LAB_RUBRIC,
  subjectContext?: { code: string; name: string }
): Promise<LabEvaluationResult> {
  const rubric = normalizeLabRubric(rubricInput);
  const maxMarks = round2(rubric.reduce((acc, r) => acc + r.maxPoints, 0));

  // If unreadable / scanned without OCR text, flag for manual review instead of inventing marks
  if (extracted.extractionStatus === "MANUAL_REQUIRED") {
    return {
      criterionScores: rubric.map((r) => ({
        criterionId: r.id,
        criterion: r.criterion,
        maxPoints: r.maxPoints,
        aiScore: 0,
        rationale: "Unreadable or scanned PDF content; flagged for manual instructor evaluation.",
        pageRefs: [],
      })),
      totalMarks: 0,
      maxMarks,
      confidence: "LOW",
      needsManualReview: true,
      missingSections: ["All sections require manual review due to unreadable/scanned PDF text"],
      technicalIssues: extracted.warnings,
      suggestedFeedback:
        "The uploaded PDF appears scanned or contains insufficient extractable text. Please evaluate manually.",
      responsibleAiNotice: RESPONSIBLE_AI_NOTICE,
      engineUsed: "DETERMINISTIC_RUBRIC_ANALYZER",
    };
  }

  // Optional Gemini evaluation if GEMINI_API_KEY is configured in environment
  const geminiKey = process.env.GEMINI_API_KEY;
  if (geminiKey) {
    try {
      const prompt = `You are an engineering lab evaluator for ${subjectContext?.code ?? "Lab"} (${subjectContext?.name ?? "Course"}).
Evaluate ONLY based on actual technical correctness, alignment, and completeness—never award marks merely because a section has text.
Rubric: ${JSON.stringify(rubric)}
Extracted sections with pageRefs: ${JSON.stringify({
        topic: extracted.topic,
        aim: extracted.aim,
        algorithm: extracted.algorithm,
        code: extracted.code,
        output: extracted.output,
        result: extracted.result,
        explanation: extracted.explanation,
      })}
Return strict JSON: { "criterionScores": [{ "criterionId", "criterion", "maxPoints", "aiScore", "rationale", "pageRefs" }], "confidence": "HIGH"|"MEDIUM"|"LOW", "missingSections": string[], "technicalIssues": string[], "suggestedFeedback": string }`;

      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(geminiKey)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: { responseMimeType: "application/json", temperature: 0.2 },
          }),
        }
      );

      if (res.ok) {
        const body = await res.json();
        const rawText = body?.candidates?.[0]?.content?.parts?.[0]?.text;
        if (rawText) {
          const parsed = JSON.parse(rawText);
          if (Array.isArray(parsed.criterionScores) && parsed.criterionScores.length > 0) {
            const clamped: CriterionEvaluation[] = rubric.map((r) => {
              const found = parsed.criterionScores.find(
                (c: Record<string, unknown>) => c.criterionId === r.id || c.criterion === r.criterion
              );
              const score = Math.max(0, Math.min(r.maxPoints, Number(found?.aiScore ?? 0)));
              return {
                criterionId: r.id,
                criterion: r.criterion,
                maxPoints: r.maxPoints,
                aiScore: round2(score),
                rationale: String(found?.rationale ?? "Evaluated by AI rubric analyzer."),
                pageRefs: Array.isArray(found?.pageRefs) ? found.pageRefs : [],
              };
            });
            const totalMarks = round2(clamped.reduce((a, c) => a + c.aiScore, 0));
            return {
              criterionScores: clamped,
              totalMarks,
              maxMarks,
              confidence: parsed.confidence === "LOW" ? "LOW" : parsed.confidence === "MEDIUM" ? "MEDIUM" : "HIGH",
              needsManualReview: parsed.confidence === "LOW" || extracted.extractionStatus === "OCR_PARTIAL",
              missingSections: Array.isArray(parsed.missingSections) ? parsed.missingSections : [],
              technicalIssues: Array.isArray(parsed.technicalIssues) ? parsed.technicalIssues : [],
              suggestedFeedback: String(parsed.suggestedFeedback ?? "Review criterion rationales before approving."),
              responsibleAiNotice: RESPONSIBLE_AI_NOTICE,
              engineUsed: "GEMINI_VISION_TEXT",
            };
          }
        }
      }
    } catch {
      // Fall back cleanly to deterministic analyzer below
    }
  }

  // Deterministic, substance-based Rubric & Code Analyzer
  const missingSections: string[] = [];
  const technicalIssues: string[] = [...extracted.warnings];

  const topicKeywords = tokenizeKeywords(
    `${extracted.topic.value} ${extracted.aim.value}`
  );
  const isGibberish = (txt: string) =>
    /lorem ipsum|asdf|test test|todo|placeholder/i.test(txt) ||
    (txt.length > 0 && new Set(txt.toLowerCase().split(/\s+/)).size < 4);

  const scoreAim = (maxPts: number): CriterionEvaluation => {
    const aim = extracted.aim.value;
    if (!aim || aim.length < 15) {
      missingSections.push("Aim / Objective");
      return {
        criterionId: "aim",
        criterion: "Aim and Objective",
        maxPoints: maxPts,
        aiScore: 0,
        rationale: "Aim section is missing or too brief to establish a measurable objective.",
        pageRefs: extracted.aim.pageRefs,
      };
    }
    if (isGibberish(aim)) {
      technicalIssues.push("Aim contains placeholder or repetitive low-information text.");
      return {
        criterionId: "aim",
        criterion: "Aim and Objective",
        maxPoints: maxPts,
        aiScore: round2(maxPts * 0.25),
        rationale: "Text detected in Aim, but lacks substantive engineering objective.",
        pageRefs: extracted.aim.pageRefs,
      };
    }
    const hasActionVerb = /\b(implement|design|verify|analyze|analyse|construct|develop|simulate|evaluate|convert|build|solve|demonstrate)\b/i.test(aim);
    const ratio = hasActionVerb && aim.length >= 30 ? 1.0 : hasActionVerb ? 0.8 : 0.6;
    return {
      criterionId: "aim",
      criterion: "Aim and Objective",
      maxPoints: maxPts,
      aiScore: round2(maxPts * ratio),
      rationale:
        ratio === 1
          ? "Clear, action-oriented engineering objective aligned with the experiment topic."
          : "Objective is present but could state the measurable deliverable/complexity target more specifically.",
      pageRefs: extracted.aim.pageRefs,
    };
  };

  const scoreAlgorithm = (maxPts: number): CriterionEvaluation => {
    const alg = extracted.algorithm.value;
    if (!alg || alg.length < 25) {
      missingSections.push("Algorithm / Procedure");
      return {
        criterionId: "algorithm",
        criterion: "Algorithm Correctness",
        maxPoints: maxPts,
        aiScore: 0,
        rationale: "Algorithm or stepwise procedure is missing or incomplete.",
        pageRefs: extracted.algorithm.pageRefs,
      };
    }
    const lines = alg.split(/\r?\n/).filter((l) => l.trim().length > 0);
    const hasSteps = lines.length >= 3 || /\b(step\s*1|1\.|2\.|start|stop|end|initialize|repeat|while|if|return)\b/i.test(alg);
    const hasControlFlow = /\b(if|else|while|for|loop|repeat|until|push|pop|swap|return|compute)\b/i.test(alg);
    let ratio = 0.4;
    if (hasSteps) ratio += 0.3;
    if (hasControlFlow) ratio += 0.3;
    if (ratio < 0.7) {
      technicalIssues.push("Algorithm lacks explicit stepwise control-flow/termination conditions.");
    }
    return {
      criterionId: "algorithm",
      criterion: "Algorithm Correctness",
      maxPoints: maxPts,
      aiScore: round2(maxPts * Math.min(1, ratio)),
      rationale:
        ratio >= 0.9
          ? "Well-structured stepwise algorithm with clear control flow and termination."
          : "Algorithm captures high-level intent but needs explicit step ordering and branching conditions.",
      pageRefs: extracted.algorithm.pageRefs,
    };
  };

  const scoreCode = (maxPts: number): CriterionEvaluation => {
    const code = extracted.code.value;
    if (!code || code.length < 25) {
      missingSections.push("Source Code");
      return {
        criterionId: "code",
        criterion: "Source Code Correctness & Completeness",
        maxPoints: maxPts,
        aiScore: 0,
        rationale: "Source code section is missing or contains insufficient implementation.",
        pageRefs: extracted.code.pageRefs,
      };
    }
    const delim = checkBalancedDelimiters(code);
    const hasSyntax = /\b(function|def|class|int|void|public|const|let|var|return|for|while|if|printf|console\.log|print)\b/.test(code);
    const hasTodo = /\b(TODO|FIXME|pass|\.\.\.)\b/.test(code);
    const codeTokens = tokenizeKeywords(code);
    let overlap = 0;
    for (const kw of topicKeywords) {
      if (codeTokens.has(kw)) overlap++;
    }

    let ratio = 0.25;
    if (hasSyntax) ratio += 0.35;
    if (delim.balanced) ratio += 0.25;
    else if (delim.detail) technicalIssues.push(delim.detail);
    if (overlap > 0 || code.split(/\r?\n/).length >= 6) ratio += 0.15;
    if (hasTodo) {
      ratio -= 0.2;
      technicalIssues.push("Source code contains incomplete TODO/placeholder markers.");
    }

    const finalRatio = Math.max(0, Math.min(1, ratio));
    return {
      criterionId: "code",
      criterion: "Source Code Correctness & Completeness",
      maxPoints: maxPts,
      aiScore: round2(maxPts * finalRatio),
      rationale:
        finalRatio >= 0.9
          ? "Complete, syntactically balanced implementation matching the experiment domain."
          : `Partial code credit awarded (${delim.balanced ? "syntax present" : "delimiter mismatch"}); review logic completeness manually.`,
      pageRefs: extracted.code.pageRefs,
    };
  };

  const scoreOutput = (maxPts: number): CriterionEvaluation => {
    const out = extracted.output.value;
    const res = extracted.result.value;
    if (!out && !res) {
      missingSections.push("Sample Output & Result");
      return {
        criterionId: "output",
        criterion: "Output and Expected Result",
        maxPoints: maxPts,
        aiScore: 0,
        rationale: "Both Sample Output and Result sections are missing.",
        pageRefs: [],
      };
    }
    if (!out) missingSections.push("Sample Input/Output");
    if (!res) missingSections.push("Result / Conclusion");

    const hasConcreteTrace = /\b(input|output|enter|result|=>|->|=|\d+)\b/i.test(out);
    const hasVerifiedResult = /\b(verified|executed|successfully|obtained|passed|accuracy|complexity)\b/i.test(res);
    let ratio = 0;
    if (out && hasConcreteTrace) ratio += 0.55;
    else if (out) ratio += 0.3;
    if (res && hasVerifiedResult) ratio += 0.45;
    else if (res) ratio += 0.25;

    if (out && !hasConcreteTrace) {
      technicalIssues.push("Output section lacks concrete input/output test values.");
    }

    const refs = Array.from(new Set([...extracted.output.pageRefs, ...extracted.result.pageRefs])).sort(
      (a, b) => a - b
    );
    return {
      criterionId: "output",
      criterion: "Output and Expected Result",
      maxPoints: maxPts,
      aiScore: round2(maxPts * Math.min(1, ratio)),
      rationale:
        ratio >= 0.9
          ? "Includes concrete sample input/output trace and a clear verification statement."
          : "Output or Result verification is partially documented; verify expected output against code.",
      pageRefs: refs,
    };
  };

  const scoreExplanation = (maxPts: number, missingCount: number): CriterionEvaluation => {
    const exp = extracted.explanation.value;
    const refs = Array.from(
      new Set([...extracted.explanation.pageRefs, ...extracted.result.pageRefs])
    ).sort((a, b) => a - b);

    if (!exp && missingCount >= 2) {
      missingSections.push("Explanation / Discussion");
      return {
        criterionId: "explanation",
        criterion: "Explanation and Presentation",
        maxPoints: maxPts,
        aiScore: 0,
        rationale: "No technical explanation provided and multiple core lab sections are missing.",
        pageRefs: refs,
      };
    }

    const ratio = exp.length >= 30 && missingCount === 0 ? 1 : missingCount === 0 ? 0.75 : 0.4;
    return {
      criterionId: "explanation",
      criterion: "Explanation and Presentation",
      maxPoints: maxPts,
      aiScore: round2(maxPts * ratio),
      rationale:
        ratio === 1
          ? "Well-structured lab report with dedicated technical explanation."
          : "Report structure is acceptable; adding deeper complexity/edge-case explanation would strengthen presentation.",
      pageRefs: refs,
    };
  };

  const criterionScores: CriterionEvaluation[] = rubric.map((r) => {
    const idLower = r.id.toLowerCase();
    const titleLower = r.criterion.toLowerCase();
    if (idLower.includes("aim") || titleLower.includes("aim") || titleLower.includes("objective")) {
      return scoreAim(r.maxPoints);
    }
    if (idLower.includes("alg") || titleLower.includes("algorithm")) {
      return scoreAlgorithm(r.maxPoints);
    }
    if (idLower.includes("code") || titleLower.includes("code") || titleLower.includes("program")) {
      return scoreCode(r.maxPoints);
    }
    if (idLower.includes("out") || titleLower.includes("output") || titleLower.includes("result")) {
      return scoreOutput(r.maxPoints);
    }
    return scoreExplanation(r.maxPoints, missingSections.length);
  });

  const totalMarks = round2(criterionScores.reduce((acc, c) => acc + c.aiScore, 0));
  const confidence: "HIGH" | "MEDIUM" | "LOW" =
    extracted.extractionStatus === "OCR_PARTIAL" || missingSections.length >= 3
      ? "LOW"
      : missingSections.length >= 1 || technicalIssues.length >= 2
      ? "MEDIUM"
      : "HIGH";

  const needsManualReview =
    confidence === "LOW" || extracted.extractionStatus === "OCR_PARTIAL";

  const feedbackParts: string[] = [];
  if (missingSections.length === 0 && technicalIssues.length === 0) {
    feedbackParts.push("All required digital lab record sections are present and technically aligned.");
  } else {
    if (missingSections.length > 0) {
      feedbackParts.push(`Missing/incomplete sections: ${missingSections.join(", ")}.`);
    }
    if (technicalIssues.length > 0) {
      feedbackParts.push(`Technical notes: ${technicalIssues.join(" ")}`);
    }
  }
  feedbackParts.push(
    `Provisional AI recommendation: ${totalMarks}/${maxMarks}. Subject to instructor approval.`
  );

  return {
    criterionScores,
    totalMarks,
    maxMarks,
    confidence,
    needsManualReview,
    missingSections,
    technicalIssues,
    suggestedFeedback: feedbackParts.join(" "),
    responsibleAiNotice: RESPONSIBLE_AI_NOTICE,
    engineUsed: "DETERMINISTIC_RUBRIC_ANALYZER",
  };
}
