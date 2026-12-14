import { describe, expect, it } from "vitest";
import { PDFDocument, StandardFonts } from "pdf-lib";
import {
  DEFAULT_LAB_RUBRIC,
  evaluateLabContent,
  extractLabPdfContent,
  PdfValidationError,
} from "@/services/pdf-evaluator.service";

async function buildSampleLabPdf(pagesContent: string[][]): Promise<Buffer> {
  const pdfDoc = await PDFDocument.create();
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);

  for (const lines of pagesContent) {
    const page = pdfDoc.addPage([600, 800]);
    let y = 750;
    for (const line of lines) {
      page.drawText(line, { x: 40, y, size: 11, font });
      y -= 18;
    }
  }

  return Buffer.from(await pdfDoc.save());
}

describe("AI-Powered PDF Lab Evaluation Engine", () => {
  it("extracts multi-page lab sections with accurate page references and evaluates rubric criteria", async () => {
    const pdfBuf = await buildSampleLabPdf([
      [
        "Experiment No: 3",
        "Date: 2026-12-10",
        "Topic: Binary Search Tree Insertion and Inorder Traversal",
        "Aim:",
        "To design and implement a Binary Search Tree in JavaScript supporting recursive insertion and inorder traversal.",
        "Algorithm:",
        "1. Initialize root node as null.",
        "2. If value < current.val, recurse left; else recurse right.",
        "3. Return new Node when null leaf is reached.",
      ],
      [
        "Source Code:",
        "function insertNode(root, val) {",
        "  if (!root) return { val, left: null, right: null };",
        "  if (val < root.val) root.left = insertNode(root.left, val);",
        "  else root.right = insertNode(root.right, val);",
        "  return root;",
        "}",
        "Sample Output:",
        "Input: [50, 30, 70, 20, 40] => Inorder Output: 20 30 40 50 70",
        "Result:",
        "Verified BST insertion and sorted inorder traversal successfully.",
        "Explanation:",
        "Inorder traversal visits left subtree, node, and right subtree in O(n) time.",
      ],
    ]);

    const extracted = await extractLabPdfContent(pdfBuf);
    expect(extracted.pageCount).toBe(2);
    expect(extracted.extractionStatus).toBe("EXTRACTED");
    expect(extracted.experimentNo.value).toContain("3");
    expect(extracted.aim.pageRefs).toEqual([1]);
    expect(extracted.code.pageRefs).toEqual([2]);
    expect(extracted.output.pageRefs).toEqual([2]);

    const evalRes = await evaluateLabContent(extracted, DEFAULT_LAB_RUBRIC, {
      code: "CS25301",
      name: "Data Structures & Algorithms",
    });

    expect(evalRes.totalMarks).toBeGreaterThanOrEqual(8.5);
    expect(evalRes.maxMarks).toBe(10);
    expect(evalRes.confidence).toBe("HIGH");
    expect(evalRes.needsManualReview).toBe(false);
    expect(evalRes.responsibleAiNotice).toContain("Final evaluation and approval remain with the course instructor");
  });

  it("rejects corrupted non-PDF payloads cleanly", async () => {
    const corrupted = Buffer.from("NOT_A_PDF_FILE_CONTENT");
    await expect(extractLabPdfContent(corrupted)).rejects.toThrow(PdfValidationError);
  });

  it("flags blank/scanned PDFs without selectable text for manual review instead of inventing marks", async () => {
    const emptyPdf = await buildSampleLabPdf([[]]);
    const extracted = await extractLabPdfContent(emptyPdf);
    expect(extracted.extractionStatus).toBe("MANUAL_REQUIRED");

    const evalRes = await evaluateLabContent(extracted, DEFAULT_LAB_RUBRIC);
    expect(evalRes.needsManualReview).toBe(true);
    expect(evalRes.totalMarks).toBe(0);
    expect(evalRes.confidence).toBe("LOW");
  });

  it("penalizes placeholder/incomplete text rather than awarding full marks for non-empty strings", async () => {
    const weakPdf = await buildSampleLabPdf([
      [
        "Topic: Stack",
        "Aim: lorem ipsum placeholder",
        "Algorithm: test test",
        "Source Code: function broken( { return;",
      ],
    ]);
    const extracted = await extractLabPdfContent(weakPdf);
    const evalRes = await evaluateLabContent(extracted, DEFAULT_LAB_RUBRIC);

    expect(evalRes.totalMarks).toBeLessThan(5);
    expect(evalRes.technicalIssues.length).toBeGreaterThan(0);
    expect(evalRes.missingSections.length).toBeGreaterThan(0);
  });
});
