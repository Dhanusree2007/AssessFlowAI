# AssessFlowAI

**Tagline:** *From Performance to Potential*

AssessFlowAI is an AI-enabled academic assessment and student-support SaaS platform for colleges, aligned with **Anna University Academic Regulations 2025 (`AR2025-UG(Affl.)`)** and configurable institutional weightages.

## Key Capabilities

- **Four Role-Based Portals:** Admin, HOD, Teacher, and Student with HTTP-only JWT session authentication and server-side RBAC.
- **Attendance Management (`AR2025 Clause 11`):** Period-wise attendance tracking, 80% End-Semester eligibility gate, 70% medical condonation (`MEP`) recalculation, and configurable proportional or AR2025 attendance-band scoring.
- **Assignments & Digital Laboratory Records:** Validated student submissions, instructor grading & feedback, and structured digital lab records (Experiment #, Date, Topic, Aim, Algorithm, Code, Output, Result).
- **Timed Online Quizzes:** Live countdown timer, automated server-side scoring, and strict server-side answer-key redaction until quiz closure.
- **Rubric Case-Study Evaluation:** Multi-criterion rubric scoring and feedback.
- **Configurable Internal Assessment (/40):** Default `8 + 8 + 8 + 8 + 8 = 40` distribution across Assignments, Quizzes, Case Studies, Lab Records, and Attendance, editable by the Admin.
- **AI-Supported Trend Summaries & Advisory Risk Indicators:** Explainable performance summaries and advisory support flags (final decisions remain with faculty).
- **Course Completion Certificates & Smart Notifications:** Unique verification IDs (`AF-2025-...`) with public lookup on `/` and event-driven alerts.

## Tech Stack

- **Framework:** Next.js 16 (App Router), React 19, TypeScript
- **Styling & Icons:** Tailwind CSS v4, shadcn/ui primitives, Lucide React
- **Charts:** Recharts
- **Database & ORM:** Supabase PostgreSQL + Prisma ORM (`v6`)
- **Validation & Testing:** Zod, Vitest

## Getting Started (Fresh Supabase PostgreSQL)

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Configure environment variables:**
   Copy `.env.example` to `.env` and fill in your fresh Supabase PostgreSQL URLs (`DATABASE_URL` and `DIRECT_URL`) plus a strong 64-character `AUTH_SECRET`:
   ```bash
   cp .env.example .env
   ```

3. **Push the Prisma schema and seed demo data:**
   ```bash
   npx prisma generate
   npx prisma db push
   npm run db:seed
   ```

4. **Run the development server:**
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000).

5. **Run automated tests & checks:**
   ```bash
   npm test
   npx tsc --noEmit
   npm run lint
   ```

## Seeded Demo Accounts (When `NEXT_PUBLIC_ENABLE_DEMO_LOGIN="true"`)

| Role | Email | Password |
| :--- | :--- | :--- |
| Admin | `admin@assessflow.edu` | `Admin@1234` |
| HOD (CSE) | `hod.cse@assessflow.edu` | `Hod@12345` |
| Teacher (CSE) | `faculty.ananya@assessflow.edu` | `Teacher@123` |
| Student (High Performer) | `aarav.25cs001@assessflow.edu` | `Student@123` |
| Student (Support Demo) | `rohan.25cs003@assessflow.edu` | `Student@123` |

> Set `NEXT_PUBLIC_ENABLE_DEMO_LOGIN="false"` in production and rotate all credentials.
