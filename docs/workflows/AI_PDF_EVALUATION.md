# AI-Powered PDF Lab Evaluation Pipeline

The AI PDF Evaluation module (`src/services/pdf-evaluator.service.ts`) lets students upload completed PDF lab records while keeping **all AI-generated marks strictly provisional** until reviewed and finalized by the course instructor.

## End-to-End Pipeline

1. **PDF Upload & Security Validation (`POST /api/student/labs/upload`):**
   - Verifies `STUDENT` session and subject enrollment (`assertStudentEnrolled`).
   - Enforces `.pdf` MIME/extension, file size (`1 B – 10 MB`), and `%PDF-` magic header bytes.
   - Blocks overwriting already-finalized (`GRADED`) experiments (`409 Conflict`).
   - Stores files outside `public/` under `uploads/labs/<studentId>/` and serves them only via `GET /api/labs/files/[labRecordId]` after RBAC verification.
2. **Text Extraction & OCR Fallback:**
   - Extracts text page-by-page via `unpdf`, preserving 1-indexed `pageRefs` (`Page 1`, `Page 2`, etc.).
   - Detects embedded raster images inside low-text pages using `pdf-lib` and runs `tesseract.js` OCR fallback.
   - **Error Handling:**
     - Corrupted PDFs or invalid headers → `422` (`CORRUPTED`).
     - Encrypted/password-protected PDFs → `422` (`PASSWORD_PROTECTED`).
     - Blank/unreadable scanned pages → stored with `extractionStatus = "MANUAL_REQUIRED"` and `aiScore = 0` instead of inventing marks.
3. **Structured Extraction & Configurable Rubric Scoring:**
   - Extracts Experiment #, Date, Topic, Aim, Algorithm, Source Code, Sample Output, Result, and Explanation with page references.
   - Evaluates against the subject's configurable 10-mark `Subject.labRubricConfig` (default: Aim `2`, Algorithm `2`, Source Code `3`, Output & Result `2`, Explanation `1`).
   - Checks technical substance (action verbs, stepwise control flow, balanced delimiters `{} () []`, concrete input/output traces) rather than rewarding placeholder text.
4. **Teacher Review & Audit History (`PATCH /api/teacher/labs`):**
   - Displays embedded PDF preview, page-referenced extracted content, criterion rationales, missing sections, and technical flags.
   - Supports three instructor actions:
     - **Approve AI Marks (`APPROVE_AI`)** — duplicate-guarded (`409` if already approved).
     - **Edit Marks (`EDIT_AI`)** — per-criterion or total mark adjustments + feedback.
     - **Reject AI & Evaluate Manually (`REJECT_MANUAL`)** — overrides AI output completely.
   - Logs every action in `LabEvaluationHistory` and recalculates `InternalAssessment` (`/40`), `AcademicRiskIndicator`, `PerformanceAnalytic`, and student notifications.

> **Responsible AI Policy:** *"AI-generated marks are recommendations. Final evaluation and approval remain with the course instructor."*
