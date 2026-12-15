<div align="center">

<!-- 1. Custom AssessFlowAI GitHub Banner -->
<img src="./assets/banner.svg" alt="AssessFlowAI — From Performance to Potential" width="100%" />

<br />

<!-- 2. Animated Typing Tagline (Pure CSS/SVG) -->
<img src="./assets/typing-tagline.svg" alt="From Performance to Potential • AR2025 Academic Regulations • AI-Assisted PDF Lab Evaluation • Explainable Risk Analytics" width="84%" />

<br /><br />

<!-- 3. Technology Stack Badges -->
<p>
  <img src="https://img.shields.io/badge/Next.js-16.5-0F172A?style=for-the-badge&logo=nextdotjs&logoColor=white" alt="Next.js 16" />
  <img src="https://img.shields.io/badge/React-19.3-0284C7?style=for-the-badge&logo=react&logoColor=white" alt="React 19" />
  <img src="https://img.shields.io/badge/TypeScript-5.x-1D4ED8?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript" />
  <img src="https://img.shields.io/badge/Tailwind_CSS-v4-0D9488?style=for-the-badge&logo=tailwindcss&logoColor=white" alt="Tailwind CSS v4" />
  <img src="https://img.shields.io/badge/Prisma-6.19-1E3A8A?style=for-the-badge&logo=prisma&logoColor=white" alt="Prisma ORM" />
  <img src="https://img.shields.io/badge/Supabase-PostgreSQL-0F766E?style=for-the-badge&logo=supabase&logoColor=white" alt="Supabase PostgreSQL" />
  <img src="https://img.shields.io/badge/Recharts-3.11-2563EB?style=for-the-badge" alt="Recharts" />
  <img src="https://img.shields.io/badge/AR2025-Compliant-14B8A6?style=for-the-badge" alt="AR2025 Compliant" />
</p>

<p>
  <a href="#-live-platform-walkthrough">Live Demo GIF</a> •
  <a href="#-role-based-platform-capabilities">Role Workspaces</a> •
  <a href="#-system-architecture">Architecture</a> •
  <a href="#-ai-powered-pdf-lab-evaluation-workflow">AI PDF Lab Engine</a> •
  <a href="#-ar2025-40-mark-internal-assessment-workflow">40-Mark Engine</a> •
  <a href="#-database-relationship-diagram">Database ERD</a> •
  <a href="#-screenshots-gallery">Screenshots</a> •
  <a href="#-documentation--setup">Quick Start</a>
</p>

</div>

---

</div>

---

> **AssessFlowAI** is a commercial-grade academic assessment and student-support SaaS platform built for colleges under **Academic Regulations 2025 (AR2025)**. It centralizes attendance tracking, assignments, timed online quizzes, rubric-evaluated case studies, AI-assisted digital laboratory records (digital + scanned PDFs with OCR), configurable 40-mark internal calculations, explainable risk advisories, and uniquely verifiable course completion certificates.

---

## 🌐 Live Project Demo

**Explore the deployed AssessFlowAI application:**

