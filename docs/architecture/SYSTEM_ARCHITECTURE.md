# System Architecture — AssessFlowAI

AssessFlowAI is built on **Next.js 16 (App Router)**, **React 19**, **TypeScript**, **Tailwind CSS v4**, **Prisma ORM (`v6.19.3`)**, and **Supabase PostgreSQL**.

## High-Level Architecture

```mermaid
flowchart TB
  subgraph Client["Browser Client (React 19 + Tailwind v4 + Recharts)"]
    Landing["Public Portal & Certificate Verify (/)"]
    Login["Role-Aware Auth (/login)"]
    AdminUI["Admin Dashboard (/admin)"]
    HodUI["HOD Dashboard (/hod)"]
    TeacherUI["Teacher Dashboard (/teacher)"]
    StudentUI["Student Dashboard (/student)"]
  end

  subgraph Edge["Next.js 16 Request Boundary (src/proxy.ts)"]
    Proxy["JWT Cookie Check & Role Route Redirection"]
  end

  subgraph API["Server API Layer (27 Route Handlers + RBAC Guards)"]
    AuthAPI["/api/auth/* (scrypt + JOSE HS256)"]
    RoleAPIs["/api/admin/* | /api/hod/* | /api/teacher/* | /api/student/*"]
    PdfUploadAPI["/api/student/labs/upload (PDF + OCR + AI)"]
    PdfStreamAPI["/api/labs/files/[id] (RBAC Stream)"]
    CertAPI["/api/certificates/verify"]
  end

  subgraph Services["Domain Services (src/services/)"]
    MarksSvc["internal-marks.service.ts (40-Mark Engine)"]
    PdfSvc["pdf-evaluator.service.ts (unpdf + tesseract.js + Rubric)"]
    RiskSvc["risk-engine.service.ts (Explainable Rules)"]
    AnalyticsSvc["analytics.service.ts (Trend Generator)"]
    CertSvc["certificate.service.ts (Unique ID + Sync)"]
    NotifSvc["notification.service.ts (Smart Alerts)"]
  end

  subgraph Storage["Persistence & Private File Storage"]
    Pooler["Supabase PgBouncer (Port 6543, connection_limit=3)"]
    Direct["Supabase Session Pooler (Port 5432, Prisma Push)"]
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

## Security & Access Control Boundaries

1. **Authentication (`src/lib/auth.ts`):**
   - Passwords are salted and hashed with Node `crypto.scryptSync` (`scrypt$<salt>$<hash>`) and verified in constant time via `crypto.timingSafeEqual`.
   - Sessions use HTTP-only, `SameSite=Lax` signed JWTs (`jose` `HS256`, 12-hour TTL).
2. **Route Protection (`src/proxy.ts`) + Server Verification (`src/lib/rbac.ts`):**
   - `proxy.ts` redirects unauthenticated requests from `/admin`, `/hod`, `/teacher`, `/student` to `/login` and enforces role-prefix isolation.
   - Every API route calls `requireApiAuth([roles])`, verifying `user.isActive` against PostgreSQL.
   - `assertTeacherAssignedToSubject`, `assertHodDepartment`, and `assertStudentEnrolled` enforce strict record-level scoping.
3. **Quiz Answer-Key Protection (`src/lib/quiz-sanitizer.ts`):**
   - `QuizQuestion.correctOptionIndex` and `explanation` are stripped server-side from student API payloads until `now > quiz.closesAt`.
4. **Private Lab PDF Storage (`src/app/api/labs/files/[labRecordId]/route.ts`):**
   - Uploaded PDFs are stored outside `public/` under `uploads/labs/<studentId>/` and streamed only after RBAC ownership/assignment checks with `X-Content-Type-Options: nosniff`.
5. **Database Pooler Resilience (`src/lib/prisma.ts`):**
   - Runtime queries use Supabase Transaction Pooler (`6543`) with `pgbouncer=true`, `connection_limit=3`, `pool_timeout=30`, and automatic transient retry on `P1001`, `P1017`, and `P2024`.
