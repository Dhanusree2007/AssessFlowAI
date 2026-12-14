import { z } from "zod";

export const loginSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address"),
  password: z.string().min(6, "Password must be at least 6 characters"),
});

export const createUserSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email().toLowerCase(),
  password: z.string().min(8, "Password must be at least 8 characters"),
  role: z.enum(["ADMIN", "HOD", "TEACHER", "STUDENT"]),
  departmentId: z.string().optional().nullable(),
  registerNumber: z.string().trim().optional(),
  semester: z.coerce.number().int().min(1).max(8).optional(),
  section: z.string().trim().max(5).optional(),
  employeeId: z.string().trim().optional(),
  designation: z.string().trim().optional(),
});

export const updateUserSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  role: z.enum(["ADMIN", "HOD", "TEACHER", "STUDENT"]).optional(),
  isActive: z.boolean().optional(),
  departmentId: z.string().optional().nullable(),
  semester: z.coerce.number().int().min(1).max(8).optional(),
  section: z.string().trim().max(5).optional(),
  designation: z.string().trim().optional(),
});

export const departmentSchema = z.object({
  code: z.string().trim().min(2).max(10).toUpperCase(),
  name: z.string().trim().min(3).max(120),
  description: z.string().trim().max(500).optional().nullable(),
  hodId: z.string().optional().nullable(),
});

export const subjectSchema = z.object({
  code: z.string().trim().min(3).max(20).toUpperCase(),
  name: z.string().trim().min(3).max(140),
  semester: z.coerce.number().int().min(1).max(8),
  credits: z.coerce.number().min(0.5).max(12),
  ltp: z.string().trim().min(3).max(15).default("3-0-0"),
  category: z.enum(["BS", "HUM", "ES_G", "ES_PC", "ES_PE", "ES_ET", "OE", "SL", "SD", "VA", "OC"]).default("ES_PC"),
  deliveryType: z.enum(["THEORY", "LAB_INTEGRATED", "LABORATORY", "PROJECT", "CONTINUOUS_ONLY"]).default("THEORY"),
  departmentId: z.string().min(1),
  internalMaxMarks: z.coerce.number().int().min(10).max(100).default(40),
  weightConfig: z
    .object({
      assignment: z.coerce.number().min(0).max(100),
      quiz: z.coerce.number().min(0).max(100),
      caseStudy: z.coerce.number().min(0).max(100),
      lab: z.coerce.number().min(0).max(100),
      attendance: z.coerce.number().min(0).max(100),
    })
    .optional(),
});

export const attendanceBatchSchema = z.object({
  subjectId: z.string().min(1),
  date: z.string().min(1),
  period: z.coerce.number().int().min(1).max(8).default(1),
  records: z
    .array(
      z.object({
        studentId: z.string().min(1),
        status: z.enum(["PRESENT", "ABSENT", "LATE", "ON_DUTY", "MEDICAL_LEAVE"]),
        remarks: z.string().max(200).optional(),
      })
    )
    .min(1),
});

export const assignmentCreateSchema = z.object({
  subjectId: z.string().min(1),
  title: z.string().trim().min(3).max(160),
  description: z.string().trim().min(5).max(3000),
  maxMarks: z.coerce.number().min(1).max(100).default(100),
  dueDate: z.string().min(1),
});

export const assignmentGradeSchema = z.object({
  submissionId: z.string().min(1),
  marks: z.coerce.number().min(0).max(100),
  feedback: z.string().trim().max(1500).optional(),
});

export const quizCreateSchema = z.object({
  subjectId: z.string().min(1),
  title: z.string().trim().min(3).max(160),
  description: z.string().trim().max(1000).optional(),
  durationMinutes: z.coerce.number().int().min(5).max(180).default(20),
  opensAt: z.string().min(1),
  closesAt: z.string().min(1),
  questions: z
    .array(
      z.object({
        prompt: z.string().trim().min(3).max(1000),
        options: z.array(z.string().trim().min(1)).min(2).max(6),
        correctOptionIndex: z.coerce.number().int().min(0).max(5),
        marks: z.coerce.number().min(0.5).max(20).default(1),
        explanation: z.string().trim().max(500).optional(),
      })
    )
    .min(1),
});

export const quizAttemptSchema = z.object({
  answers: z.record(z.string(), z.coerce.number().int().min(0).max(5)),
});

export const caseStudyCreateSchema = z.object({
  subjectId: z.string().min(1),
  title: z.string().trim().min(3).max(160),
  scenario: z.string().trim().min(10).max(5000),
  dueDate: z.string().min(1),
  rubrics: z
    .array(
      z.object({
        criterion: z.string().trim().min(2).max(120),
        description: z.string().trim().min(3).max(500),
        maxPoints: z.coerce.number().min(1).max(50),
      })
    )
    .min(1),
});

export const labRecordSubmitSchema = z.object({
  subjectId: z.string().min(1),
  experimentNo: z.coerce.number().int().min(1).max(50),
  experimentDate: z.string().min(1),
  topic: z.string().trim().min(2).max(200),
  aim: z.string().trim().min(5).max(1500),
  algorithm: z.string().trim().min(5).max(5000),
  code: z.string().trim().min(5).max(12000),
  output: z.string().trim().min(1).max(4000),
  result: z.string().trim().min(3).max(1500),
});

export const labReviewSchema = z.object({
  labRecordId: z.string().min(1),
  marks: z.coerce.number().min(0).max(10),
  feedback: z.string().trim().max(1500).optional(),
});

export const announcementSchema = z.object({
  title: z.string().trim().min(3).max(160),
  content: z.string().trim().min(5).max(4000),
  scope: z.enum(["INSTITUTION", "DEPARTMENT", "SUBJECT"]).default("DEPARTMENT"),
  departmentId: z.string().optional().nullable(),
  subjectId: z.string().optional().nullable(),
  isPinned: z.boolean().optional(),
});

export const ALLOWED_UPLOAD_EXTENSIONS = new Set([".pdf", ".doc", ".docx", ".txt", ".png", ".jpg", ".jpeg"]);
export const MAX_UPLOAD_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

export function validateUploadedFile(fileName: string, fileSize: number): { valid: boolean; error?: string; safeName?: string } {
  const lower = fileName.toLowerCase();
  const dotIdx = lower.lastIndexOf(".");
  const ext = dotIdx >= 0 ? lower.slice(dotIdx) : "";
  if (!ALLOWED_UPLOAD_EXTENSIONS.has(ext)) {
    return { valid: false, error: `Unsupported file type (${ext || "unknown"}). Allowed: PDF, DOC, DOCX, TXT, PNG, JPG.` };
  }
  if (fileSize <= 0 || fileSize > MAX_UPLOAD_SIZE_BYTES) {
    return { valid: false, error: "File size must be between 1 byte and 5 MB." };
  }
  const safeName = fileName.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 120);
  return { valid: true, safeName };
}
