import { describe, expect, it } from "vitest";
import { hashPassword, signSessionToken, verifyPassword, verifySessionToken } from "@/lib/auth";
import { sanitizeQuizForStudent } from "@/lib/quiz-sanitizer";
import { validateUploadedFile } from "@/lib/validators";

describe("Security Controls: Password Hashing, JWT, Quiz Key Lock & Upload Validation", () => {
  it("hashes and verifies passwords using salted scrypt without storing plaintext", () => {
    const hash = hashPassword("StrongPass@2025");
    expect(hash.startsWith("scrypt$")).toBe(true);
    expect(verifyPassword("StrongPass@2025", hash)).toBe(true);
    expect(verifyPassword("WrongPass", hash)).toBe(false);
  });

  it("signs and verifies JWT session payloads", async () => {
    const token = await signSessionToken({
      userId: "u1",
      email: "student@assessflow.edu",
      name: "Test Student",
      role: "STUDENT",
      studentProfileId: "sp1",
    });
    const decoded = await verifySessionToken(token);
    expect(decoded?.userId).toBe("u1");
    expect(decoded?.role).toBe("STUDENT");
    expect(decoded?.studentProfileId).toBe("sp1");
  });

  it("withholds quiz answer keys & explanations before closesAt and reveals them after closure", () => {
    const quiz = {
      id: "q1",
      subjectId: "s1",
      title: "DSA Quiz",
      description: null,
      durationMinutes: 20,
      maxMarks: 10,
      opensAt: new Date("2026-12-10T09:00:00Z"),
      closesAt: new Date("2026-12-20T09:00:00Z"),
      questions: [
        {
          id: "qq1",
          orderIndex: 0,
          prompt: "Time complexity of AVL search?",
          options: ["O(1)", "O(log n)"],
          correctOptionIndex: 1,
          explanation: "Height is logarithmic",
          marks: 10,
        },
      ],
    };

    const beforeClose = sanitizeQuizForStudent(quiz, null, new Date("2026-12-14T09:00:00Z"));
    expect(beforeClose.answersRevealed).toBe(false);
    expect("correctOptionIndex" in beforeClose.questions[0]).toBe(false);
    expect("explanation" in beforeClose.questions[0]).toBe(false);

    const afterClose = sanitizeQuizForStudent(quiz, null, new Date("2026-12-21T09:00:00Z"));
    expect(afterClose.answersRevealed).toBe(true);
    expect(afterClose.questions[0].correctOptionIndex).toBe(1);
    expect(afterClose.questions[0].explanation).toBe("Height is logarithmic");
  });

  it("rejects executable/oversized uploads and sanitizes valid filenames", () => {
    expect(validateUploadedFile("malware.exe", 1024).valid).toBe(false);
    expect(validateUploadedFile("report.pdf", 10 * 1024 * 1024).valid).toBe(false);
    const ok = validateUploadedFile("my report (final).pdf", 2048);
    expect(ok.valid).toBe(true);
    expect(ok.safeName).toBe("my_report__final_.pdf");
  });
});