🔗 **[Visit AssessFlowAI – Live Website](https://assessflow-ai.vercel.app/)**

---
---

## 🎬 Live Platform Walkthrough

<div align="center">
  <img src="./assets/assessflow-demo.gif" alt="AssessFlowAI End-to-End Platform Walkthrough" width="94%" />
  <p><sub>Captured directly from a running local production instance connected to live Supabase PostgreSQL: Landing Portal, Role-Aware Sign-In, Admin, HOD, Teacher, AI Lab PDF Review, Explainable Risk Analytics, Student Workspace, and Verifiable Certificates.</sub></p>
</div>

---

## 🛡️ Role-Based Platform Capabilities

AssessFlowAI enforces strict server-side authorization (`scrypt` + signed HTTP-only JWT sessions + per-record RBAC guards) across **four dedicated academic workspaces**:

<table>
  <tr>
    <td width="50%" valign="top">
      <h3>🏛️ Institution Admin (<code>/admin</code>)</h3>
      <p><strong>Institution Governance & AR2025 Regulation Engine</strong></p>
      <ul>
        <li>Manage user accounts, role assignments, and account activation status</li>
        <li>Configure Departments, AR2025 Courses, and Subjects (<code>L-T-P</code> credits & delivery modes)</li>
        <li>Allocate faculty teaching assignments per subject, section, and academic year</li>
        <li>Configure institutional assessment weights (default <strong>8+8+8+8+8 = 40 marks</strong>) and <strong>80%</strong> attendance gates</li>
        <li>Monitor institution-wide department attendance vs. internal score standing</li>
      </ul>
    </td>
    <td width="50%" valign="top">
      <h3>📊 Head of Department (<code>/hod</code>)</h3>
      <p><strong>Department Monitoring, Support Alerts & Audits</strong></p>
      <ul>
        <li>Track department-wide student headcount, faculty coverage, average attendance, and assignment completion</li>
        <li>Inspect subject-wise attendance and internal assessment performance comparisons</li>
        <li>Monitor advisory academic support indicators (High Priority vs. Moderate Watchlist)</li>
        <li>Publish targeted department or institution-wide announcements and notifications</li>
        <li>Export CSV department audit reports for academic review boards</li>
      </ul>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h3>👩‍🏫 Faculty / Teacher (<code>/teacher</code>)</h3>
      <p><strong>Course Delivery, AI-Assisted Review & Risk Triage</strong></p>
      <ul>
        <li>Subject-scoped workspace with student search, filters, and live ledger synchronization</li>
        <li>Mark period-wise attendance (Periods 1–8) including Medical Leave & On-Duty rules</li>
        <li>Author assignments, timed online quizzes (locked answer keys until closing), and rubric-scored case studies</li>
        <li>Review structured & PDF digital lab records with <strong>AI extraction + Approve / Edit / Reject controls</strong></li>
        <li>Record instructor interventions on explainable student risk indicators and issue verified certificates</li>
      </ul>
    </td>
    <td width="50%" valign="top">
      <h3>🎓 Student Portal (<code>/student</code>)</h3>
      <p><strong>Isolated Self-Service Progress & Credentials</strong></p>
      <ul>
        <li>Monitor real-time overall & subject-wise attendance against the <strong>AR2025 80%</strong> eligibility gate</li>
        <li>View synchronized <strong>40-mark internal breakdowns</strong> across all five continuous components</li>
        <li>Submit assignments, attempt timed online quizzes, and view instructor feedback</li>
        <li>Submit structured digital lab experiments or upload lab record PDFs with live extraction status</li>
        <li>Download verifiable course completion certificates with unique <code>AF-2025-...</code> verification IDs</li>
      </ul>
    </td>
  </tr>
</table>

---

## 🏗️ System Architecture

AssessFlowAI separates presentation, edge route isolation (`src/proxy.ts`), server-side API authorization (`src/lib/rbac.ts`), domain calculation services (`src/services/`), private PDF storage (`uploads/labs/`), and pooled Supabase PostgreSQL persistence (`src/lib/prisma.ts`).

```mermaid
flowchart TB
  subgraph Client["Browser Client (React 19 + Tailwind CSS v4 + Recharts 3)"]
    Landing["Public Portal & Certificate Verifier (/)"]
    Login["Role-Aware Authentication (/login)"]
    AdminUI["Admin Workspace (/admin)"]
    HodUI["HOD Workspace (/hod)"]
    TeacherUI["Teacher Workspace (/teacher)"]
    StudentUI["Student Workspace (/student)"]
  end

  subgraph Boundary["Next.js 16 Request Boundary (src/proxy.ts)"]
    Proxy["HTTP-Only JWT Cookie Verification & Role Prefix Routing"]
  end

  subgraph API["Server API Layer (27 Route Handlers + Server RBAC)"]
    AuthAPI["/api/auth/* (scrypt + JOSE HS256)"]
    RoleAPIs["/api/admin/* | /api/hod/* | /api/teacher/* | /api/student/*"]
    PdfUploadAPI["/api/student/labs/upload (PDF + OCR + Rubric AI)"]
    PdfStreamAPI["/api/labs/files/[labRecordId] (RBAC Stream)"]
    CertAPI["/api/certificates/verify (Public Verification)"]
  end

  subgraph Services["Domain Services (src/services/)"]
    MarksSvc["internal-marks.service.ts (40-Mark Engine)"]
    PdfSvc["pdf-evaluator.service.ts (unpdf + tesseract.js + Rubric)"]
    RiskSvc["risk-engine.service.ts (Explainable Rules)"]
    AnalyticsSvc["analytics.service.ts (Performance Trends)"]
    CertSvc["certificate.service.ts (Unique Code & Sync)"]
    NotifSvc["notification.service.ts (Smart Alerts)"]
  end

  subgraph Storage["Supabase PostgreSQL & Private File Storage"]
    Pooler["Supabase PgBouncer (Port 6543, connection_limit=3)"]
    Direct["Supabase Session Pooler (Port 5432, Schema Push & Seed)"]
    Disk["Private Disk Storage (/uploads/labs/)"]
  end

  Client --> Proxy --> API
  RoleAPIs --> Services
  PdfUploadAPI --> PdfSvc
  PdfUploadAPI --> Disk
  PdfStreamAPI --> Disk
  Services --> Pooler
  CertAPI --> Pooler
```

📘 Deep dive: [`docs/architecture/SYSTEM_ARCHITECTURE.md`](./docs/architecture/SYSTEM_ARCHITECTURE.md)

---

## 🤖 AI-Powered PDF Lab Evaluation Workflow

Students can upload digital or scanned PDF laboratory records (`/api/student/labs/upload`). AssessFlowAI extracts structured academic sections (`Aim`, `Algorithm`, `Source Code`, `Sample Output`, `Result`) with **page-level provenance**, scores against the instructor's configurable rubric, flags corrupted or low-confidence sections for manual review, and keeps every AI mark **strictly provisional** until instructor sign-off.

<div align="center">
  <img src="./assets/ai-pdf-workflow.svg" alt="AI-Powered PDF Lab Evaluation & Human-in-the-Loop Workflow" width="100%" />
</div>

> **Responsible AI Guarantee:** *"AI-generated marks are recommendations. Final evaluation and approval remain with the course instructor."* Every upload, AI recommendation, score edit, approval, or rejection is recorded in `LabEvaluationHistory`.

📘 Deep dive: [`docs/workflows/AI_PDF_EVALUATION.md`](./docs/workflows/AI_PDF_EVALUATION.md)

---

## 📐 AR2025 40-Mark Internal Assessment Workflow

Every graded assignment, closed quiz attempt, rubric-evaluated case study, approved digital/PDF lab record, and attendance record automatically triggers transactional recalculation in `src/services/internal-marks.service.ts`—keeping Teacher ledgers, Student dashboards, Risk indicators, and Certificates synchronized at all times.

<div align="center">
  <img src="./assets/academic-workflow.svg" alt="AR2025 40-Mark Internal Assessment Synchronization Flow" width="100%" />
</div>

📘 Deep dive: [`docs/workflows/AR2025_INTERNAL_ASSESSMENT.md`](./docs/workflows/AR2025_INTERNAL_ASSESSMENT.md)

---

## 🗄️ Database Relationship Diagram

Modeled directly from [`prisma/schema.prisma`](./prisma/schema.prisma) across **26 PostgreSQL tables** and **8 enums** on Supabase PostgreSQL:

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

📘 Full constraint & index reference: [`docs/architecture/DATABASE_SCHEMA.md`](./docs/architecture/DATABASE_SCHEMA.md)

---

## 🖼️ Screenshots Gallery

All screenshots below are unedited captures from a live local AssessFlowAI build connected to Supabase PostgreSQL:

<table>
  <tr>
    <td width="50%" align="center">
      <img src="./screenshots/01-landing-portal.png" alt="Public Landing Portal & Certificate Verifier" />
      <br /><sub><b>01. Public Portal & Certificate Verifier</b> (<code>/</code>)</sub>
    </td>
    <td width="50%" align="center">
      <img src="./screenshots/02-login-portal.png" alt="Role-Aware Sign-In Portal" />
      <br /><sub><b>02. Role-Aware Authentication</b> (<code>/login</code>)</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <img src="./screenshots/03-admin-dashboard.png" alt="Admin Dashboard Overview" />
      <br /><sub><b>03. Institution Admin Overview</b> (<code>/admin</code>)</sub>
    </td>
    <td width="50%" align="center">
      <img src="./screenshots/04-hod-dashboard.png" alt="HOD Department Overview" />
      <br /><sub><b>04. HOD Department Analytics</b> (<code>/hod</code>)</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <img src="./screenshots/05-teacher-dashboard.png" alt="Teacher Overview & Subjects" />
      <br /><sub><b>05. Teacher Workspace & Assessment Distribution</b> (<code>/teacher</code>)</sub>
    </td>
    <td width="50%" align="center">
      <img src="./screenshots/06-teacher-ai-lab-review.png" alt="Teacher AI Lab Review" />
      <br /><sub><b>06. AI Digital Lab Record Extraction & Review</b> (<code>/teacher</code>)</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <img src="./screenshots/07-teacher-risk-analytics.png" alt="Teacher Explainable AI Risk Analytics" />
      <br /><sub><b>07. Explainable Advisory Risk Analytics</b> (<code>/teacher</code>)</sub>
    </td>
    <td width="50%" align="center">
      <img src="./screenshots/08-student-dashboard.png" alt="Student Academic Overview" />
      <br /><sub><b>08. Student Academic Overview & 40-Mark Chart</b> (<code>/student</code>)</sub>
    </td>
  </tr>
  <tr>
    <td colspan="2" align="center">
      <img src="./screenshots/09-student-certificates.png" alt="Student Internal Marks Table & Verifiable Certificates" width="76%" />
      <br /><sub><b>09. Student Internal Assessment Summary & Verifiable Certificates</b> (<code>/student</code>)</sub>
    </td>
  </tr>
</table>

---

## 📈 Repository & Codebase Statistics

<div align="center">

<!-- Live GitHub Badges for Dhanusree2007/AssessFlowAI -->
<p>
  <img src="https://img.shields.io/github/stars/Dhanusree2007/AssessFlowAI?style=flat-square&color=1D4ED8" alt="GitHub Stars" />
  <img src="https://img.shields.io/github/forks/Dhanusree2007/AssessFlowAI?style=flat-square&color=0D9488" alt="GitHub Forks" />
  <img src="https://img.shields.io/github/issues/Dhanusree2007/AssessFlowAI?style=flat-square&color=0284C7" alt="Open Issues" />
  <img src="https://img.shields.io/github/last-commit/Dhanusree2007/AssessFlowAI?style=flat-square&color=0F172A" alt="Last Commit" />
  <img src="https://img.shields.io/github/repo-size/Dhanusree2007/AssessFlowAI?style=flat-square&color=14B8A6" alt="Repository Size" />
  <img src="https://img.shields.io/github/languages/top/Dhanusree2007/AssessFlowAI?style=flat-square&color=2563EB" alt="Top Language" />
</p>

</div>

| Verified Codebase Metric | Count | Scope |
| :--- | :---: | :--- |
| **Prisma Data Models** | **26** | Institutional, academic, evaluation, AI history, risk, certificates & alerts |
| **Prisma Domain Enums** | **8** | `Role`, `CourseCategory`, `SubjectDeliveryType`, `AttendanceStatus`, `SubmissionStatus`, `RiskLevel`, `AnnouncementScope`, `NotificationType` |
| **API Route Handlers** | **27** | `src/app/api/**/route.ts` with server-side RBAC & Zod validation |
| **Automated Test Suites** | **4 files (14 tests)** | Vitest unit tests covering marks calculation, quiz sanitization, PDF evaluation & risk rules |
| **Dedicated Role Portals** | **4** | Isolated workspaces for `ADMIN`, `HOD`, `TEACHER`, and `STUDENT` |

---

## 📚 Documentation & Setup

<details>
<summary><b>⚡ Quick Start: Local Setup, Prisma Push & Seed</b></summary>

1. **Install dependencies**

```bash
npm install
```

2. **Configure environment variables**

Copy [`.env.example`](./.env.example) to `.env` and fill in your Supabase PostgreSQL pooler strings and a 64-character `AUTH_SECRET`.

3. **Validate schema, generate client, push schema & seed AR2025 dataset**

```bash
npx prisma validate
npx prisma generate
npx prisma db push
npm run db:seed
```

4. **Run quality checks & start the app**

```bash
npm run lint
npm test
npm run dev
```

</details>

<details>
<summary><b>🔐 Environment Variables Reference (<code>.env.example</code>)</b></summary>

| Variable | Purpose | Scope |
| :--- | :--- | :--- |
| `DATABASE_URL` | Supabase Transaction Pooler (`:6543?pgbouncer=true`) for runtime Prisma queries | Server-only |
| `DIRECT_URL` | Supabase Session Pooler (`:5432`) for `prisma db push` & migrations | Server-only |
| `AUTH_SECRET` | Minimum 32-character secret for signing `HS256` session JWTs | Server-only |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL | Public metadata |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase anonymous key | Public metadata |
| `NEXT_PUBLIC_ENABLE_DEMO_LOGIN` | Enables seeded testing account cards on `/login` (`"true"` in dev/demo only) | Public toggle |

> Never commit `.env` to version control or expose database credentials or service-role keys in client bundles.

</details>

<details>
<summary><b>🧪 Seeded AR2025 Demo Accounts (Development Only)</b></summary>

When `NEXT_PUBLIC_ENABLE_DEMO_LOGIN="true"` is enabled and `npm run db:seed` has populated the database, the `/login` page includes quick-fill accounts across all four roles:

| Role | Email | Password |
| :--- | :--- | :--- |
| **Admin** | `admin@assessflow.edu` | `Admin@1234` |
| **HOD (CSE)** | `hod.cse@assessflow.edu` | `Hod@12345` |
| **Teacher** | `faculty.ananya@assessflow.edu` | `Teacher@123` |
| **Student (High Performer)** | `aarav.25cs001@assessflow.edu` | `Student@123` |
| **Student (Support Demo)** | `rohan.25cs003@assessflow.edu` | `Student@123` |

</details>

<details>
<summary><b>🛡️ Security & Academic Integrity Controls</b></summary>

- **Password Hashing:** `crypto.scryptSync` with random per-user salts and `crypto.timingSafeEqual` comparison (`src/lib/auth.ts`).
- **Session Cookies:** Signed `HS256` JWTs stored in `HttpOnly`, `SameSite=Lax` cookies (`assessflow_session`).
- **Route & Record Authorization:** Edge role-prefix routing in `src/proxy.ts` paired with PostgreSQL active-user verification and resource ownership checks (`assertTeacherAssignedToSubject`, `assertHodDepartment`, `assertStudentEnrolled`) in `src/lib/rbac.ts`.
- **Quiz Answer-Key Protection:** `src/lib/quiz-sanitizer.ts` strips `correctOptionIndex` and `explanation` from student payloads until `now > quiz.closesAt`.
- **Private PDF Streaming:** Uploaded PDF lab records reside outside `public/` under `uploads/labs/<studentId>/` and stream strictly via RBAC checks with `X-Content-Type-Options: nosniff`.

</details>

<details>
<summary><b>🗂️ Project Documentation & Contribution Index</b></summary>

- [`docs/architecture/SYSTEM_ARCHITECTURE.md`](./docs/architecture/SYSTEM_ARCHITECTURE.md) — Layered architecture, security boundaries & pooler setup
- [`docs/architecture/DATABASE_SCHEMA.md`](./docs/architecture/DATABASE_SCHEMA.md) — 26-model ERD, constraints & unique indexes
- [`docs/workflows/AI_PDF_EVALUATION.md`](./docs/workflows/AI_PDF_EVALUATION.md) — PDF/OCR extraction, rubric scoring, error handling & audit trail
- [`docs/workflows/AR2025_INTERNAL_ASSESSMENT.md`](./docs/workflows/AR2025_INTERNAL_ASSESSMENT.md) — 40-mark aggregation & certificate validation rules
- [`CONTRIBUTING.md`](./CONTRIBUTING.md) — Branching workflow, verification gates & PR checklist

</details>

---

<div align="center">

### Built with Precision for Academic Excellence

**AssessFlowAI** — *From Performance to Potential*

Developed by [**Dhanusree2007**](https://github.com/Dhanusree2007) • Engineered with **IBM Bob**

<sub>Next.js 16 • React 19 • TypeScript • Tailwind CSS v4 • Prisma ORM • Supabase PostgreSQL • Recharts</sub>

</div>
