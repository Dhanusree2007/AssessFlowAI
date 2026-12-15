# Database Schema — AssessFlowAI (`prisma/schema.prisma`)

AssessFlowAI uses **26 PostgreSQL models** and **8 enums** managed through Prisma ORM (`v6.19.3`) with `DATABASE_URL` (Transaction Pooler port `6543`) for application queries and `DIRECT_URL` (Session Pooler port `5432`) for schema pushes and seeding.

## Entity Relationship Diagram (Core Academic & Assessment Models)

```mermaid
erDiagram
  User ||--o| StudentProfile : "has"
  User ||--o| TeacherProfile : "has"
  User ||--o{ Department : "heads (HOD)"
  User ||--o{ Announcement : "authors"
  User ||--o{ Notification : "receives"

  Department ||--o{ Course : "offers"
  Department ||--o{ Subject : "owns"
  Department ||--o{ StudentProfile : "enrolls"
  Department ||--o{ TeacherProfile : "employs"

  Course ||--o{ Subject : "contains"
  Course ||--o{ Certificate : "awards"

  Subject ||--o{ Enrollment : "registers"
  Subject ||--o{ TeacherAssignment : "allocates"
  Subject ||--o{ Attendance : "tracks"
  Subject ||--o{ Assignment : "publishes"
  Subject ||--o{ Quiz : "schedules"
  Subject ||--o{ CaseStudy : "assigns"
  Subject ||--o{ LabRecord : "collects"
  Subject ||--o{ InternalAssessment : "aggregates"
  Subject ||--o{ PerformanceAnalytic : "analyzes"
  Subject ||--o{ AcademicRiskIndicator : "monitors"
  Subject ||--o{ Certificate : "certifies"

  StudentProfile ||--o{ Enrollment : "enrolled_in"
  StudentProfile ||--o{ Attendance : "attends"
  StudentProfile ||--o{ AssignmentSubmission : "submits"
  StudentProfile ||--o{ QuizAttempt : "attempts"
  StudentProfile ||--o{ CaseStudySubmission : "submits"
  StudentProfile ||--o{ LabRecord : "submits"
  StudentProfile ||--o{ InternalAssessment : "earns"
  StudentProfile ||--o{ PerformanceAnalytic : "receives"
  StudentProfile ||--o{ AcademicRiskIndicator : "evaluated_for"
  StudentProfile ||--o{ Certificate : "holds"

  TeacherProfile ||--o{ TeacherAssignment : "teaches"

  Assignment ||--o{ AssignmentSubmission : "receives"
  Quiz ||--o{ QuizQuestion : "contains"
  Quiz ||--o{ QuizAttempt : "records"
  CaseStudy ||--o{ Rubric : "defines"
  CaseStudy ||--o{ CaseStudySubmission : "receives"
  LabRecord ||--o{ LabEvaluationHistory : "logs"
```

## Schema Integrity & Constraints

| Model | Key Constraints & Indexes | Purpose |
| :--- | :--- | :--- |
| `User` | `@unique email`, `@@index([role, isActive])` | Role authentication (`ADMIN`, `HOD`, `TEACHER`, `STUDENT`) |
| `StudentProfile` | `@unique registerNumber`, `@@index([departmentId, semester, section])` | Academic registration & batch metadata |
| `TeacherAssignment` | `@@unique([teacherId, subjectId, section, academicYear])` | Scopes teacher access strictly to allocated subjects |
| `Attendance` | `@@unique([studentId, subjectId, date, period])` | Period-wise attendance (Periods 1–8) & `MEDICAL_LEAVE` / `ON_DUTY` |
| `LabRecord` | `@@unique([subjectId, studentId, experimentNo])` | Structured & PDF lab records with provisional AI scores |
| `LabEvaluationHistory` | `@@index([labRecordId, createdAt])` | Immutable audit trail of uploads, AI runs & instructor decisions |
| `InternalAssessment` | `@@unique([studentId, subjectId])` | Synchronized 40-mark total + AR2025 80% eligibility flag |
| `Certificate` | `@unique verificationCode`, `@@unique([studentId, subjectId])` | Prevents duplicate certificates and syncs marks/grade |
| `AcademicSetting` | Singleton `id = "default"` | Institution-wide regulation weights, AR2025 thresholds & modes |
