# Anna University AR2025-UG(Affl.) & Internal Assessment Workflow

AssessFlowAI models continuous evaluation and attendance governance according to **Anna University Academic Regulations 2025 (`AR2025-UG(Affl.)`)** while keeping component weights configurable by the Institution Admin.

## 1. Configurable 40-Mark Internal Assessment (`src/services/internal-marks.service.ts`)

Default institution distribution (configurable in `/admin` → **Academic Settings**, validated to sum to `40`):

| Component | Default Weight | Source Records |
| :--- | :---: | :--- |
| Assignments | **8** | Graded `AssignmentSubmission` + past-due unsubmitted items |
| Online Quizzes | **8** | Submitted `QuizAttempt` + closed unattempted quizzes |
| Case Studies | **8** | Rubric-scored `CaseStudySubmission` |
| Digital / AI Lab Records | **8** | Instructor-approved `LabRecord` entries |
| Attendance | **8** | `Attendance` sessions (Proportional or AR2025 Clause 11.3 bands) |
| **Total** | **40** | Persisted in `InternalAssessment` |

## 2. AR2025 Attendance Criterion (Clause 11)

- **Minimum Overall Eligibility (Clause 11.2):** `>= 80%` attendance required for End-Semester Examination eligibility.
- **Medical Condonation Support (Clause 11.4):** `MEDICAL_LEAVE` periods (`MEP`) adjust effective total sessions (`attended / (total - MEP)`), supporting condonation down to `70%`.
- **Attendance Marks Bands (Clause 11.3, optional `AR2025_BANDS` mode):**
  - `80–85%` → `1/5` scale
  - `86–90%` → `2/5` scale
  - `91–95%` → `3/5` scale
  - `> 95%` → `5/5` scale
  - `< 80%` → `0` marks (`Shortage of Attendance` risk)

## 3. AR2025 Grading Scale (Tables 13 & 14)

`S` (`91–100`, 10 pts) • `A+` (`81–90`, 9 pts) • `A` (`71–80`, 8 pts) • `B+` (`66–70`, 7 pts) • `B` (`61–65`, 6.5 pts) • `C+` (`56–60`, 6 pts) • `C` (`50–55`, 5 pts) • `U` (`< 50`, 0 pts) • `SA` (`< 80%` attendance, 0 pts).

## 4. Explainable Advisory Risk Engine (`src/services/risk-engine.service.ts`)

Classifies students as `LOW`, `MEDIUM`, or `HIGH` support priority using transparent triggers (attendance `< 80%` or `< 75%`, continuous assessment `< 55%`, overdue unsubmitted assignments, and score drops `>= 12%`) and records recommended support actions alongside the instructor's final decision.
