# Contributing to AssessFlowAI

Thank you for contributing to **AssessFlowAI** (*From Performance to Potential*). Please follow these engineering and security standards when submitting changes.

## Local Development Setup

1. **Clone & Install:**
   ```bash
   git clone https://github.com/Dhanusree2007/AssessFlowAI.git
   cd AssessFlowAI
   npm install
   ```
2. **Environment Configuration:**
   Copy `.env.example` to `.env` and configure your own PostgreSQL / Supabase connection strings (`DATABASE_URL` port `6543`, `DIRECT_URL` port `5432`) and a random `AUTH_SECRET`.
   > **Security Rule:** Never commit `.env`, database passwords, JWT secrets, or API keys.
3. **Database Sync & Seed:**
   ```bash
   npx prisma generate
   npx prisma db push
   npm run db:seed
   ```
4. **Run Locally:**
   ```bash
   npm run dev
   ```

## Quality Checks Required Before Pull Requests

Run the full verification suite before opening a PR:

```bash
npm test          # Vitest unit & security tests
npx tsc --noEmit  # Strict TypeScript check
npm run lint      # ESLint (Next.js + React 19 rules)
npm run build     # Production Next.js build check
```

## Architectural Guidelines

- **Server-Side Authorization:** Every API route handler must enforce `requireApiAuth(...)` and resource-scoping guards (`assertTeacherAssignedToSubject`, `assertHodDepartment`, `assertStudentEnrolled`).
- **Quiz & Privacy Isolation:** Never serialize `QuizQuestion.correctOptionIndex` or `explanation` to students before `quiz.closesAt`, and never expose one student's academic records to another.
- **Responsible AI:** AI-generated lab evaluations and risk indicators must remain advisory until approved or decided by an authenticated course instructor.
- **Data Consistency:** Any mutation affecting grades, submissions, or attendance should synchronize `InternalAssessment`, `AcademicRiskIndicator`, `PerformanceAnalytic`, and existing `Certificate` records.
