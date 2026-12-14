"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Award,
  BookOpen,
  CalendarCheck,
  CheckCircle2,
  ClipboardList,
  Download,
  FileCode2,
  FileText,
  FolderKanban,
  HelpCircle,
  History,
  LayoutDashboard,
  Plus,
  Search,
  Settings2,
  ShieldAlert,
  Sparkles,
} from "lucide-react";
import { AppShell, type NavItem } from "@/components/layout/AppShell";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input, Select, Textarea } from "@/components/ui/input";
import { ActionFeedbackBanner, useActionFeedback } from "@/components/ui/toast-banner";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import {
  AttendanceBarChart,
  InternalMarksStackedChart,
  RiskDistributionChart,
  StudentComparisonChart,
} from "@/components/charts/AcademicCharts";
import { formatDate, formatDateTime } from "@/lib/utils";
import type { SessionUser } from "@/types/academic";

interface CriterionScore {
  criterionId: string;
  criterion: string;
  maxPoints: number;
  aiScore: number;
  finalScore?: number;
  rationale: string;
  pageRefs?: number[];
}

interface LabHistoryEntry {
  id: string;
  actorName: string;
  actorRole: string;
  action: string;
  provisionalMarks: number | null;
  finalMarks: number | null;
  notes: string | null;
  createdAt: string;
}

interface LabRecordItem {
  id: string;
  experimentNo: number;
  experimentDate: string;
  topic: string;
  aim: string;
  algorithm: string;
  code: string;
  output: string;
  result: string;
  explanation: string | null;
  fileName: string | null;
  fileUrl: string | null;
  fileSize: number | null;
  submissionType: string;
  extractionStatus: string;
  extractedData: {
    pageCount?: number;
    warnings?: string[];
    experimentNo?: { value: string; pageRefs: number[] };
    experimentDate?: { value: string; pageRefs: number[] };
    topic?: { value: string; pageRefs: number[] };
    aim?: { value: string; pageRefs: number[] };
    algorithm?: { value: string; pageRefs: number[] };
    code?: { value: string; pageRefs: number[] };
    output?: { value: string; pageRefs: number[] };
    result?: { value: string; pageRefs: number[] };
    explanation?: { value: string; pageRefs: number[] };
  } | null;
  aiEvaluationStatus: string;
  aiCriterionScores: CriterionScore[] | null;
  aiTotalMarks: number | null;
  aiConfidence: string | null;
  aiMissingSections: string[] | null;
  aiTechnicalIssues: string[] | null;
  aiSuggestedFeedback: string | null;
  teacherDecision: string | null;
  marks: number | null;
  maxMarks: number;
  feedback: string | null;
  status: string;
  submittedAt: string;
  reviewedAt: string | null;
  student: { id: string; registerNumber: string; user: { name: string } };
  evaluationHistory: LabHistoryEntry[];
}

interface TeacherOverviewData {
  stats: {
    assignedSubjectsCount: number;
    totalStudentsCount: number;
    pendingGradingCount: number;
    atRiskCount: number;
  };
  certificates: Array<{
    id: string;
    studentId: string;
    subjectId: string | null;
    verificationCode: string;
    gradeAchieved: string;
    internalMarks: number;
    maxMarks: number;
    attendancePct: number;
    scoreSummary: string;
    issuedAt: string;
  }>;
  subjects: Array<{
    id: string;
    code: string;
    name: string;
    semester: number;
    credits: number;
    ltp: string;
    deliveryType: string;
    internalMaxMarks: number;
    labRubricConfig: Array<{
      id: string;
      criterion: string;
      description: string;
      maxPoints: number;
    }> | null;
    department: { code: string; name: string };
    enrollments: Array<{
      studentId: string;
      student: {
        id: string;
        registerNumber: string;
        user: { id: string; name: string; email: string };
      };
    }>;
    assignments: Array<{
      id: string;
      title: string;
      description: string;
      maxMarks: number;
      dueDate: string;
      submissions: Array<{
        id: string;
        studentId: string;
        submissionText: string | null;
        fileName: string | null;
        marks: number | null;
        feedback: string | null;
        status: string;
        student: { id: string; registerNumber: string; user: { name: string } };
      }>;
    }>;
    quizzes: Array<{
      id: string;
      title: string;
      durationMinutes: number;
      maxMarks: number;
      opensAt: string;
      closesAt: string;
      questions: Array<{ id: string; prompt: string; marks: number }>;
      attempts: Array<{
        id: string;
        score: number;
        maxScore: number;
        student: { registerNumber: string; user: { name: string } };
      }>;
    }>;
    caseStudies: Array<{
      id: string;
      title: string;
      scenario: string;
      maxMarks: number;
      dueDate: string;
      rubrics: Array<{ id: string; criterion: string; description: string; maxPoints: number }>;
      submissions: Array<{
        id: string;
        analysisText: string;
        totalScore: number | null;
        feedback: string | null;
        status: string;
        student: { registerNumber: string; user: { name: string } };
      }>;
    }>;
    labRecords: LabRecordItem[];
    internalAssessments: Array<{
      id: string;
      studentId: string;
      assignmentMarks: number;
      quizMarks: number;
      caseStudyMarks: number;
      labMarks: number;
      attendanceMarks: number;
      totalMarks: number;
      attendancePct: number;
      isExamEligible: boolean;
      student: { id: string; registerNumber: string; user: { name: string } };
    }>;
    riskIndicators: Array<{
      id: string;
      studentId: string;
      riskLevel: "LOW" | "MEDIUM" | "HIGH";
      reasons: string[];
      recommendedActions?: string[];
      advisoryNote: string;
      teacherDecision: string | null;
      student: { id: string; registerNumber: string; user: { name: string } };
    }>;
    performanceMetrics: Array<{
      id: string;
      studentId: string;
      summaryText: string;
      trendDirection: string;
      predictedBand: string | null;
    }>;
  }>;
}

const DEFAULT_RUBRIC = [
  { id: "aim", criterion: "Aim and Objective", description: "Clear objective aligned with topic", maxPoints: 2 },
  { id: "algorithm", criterion: "Algorithm Correctness", description: "Stepwise logical flow", maxPoints: 2 },
  { id: "code", criterion: "Source Code Correctness & Completeness", description: "Valid & complete code", maxPoints: 3 },
  { id: "output", criterion: "Output and Expected Result", description: "Sample I/O & result verification", maxPoints: 2 },
  { id: "explanation", criterion: "Explanation and Presentation", description: "Clarity & depth", maxPoints: 1 },
];

export function TeacherDashboard({ session }: { session: SessionUser }) {
  const [activeTab, setActiveTab] = useState("overview");
  const [data, setData] = useState<TeacherOverviewData | null>(null);
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const { feedback, showFeedback, clearFeedback } = useActionFeedback(activeTab);

  // Filters & search
  const [studentSearch, setStudentSearch] = useState("");
  const [assignmentStatusFilter, setAssignmentStatusFilter] = useState<"ALL" | "PENDING" | "GRADED">("ALL");
  const [labStatusFilter, setLabStatusFilter] = useState<"ALL" | "PENDING" | "GRADED">("ALL");
  const [riskFilter, setRiskFilter] = useState<"ALL" | "HIGH" | "MEDIUM" | "LOW">("ALL");

  // Confirmation dialog state
  const [confirmState, setConfirmState] = useState<{
    title: string;
    description: string;
    confirmLabel: string;
    variant?: "default" | "destructive" | "teal";
    action: () => Promise<void>;
  } | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);

  // Attendance form state
  const [attDate, setAttDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [attPeriod, setAttPeriod] = useState("1");
  const [attMap, setAttMap] = useState<Record<string, string>>({});

  // Create Assignment
  const [asgnForm, setAsgnForm] = useState({
    title: "",
    description: "",
    maxMarks: "20",
    dueDate: "2026-12-28T17:00",
  });
  const [gradeInputs, setGradeInputs] = useState<Record<string, { marks: string; feedback: string }>>({});

  // Create Quiz
  const [quizForm, setQuizForm] = useState({
    title: "",
    durationMinutes: "20",
    closesAt: "2026-12-26T17:00",
    qPrompt: "",
    opt0: "",
    opt1: "",
    opt2: "",
    opt3: "",
    correctIdx: "0",
    marks: "5",
  });

  // Case study form & rubric grades
  const [csForm, setCsForm] = useState({
    title: "",
    scenario: "",
    dueDate: "2026-12-30T17:00",
    c1: "Problem Formulation",
    c1Pts: "10",
    c2: "Solution Architecture & Analysis",
    c2Pts: "10",
  });
  const [csRubricInputs, setCsRubricInputs] = useState<Record<string, Record<string, string>>>({});
  const [csFeedbackInputs, setCsFeedbackInputs] = useState<Record<string, string>>({});

  // Digital Lab Review & AI Report state
  const [selectedLabId, setSelectedLabId] = useState<string | null>(null);
  const [labEditCriteria, setLabEditCriteria] = useState<Record<string, Record<string, string>>>({});
  const [labManualMarks, setLabManualMarks] = useState<Record<string, string>>({});
  const [labFeedbackInputs, setLabFeedbackInputs] = useState<Record<string, string>>({});
  const [showRubricEditor, setShowRubricEditor] = useState(false);
  const [rubricDraft, setRubricDraft] = useState(DEFAULT_RUBRIC);

  // Risk decision
  const [decisionInputs, setDecisionInputs] = useState<Record<string, string>>({});

  const loadData = useCallback(async () => {
    try {
      const res = await fetch("/api/teacher/overview", { cache: "no-store" });
      if (res.ok) {
        const json: TeacherOverviewData = await res.json();
        setData(json);
        if (json.subjects[0]) {
          setSelectedSubjectId((prev) => prev || json.subjects[0].id);
        }
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/teacher/overview", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((json: TeacherOverviewData | null) => {
        if (!active || !json) return;
        setData(json);
        if (json.subjects[0]) {
          setSelectedSubjectId((prev) => prev || json.subjects[0].id);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const subject = data?.subjects.find((s) => s.id === selectedSubjectId) ?? data?.subjects[0] ?? null;

  const matchesStudentSearch = useCallback(
    (name: string, regNo: string) => {
      const q = studentSearch.trim().toLowerCase();
      if (!q) return true;
      return name.toLowerCase().includes(q) || regNo.toLowerCase().includes(q);
    },
    [studentSearch]
  );

  const selectedLab = useMemo(() => {
    if (!subject) return null;
    return (
      subject.labRecords.find((l) => l.id === selectedLabId) ?? subject.labRecords[0] ?? null
    );
  }, [subject, selectedLabId]);

  const navItems: NavItem[] = [
    { id: "overview", label: "Overview & Subjects", icon: <LayoutDashboard className="h-4 w-4" /> },
    { id: "attendance", label: "Mark Attendance", icon: <CalendarCheck className="h-4 w-4" /> },
    {
      id: "assignments",
      label: "Assignments",
      icon: <ClipboardList className="h-4 w-4" />,
      badge: data?.stats.pendingGradingCount,
    },
    { id: "quizzes", label: "Online Quizzes", icon: <HelpCircle className="h-4 w-4" /> },
    { id: "casestudies", label: "Case Studies & Rubrics", icon: <FolderKanban className="h-4 w-4" /> },
    { id: "labs", label: "Lab Records & AI Review", icon: <FileCode2 className="h-4 w-4" /> },
    { id: "internals", label: "Internal Marks (/40)", icon: <Award className="h-4 w-4" /> },
    {
      id: "risk",
      label: "AI Analytics & Risk",
      icon: <AlertTriangle className="h-4 w-4" />,
      badge: data?.stats.atRiskCount,
    },
  ];

  async function executeAttendanceSave() {
    if (!subject) return;
    clearFeedback();
    const records = subject.enrollments.map((enr) => ({
      studentId: enr.studentId,
      status: attMap[enr.studentId] ?? "PRESENT",
    }));
    const res = await fetch("/api/teacher/attendance", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        subjectId: subject.id,
        date: attDate,
        period: Number(attPeriod),
        records,
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      showFeedback("err", json.error ?? "Failed to save attendance");
      return;
    }
    showFeedback(
      "ok",
      `Saved attendance for ${json.count} student(s). Internal marks and AR2025 risk synced.`
    );
    loadData();
  }

  function requestAttendanceSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!subject) return;
    setConfirmState({
      title: "Save Attendance Register",
      description: `Submit Period ${attPeriod} attendance for ${subject.code} on ${attDate} across ${subject.enrollments.length} students? This recalculates internal attendance marks and AR2025 80% alerts.`,
      confirmLabel: "Save Register",
      variant: "default",
      action: executeAttendanceSave,
    });
  }

  async function createAssignment(e: React.FormEvent) {
    e.preventDefault();
    if (!subject) return;
    clearFeedback();
    const res = await fetch("/api/teacher/assignments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        subjectId: subject.id,
        title: asgnForm.title,
        description: asgnForm.description,
        maxMarks: Number(asgnForm.maxMarks),
        dueDate: new Date(asgnForm.dueDate).toISOString(),
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      showFeedback("err", json.error ?? "Failed to create assignment");
      return;
    }
    showFeedback("ok", `Assignment "${json.assignment.title}" published & students notified.`);
    setAsgnForm({ ...asgnForm, title: "", description: "" });
    loadData();
  }

  async function gradeSubmission(submissionId: string) {
    const entry = gradeInputs[submissionId];
    if (!entry || entry.marks === "") {
      showFeedback("err", "Enter marks before saving.");
      return;
    }
    clearFeedback();
    const res = await fetch("/api/teacher/assignments", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        submissionId,
        marks: Number(entry.marks),
        feedback: entry.feedback,
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      showFeedback("err", json.error ?? "Failed to grade submission");
      return;
    }
    showFeedback("ok", "Submission graded and 40-mark internal assessment updated.");
    loadData();
  }

  async function createQuiz(e: React.FormEvent) {
    e.preventDefault();
    if (!subject) return;
    clearFeedback();
    const res = await fetch("/api/teacher/quizzes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        subjectId: subject.id,
        title: quizForm.title,
        durationMinutes: Number(quizForm.durationMinutes),
        opensAt: new Date().toISOString(),
        closesAt: new Date(quizForm.closesAt).toISOString(),
        questions: [
          {
            prompt: quizForm.qPrompt,
            options: [quizForm.opt0, quizForm.opt1, quizForm.opt2, quizForm.opt3].filter(Boolean),
            correctOptionIndex: Number(quizForm.correctIdx),
            marks: Number(quizForm.marks),
          },
        ],
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      showFeedback("err", json.error ?? "Failed to create quiz");
      return;
    }
    showFeedback("ok", `Quiz "${json.quiz.title}" published. Answer keys stay locked until closing.`);
    setQuizForm({ ...quizForm, title: "", qPrompt: "", opt0: "", opt1: "", opt2: "", opt3: "" });
    loadData();
  }

  async function createCaseStudy(e: React.FormEvent) {
    e.preventDefault();
    if (!subject) return;
    clearFeedback();
    const res = await fetch("/api/teacher/case-studies", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        subjectId: subject.id,
        title: csForm.title,
        scenario: csForm.scenario,
        dueDate: new Date(csForm.dueDate).toISOString(),
        rubrics: [
          { criterion: csForm.c1, description: "Clarity & formulation", maxPoints: Number(csForm.c1Pts) },
          { criterion: csForm.c2, description: "Technical rigor & trade-offs", maxPoints: Number(csForm.c2Pts) },
        ],
      }),
    });
    const json = await res.json();
    if (res.ok) {
      showFeedback("ok", "Case study & evaluation rubrics published.");
      setCsForm({ ...csForm, title: "", scenario: "" });
      loadData();
    } else {
      showFeedback("err", json.error ?? "Failed to create case study.");
    }
  }

  async function gradeCaseStudySubmission(submissionId: string) {
    const rubricScores = csRubricInputs[submissionId] ?? {};
    clearFeedback();
    const res = await fetch("/api/teacher/case-studies", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        submissionId,
        rubricScores,
        feedback: csFeedbackInputs[submissionId] ?? "",
      }),
    });
    const json = await res.json();
    if (res.ok) {
      showFeedback("ok", "Case study evaluated using rubrics & internal marks synced.");
      loadData();
    } else {
      showFeedback("err", json.error ?? "Failed to score case study.");
    }
  }

  async function handleLabDecision(
    lab: LabRecordItem,
    action: "APPROVE_AI" | "EDIT_AI" | "REJECT_MANUAL"
  ) {
    clearFeedback();
    const criterionScores = lab.aiCriterionScores
      ? lab.aiCriterionScores.map((c) => ({
          criterionId: c.criterionId,
          criterion: c.criterion,
          maxPoints: c.maxPoints,
          finalScore: Number(
            labEditCriteria[lab.id]?.[c.criterionId] ?? c.finalScore ?? c.aiScore
          ),
        }))
      : undefined;

    const payload: Record<string, unknown> = {
      labRecordId: lab.id,
      action,
      feedback: labFeedbackInputs[lab.id] ?? lab.feedback ?? lab.aiSuggestedFeedback ?? "",
    };

    if (action === "EDIT_AI") {
      if (criterionScores && criterionScores.length > 0) {
        payload.criterionScores = criterionScores;
      } else {
        payload.marks = Number(labManualMarks[lab.id] ?? lab.aiTotalMarks ?? lab.marks ?? 0);
      }
    } else if (action === "REJECT_MANUAL") {
      const manualVal = labManualMarks[lab.id];
      if (manualVal === undefined || manualVal === "") {
        showFeedback("err", "Please enter manual marks before rejecting the AI evaluation.");
        return;
      }
      payload.marks = Number(manualVal);
    }

    const res = await fetch("/api/teacher/labs", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const json = await res.json();
    if (!res.ok) {
      showFeedback("err", json.error ?? "Failed to finalize lab evaluation.");
      return;
    }

    const label =
      action === "APPROVE_AI"
        ? "Approved AI marks"
        : action === "EDIT_AI"
        ? "Saved edited lab marks"
        : "Saved manual override evaluation";
    showFeedback(
      "ok",
      `${label} (${json.labRecord.marks}/${lab.maxMarks}) and updated internal marks out of 40.`
    );
    loadData();
  }

  async function saveLabRubric(e: React.FormEvent) {
    e.preventDefault();
    if (!subject) return;
    clearFeedback();
    const res = await fetch("/api/teacher/labs", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ subjectId: subject.id, rubric: rubricDraft }),
    });
    const json = await res.json();
    if (!res.ok) {
      showFeedback("err", json.error ?? "Failed to save rubric");
      return;
    }
    showFeedback("ok", `Updated AI evaluation rubric for ${subject.code}.`);
    setShowRubricEditor(false);
    loadData();
  }

  async function saveRiskDecision(riskId: string) {
    const text = decisionInputs[riskId];
    if (!text?.trim()) {
      showFeedback("err", "Please enter your instructional decision before saving.");
      return;
    }
    clearFeedback();
    const res = await fetch("/api/teacher/risk-review", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ riskId, teacherDecision: text }),
    });
    if (res.ok) {
      showFeedback("ok", "Instructor decision recorded on advisory risk indicator.");
      loadData();
    } else {
      showFeedback("err", "Failed to save decision.");
    }
  }

  async function executeIssueCertificate(studentId: string) {
    if (!subject) return;
    clearFeedback();
    const res = await fetch("/api/teacher/risk-review", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ studentId, subjectId: subject.id }),
    });
    const json = await res.json();
    if (!res.ok) {
      showFeedback("err", json.error ?? "Not eligible for certificate yet");
      return;
    }
    showFeedback(
      "ok",
      `Certificate issued! Verification Code: ${json.certificate.verificationCode}`
    );
    loadData();
  }

  const riskCounts = useMemo(() => {
    if (!subject) return [];
    const counts = { HIGH: 0, MEDIUM: 0, LOW: 0 };
    for (const r of subject.riskIndicators) {
      counts[r.riskLevel]++;
    }
    return [
      { level: "HIGH", count: counts.HIGH },
      { level: "MEDIUM", count: counts.MEDIUM },
      { level: "LOW", count: counts.LOW },
    ];
  }, [subject]);

  const rubricSum = rubricDraft.reduce((a, r) => a + Number(r.maxPoints || 0), 0);

  return (
    <AppShell
      userName={session.name}
      userEmail={session.email}
      userRole={session.role}
      subtitle="Faculty Teaching Workspace"
      navItems={navItems}
      activeTab={activeTab}
      onTabChange={setActiveTab}
    >
      <ActionFeedbackBanner feedback={feedback} onDismiss={clearFeedback} />

      <ConfirmDialog
        open={Boolean(confirmState)}
        title={confirmState?.title ?? ""}
        description={confirmState?.description ?? ""}
        confirmLabel={confirmState?.confirmLabel ?? "Confirm"}
        variant={confirmState?.variant ?? "default"}
        loading={confirmBusy}
        onCancel={() => !confirmBusy && setConfirmState(null)}
        onConfirm={async () => {
          if (!confirmState) return;
          setConfirmBusy(true);
          try {
            await confirmState.action();
          } finally {
            setConfirmBusy(false);
            setConfirmState(null);
          }
        }}
      />

      {/* Subject Context + Student Search Bar */}
      {data && data.subjects.length > 0 && (
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-2xs">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <BookOpen className="h-4 w-4 text-blue-700" />
              <span className="text-xs font-bold text-slate-700">Subject:</span>
              <select
                value={subject?.id ?? ""}
                onChange={(e) => {
                  setSelectedSubjectId(e.target.value);
                  setSelectedLabId(null);
                }}
                className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-900"
              >
                {data.subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.code} — {s.name} (Sem {s.semester})
                  </option>
                ))}
              </select>
            </div>
            <div className="relative">
              <Search className="absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
              <Input
                value={studentSearch}
                onChange={(e) => setStudentSearch(e.target.value)}
                placeholder="Search student name or reg. no..."
                className="h-8 w-56 pl-8 text-xs"
              />
            </div>
          </div>

          {subject && (
            <div className="flex items-center gap-2 text-xs">
              <Badge variant="slate">{subject.ltp} L-T-P</Badge>
              <Badge variant="teal">{subject.enrollments.length} Students</Badge>
            </div>
          )}
        </div>
      )}

      {loading || !data || !subject ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 animate-pulse rounded-xl bg-slate-200/70" />
          ))}
        </div>
      ) : (
        <>
          {activeTab === "overview" && (
            <div className="space-y-6">
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {[
                  { label: "Assigned Subjects", value: data.stats.assignedSubjectsCount, cls: "text-blue-700" },
                  { label: "Total Students", value: data.stats.totalStudentsCount, cls: "text-slate-900" },
                  { label: "Pending Grading", value: data.stats.pendingGradingCount, cls: "text-amber-700" },
                  { label: "Support Alerts", value: data.stats.atRiskCount, cls: "text-rose-600" },
                ].map((k) => (
                  <Card key={k.label}>
                    <CardContent className="p-5">
                      <p className="text-xs font-semibold text-slate-500">{k.label}</p>
                      <p className={`mt-2 text-3xl font-extrabold tabular-nums ${k.cls}`}>{k.value}</p>
                    </CardContent>
                  </Card>
                ))}
              </div>

              <div className="grid gap-6 lg:grid-cols-12">
                <Card className="lg:col-span-7">
                  <CardHeader>
                    <CardTitle>Continuous Assessment Distribution ({subject.code})</CardTitle>
                    <CardDescription>
                      Stacked internal marks out of {subject.internalMaxMarks} per student
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <InternalMarksStackedChart
                      data={subject.internalAssessments.map((ia) => ({
                        subject: ia.student.user.name.split(" ")[0],
                        assignments: ia.assignmentMarks,
                        quizzes: ia.quizMarks,
                        caseStudy: ia.caseStudyMarks,
                        lab: ia.labMarks,
                        attendance: ia.attendanceMarks,
                      }))}
                    />
                  </CardContent>
                </Card>

                <Card className="lg:col-span-5">
                  <CardHeader>
                    <CardTitle>Student Performance Comparison</CardTitle>
                    <CardDescription>Internal Marks (/40) vs. Attendance (%)</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <StudentComparisonChart
                      data={subject.internalAssessments.map((ia) => ({
                        name: ia.student.user.name.split(" ")[0],
                        internalMarks: ia.totalMarks,
                        attendancePct: ia.attendancePct,
                      }))}
                    />
                  </CardContent>
                </Card>
              </div>
            </div>
          )}

          {activeTab === "attendance" && (
            <Card>
              <CardHeader>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <CardTitle>Mark Attendance — {subject.code}</CardTitle>
                    <CardDescription>
                      Updates AR2025 80% eligibility and triggers smart student alerts
                    </CardDescription>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      const next: Record<string, string> = {};
                      for (const enr of subject.enrollments) next[enr.studentId] = "PRESENT";
                      setAttMap(next);
                    }}
                  >
                    Mark All Present
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                <form onSubmit={requestAttendanceSubmit} className="space-y-4">
                  <div className="flex flex-wrap gap-3">
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-600">Date</label>
                      <Input type="date" value={attDate} onChange={(e) => setAttDate(e.target.value)} />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-600">
                        Contact Period (1–8)
                      </label>
                      <Select value={attPeriod} onChange={(e) => setAttPeriod(e.target.value)}>
                        {[1, 2, 3, 4, 5, 6, 7, 8].map((p) => (
                          <option key={p} value={p}>
                            Period {p}
                          </option>
                        ))}
                      </Select>
                    </div>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-slate-200 text-slate-500">
                          <th className="py-2 pr-3">Reg. Number</th>
                          <th className="py-2 pr-3">Student Name</th>
                          <th className="py-2 pr-3">Current Standing</th>
                          <th className="py-2">Session Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {subject.enrollments
                          .filter((e) =>
                            matchesStudentSearch(e.student.user.name, e.student.registerNumber)
                          )
                          .map((enr) => {
                            const ia = subject.internalAssessments.find(
                              (x) => x.studentId === enr.studentId
                            );
                            return (
                              <tr key={enr.studentId}>
                                <td className="py-2.5 pr-3 font-mono text-slate-600">
                                  {enr.student.registerNumber}
                                </td>
                                <td className="py-2.5 pr-3 font-semibold text-slate-900">
                                  {enr.student.user.name}
                                </td>
                                <td className="py-2.5 pr-3">
                                  <Badge
                                    variant={
                                      (ia?.attendancePct ?? 100) >= 80 ? "teal" : "rose"
                                    }
                                  >
                                    {ia?.attendancePct ?? 100}%
                                  </Badge>
                                </td>
                                <td className="py-2.5">
                                  <Select
                                    className="max-w-xs h-9"
                                    value={attMap[enr.studentId] ?? "PRESENT"}
                                    onChange={(e) =>
                                      setAttMap((prev) => ({
                                        ...prev,
                                        [enr.studentId]: e.target.value,
                                      }))
                                    }
                                  >
                                    <option value="PRESENT">Present</option>
                                    <option value="ABSENT">Absent</option>
                                    <option value="LATE">Late</option>
                                    <option value="ON_DUTY">On Duty (AR2025 Cl. 11.7)</option>
                                    <option value="MEDICAL_LEAVE">Medical Leave (MEP Cl. 11.4)</option>
                                  </Select>
                                </td>
                              </tr>
                            );
                          })}
                      </tbody>
                    </table>
                  </div>
                  <Button type="submit">Save Attendance Register</Button>
                </form>
              </CardContent>
            </Card>
          )}

          {activeTab === "assignments" && (
            <div className="grid gap-6 lg:grid-cols-12">
              <Card className="lg:col-span-4 h-fit">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Plus className="h-4 w-4 text-blue-700" />
                    Create Assignment
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <form onSubmit={createAssignment} className="space-y-3">
                    <Input
                      required
                      placeholder="Assignment Title"
                      value={asgnForm.title}
                      onChange={(e) => setAsgnForm({ ...asgnForm, title: e.target.value })}
                    />
                    <Textarea
                      required
                      placeholder="Instructions and deliverables..."
                      value={asgnForm.description}
                      onChange={(e) => setAsgnForm({ ...asgnForm, description: e.target.value })}
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <Input
                        type="number"
                        min={1}
                        max={100}
                        value={asgnForm.maxMarks}
                        onChange={(e) => setAsgnForm({ ...asgnForm, maxMarks: e.target.value })}
                      />
                      <Input
                        type="datetime-local"
                        value={asgnForm.dueDate}
                        onChange={(e) => setAsgnForm({ ...asgnForm, dueDate: e.target.value })}
                      />
                    </div>
                    <Button type="submit" className="w-full">
                      Publish Assignment
                    </Button>
                  </form>
                </CardContent>
              </Card>

              <div className="lg:col-span-8 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5">
                  <span className="text-xs font-bold text-slate-700">Submission Filter:</span>
                  <div className="flex gap-1.5">
                    {(["ALL", "PENDING", "GRADED"] as const).map((status) => (
                      <Button
                        key={status}
                        size="sm"
                        variant={assignmentStatusFilter === status ? "default" : "outline"}
                        onClick={() => setAssignmentStatusFilter(status)}
                      >
                        {status === "ALL"
                          ? "All"
                          : status === "PENDING"
                          ? "Needs Grading"
                          : "Graded"}
                      </Button>
                    ))}
                  </div>
                </div>

                {subject.assignments.length === 0 ? (
                  <Card>
                    <CardContent className="p-8 text-center text-xs text-slate-500">
                      No assignments created for {subject.code} yet.
                    </CardContent>
                  </Card>
                ) : (
                  subject.assignments.map((a) => {
                    const filteredSubs = a.submissions.filter((sub) => {
                      if (!matchesStudentSearch(sub.student.user.name, sub.student.registerNumber))
                        return false;
                      if (assignmentStatusFilter === "PENDING") return sub.status !== "GRADED";
                      if (assignmentStatusFilter === "GRADED") return sub.status === "GRADED";
                      return true;
                    });
                    return (
                      <Card key={a.id}>
                        <CardHeader>
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <CardTitle>{a.title}</CardTitle>
                            <Badge variant="default">
                              {a.submissions.length}/{subject.enrollments.length} Submitted •{" "}
                              {a.maxMarks} Marks • Due {formatDate(a.dueDate)}
                            </Badge>
                          </div>
                          <CardDescription>{a.description}</CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-3">
                          {filteredSubs.length === 0 ? (
                            <p className="text-xs text-slate-500">
                              No matching submissions for the selected filter.
                            </p>
                          ) : (
                            filteredSubs.map((sub) => (
                              <div
                                key={sub.id}
                                className="rounded-lg border border-slate-200 p-3 text-xs space-y-2"
                              >
                                <div className="flex items-center justify-between">
                                  <span className="font-bold text-slate-900">
                                    {sub.student.user.name} ({sub.student.registerNumber})
                                  </span>
                                  <Badge variant={sub.status === "GRADED" ? "teal" : "amber"}>
                                    {sub.status}{" "}
                                    {sub.marks !== null ? `• ${sub.marks}/${a.maxMarks}` : ""}
                                  </Badge>
                                </div>
                                <p className="text-slate-600">{sub.submissionText}</p>
                                {sub.fileName && (
                                  <p className="font-mono text-[11px] text-blue-700">
                                    Attachment: {sub.fileName}
                                  </p>
                                )}
                                <div className="flex flex-wrap items-center gap-2 pt-1">
                                  <Input
                                    type="number"
                                    min={0}
                                    max={a.maxMarks}
                                    placeholder={`Marks / ${a.maxMarks}`}
                                    className="w-28 h-8 text-xs"
                                    value={
                                      gradeInputs[sub.id]?.marks ?? (sub.marks?.toString() ?? "")
                                    }
                                    onChange={(e) =>
                                      setGradeInputs((p) => ({
                                        ...p,
                                        [sub.id]: {
                                          marks: e.target.value,
                                          feedback: p[sub.id]?.feedback ?? sub.feedback ?? "",
                                        },
                                      }))
                                    }
                                  />
                                  <Input
                                    placeholder="Feedback for student"
                                    className="flex-1 min-w-[160px] h-8 text-xs"
                                    value={
                                      gradeInputs[sub.id]?.feedback ?? (sub.feedback ?? "")
                                    }
                                    onChange={(e) =>
                                      setGradeInputs((p) => ({
                                        ...p,
                                        [sub.id]: {
                                          marks:
                                            p[sub.id]?.marks ?? (sub.marks?.toString() ?? ""),
                                          feedback: e.target.value,
                                        },
                                      }))
                                    }
                                  />
                                  <Button size="sm" onClick={() => gradeSubmission(sub.id)}>
                                    Save Grade
                                  </Button>
                                </div>
                              </div>
                            ))
                          )}
                        </CardContent>
                      </Card>
                    );
                  })
                )}
              </div>
            </div>
          )}

          {activeTab === "quizzes" && (
            <div className="grid gap-6 lg:grid-cols-12">
              <Card className="lg:col-span-5 h-fit">
                <CardHeader>
                  <CardTitle>Create Timed Quiz</CardTitle>
                  <CardDescription>
                    Answer keys remain locked for students until closing time
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <form onSubmit={createQuiz} className="space-y-3">
                    <Input
                      required
                      placeholder="Quiz Title"
                      value={quizForm.title}
                      onChange={(e) => setQuizForm({ ...quizForm, title: e.target.value })}
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <Input
                        type="number"
                        min={5}
                        placeholder="Duration (min)"
                        value={quizForm.durationMinutes}
                        onChange={(e) =>
                          setQuizForm({ ...quizForm, durationMinutes: e.target.value })
                        }
                      />
                      <Input
                        type="datetime-local"
                        value={quizForm.closesAt}
                        onChange={(e) => setQuizForm({ ...quizForm, closesAt: e.target.value })}
                      />
                    </div>
                    <Textarea
                      required
                      placeholder="Question Prompt"
                      value={quizForm.qPrompt}
                      onChange={(e) => setQuizForm({ ...quizForm, qPrompt: e.target.value })}
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <Input
                        required
                        placeholder="Option A"
                        value={quizForm.opt0}
                        onChange={(e) => setQuizForm({ ...quizForm, opt0: e.target.value })}
                      />
                      <Input
                        required
                        placeholder="Option B"
                        value={quizForm.opt1}
                        onChange={(e) => setQuizForm({ ...quizForm, opt1: e.target.value })}
                      />
                      <Input
                        placeholder="Option C"
                        value={quizForm.opt2}
                        onChange={(e) => setQuizForm({ ...quizForm, opt2: e.target.value })}
                      />
                      <Input
                        placeholder="Option D"
                        value={quizForm.opt3}
                        onChange={(e) => setQuizForm({ ...quizForm, opt3: e.target.value })}
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <Select
                        value={quizForm.correctIdx}
                        onChange={(e) => setQuizForm({ ...quizForm, correctIdx: e.target.value })}
                      >
                        <option value="0">Correct: Option A</option>
                        <option value="1">Correct: Option B</option>
                        <option value="2">Correct: Option C</option>
                        <option value="3">Correct: Option D</option>
                      </Select>
                      <Input
                        type="number"
                        min={1}
                        placeholder="Marks"
                        value={quizForm.marks}
                        onChange={(e) => setQuizForm({ ...quizForm, marks: e.target.value })}
                      />
                    </div>
                    <Button type="submit" className="w-full">
                      Publish Quiz
                    </Button>
                  </form>
                </CardContent>
              </Card>

              <div className="lg:col-span-7 space-y-4">
                {subject.quizzes.length === 0 ? (
                  <Card>
                    <CardContent className="p-8 text-center text-xs text-slate-500">
                      No quizzes published for {subject.code} yet.
                    </CardContent>
                  </Card>
                ) : (
                  subject.quizzes.map((q) => (
                    <Card key={q.id}>
                      <CardHeader>
                        <div className="flex items-center justify-between">
                          <CardTitle>{q.title}</CardTitle>
                          <Badge variant={new Date() > new Date(q.closesAt) ? "slate" : "teal"}>
                            {new Date() > new Date(q.closesAt)
                              ? "Closed (Keys Revealed)"
                              : "Live"}
                          </Badge>
                        </div>
                        <CardDescription>
                          {q.durationMinutes} min • {q.questions.length} question(s) • Closes{" "}
                          {formatDate(q.closesAt)}
                        </CardDescription>
                      </CardHeader>
                      <CardContent className="text-xs space-y-2">
                        <p className="font-semibold text-slate-700">
                          Attempts ({q.attempts.length}):
                        </p>
                        {q.attempts
                          .filter((att) =>
                            matchesStudentSearch(att.student.user.name, att.student.registerNumber)
                          )
                          .map((att) => (
                            <div
                              key={att.id}
                              className="flex justify-between rounded bg-slate-50 px-3 py-1.5"
                            >
                              <span>
                                {att.student.user.name} ({att.student.registerNumber})
                              </span>
                              <span className="font-bold tabular-nums">
                                {att.score} / {att.maxScore}
                              </span>
                            </div>
                          ))}
                      </CardContent>
                    </Card>
                  ))
                )}
              </div>
            </div>
          )}

          {activeTab === "casestudies" && (
            <div className="grid gap-6 lg:grid-cols-12">
              <Card className="lg:col-span-4 h-fit">
                <CardHeader>
                  <CardTitle>Create Rubric Case Study</CardTitle>
                </CardHeader>
                <CardContent>
                  <form onSubmit={createCaseStudy} className="space-y-3">
                    <Input
                      required
                      placeholder="Case Study Title"
                      value={csForm.title}
                      onChange={(e) => setCsForm({ ...csForm, title: e.target.value })}
                    />
                    <Textarea
                      required
                      placeholder="Engineering scenario & constraints..."
                      value={csForm.scenario}
                      onChange={(e) => setCsForm({ ...csForm, scenario: e.target.value })}
                    />
                    <Input
                      type="datetime-local"
                      value={csForm.dueDate}
                      onChange={(e) => setCsForm({ ...csForm, dueDate: e.target.value })}
                    />
                    <div className="grid grid-cols-3 gap-2">
                      <Input
                        className="col-span-2"
                        value={csForm.c1}
                        onChange={(e) => setCsForm({ ...csForm, c1: e.target.value })}
                      />
                      <Input
                        type="number"
                        value={csForm.c1Pts}
                        onChange={(e) => setCsForm({ ...csForm, c1Pts: e.target.value })}
                      />
                      <Input
                        className="col-span-2"
                        value={csForm.c2}
                        onChange={(e) => setCsForm({ ...csForm, c2: e.target.value })}
                      />
                      <Input
                        type="number"
                        value={csForm.c2Pts}
                        onChange={(e) => setCsForm({ ...csForm, c2Pts: e.target.value })}
                      />
                    </div>
                    <Button type="submit" className="w-full">
                      Publish Case Study
                    </Button>
                  </form>
                </CardContent>
              </Card>

              <div className="lg:col-span-8 space-y-4">
                {subject.caseStudies.length === 0 ? (
                  <Card>
                    <CardContent className="p-8 text-center text-xs text-slate-500">
                      No case studies published for {subject.code} yet.
                    </CardContent>
                  </Card>
                ) : (
                  subject.caseStudies.map((cs) => (
                    <Card key={cs.id}>
                      <CardHeader>
                        <CardTitle>{cs.title}</CardTitle>
                        <CardDescription>{cs.scenario}</CardDescription>
                      </CardHeader>
                      <CardContent className="space-y-3 text-xs">
                        <div className="flex flex-wrap gap-2">
                          {cs.rubrics.map((r) => (
                            <Badge key={r.id} variant="slate">
                              {r.criterion} ({r.maxPoints} pts)
                            </Badge>
                          ))}
                        </div>
                        {cs.submissions
                          .filter((sub) =>
                            matchesStudentSearch(
                              sub.student.user.name,
                              sub.student.registerNumber
                            )
                          )
                          .map((sub) => (
                            <div
                              key={sub.id}
                              className="rounded-lg border border-slate-200 p-3 space-y-2"
                            >
                              <div className="flex justify-between">
                                <span className="font-bold">
                                  {sub.student.user.name} ({sub.student.registerNumber})
                                </span>
                                <Badge variant={sub.status === "GRADED" ? "teal" : "amber"}>
                                  {sub.totalScore !== null
                                    ? `${sub.totalScore}/${cs.maxMarks}`
                                    : sub.status}
                                </Badge>
                              </div>
                              <p className="text-slate-600">{sub.analysisText}</p>
                              <div className="flex flex-wrap items-center gap-2">
                                {cs.rubrics.map((r) => (
                                  <Input
                                    key={r.id}
                                    type="number"
                                    max={r.maxPoints}
                                    min={0}
                                    placeholder={`${r.criterion} /${r.maxPoints}`}
                                    className="w-40 h-8 text-xs"
                                    onChange={(e) =>
                                      setCsRubricInputs((p) => ({
                                        ...p,
                                        [sub.id]: {
                                          ...(p[sub.id] ?? {}),
                                          [r.id]: e.target.value,
                                        },
                                      }))
                                    }
                                  />
                                ))}
                                <Input
                                  placeholder="Feedback"
                                  className="flex-1 h-8 text-xs"
                                  onChange={(e) =>
                                    setCsFeedbackInputs((p) => ({
                                      ...p,
                                      [sub.id]: e.target.value,
                                    }))
                                  }
                                />
                                <Button
                                  size="sm"
                                  onClick={() => gradeCaseStudySubmission(sub.id)}
                                >
                                  Score Rubrics
                                </Button>
                              </div>
                            </div>
                          ))}
                      </CardContent>
                    </Card>
                  ))
                )}
              </div>
            </div>
          )}

          {activeTab === "labs" && (
            <div className="space-y-4">
              {/* Responsible AI Banner + Lab Filter & Rubric Config */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-blue-200 bg-blue-50/70 px-4 py-3 text-xs text-slate-800">
                <div className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 shrink-0 text-blue-700" />
                  <span>
                    <strong>Responsible AI Notice:</strong> AI-generated marks are recommendations.
                    Final evaluation and approval remain with the course instructor.
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  {(["ALL", "PENDING", "GRADED"] as const).map((st) => (
                    <Button
                      key={st}
                      size="sm"
                      variant={labStatusFilter === st ? "default" : "outline"}
                      onClick={() => setLabStatusFilter(st)}
                    >
                      {st === "ALL" ? "All" : st === "PENDING" ? "Needs Review" : "Approved"}
                    </Button>
                  ))}
                  <Button
                    size="sm"
                    variant="navy"
                    onClick={() => {
                      setRubricDraft(subject.labRubricConfig ?? DEFAULT_RUBRIC);
                      setShowRubricEditor((v) => !v);
                    }}
                  >
                    <Settings2 className="h-3.5 w-3.5" />
                    Lab Rubric
                  </Button>
                </div>
              </div>

              {showRubricEditor && (
                <Card className="border-slate-300">
                  <CardHeader>
                    <div className="flex items-center justify-between">
                      <CardTitle>Configure AI Evaluation Rubric — {subject.code}</CardTitle>
                      <Badge variant={Math.abs(rubricSum - 10) < 0.01 ? "teal" : "rose"}>
                        Total: {rubricSum} / 10
                      </Badge>
                    </div>
                    <CardDescription>
                      Criteria weights must sum to 10 marks. Used automatically for uploaded PDF lab records.
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <form onSubmit={saveLabRubric} className="space-y-2.5">
                      {rubricDraft.map((crit, idx) => (
                        <div key={crit.id} className="grid gap-2 sm:grid-cols-12">
                          <Input
                            className="sm:col-span-4 h-9 text-xs"
                            value={crit.criterion}
                            onChange={(e) => {
                              const copy = [...rubricDraft];
                              copy[idx] = { ...copy[idx], criterion: e.target.value };
                              setRubricDraft(copy);
                            }}
                          />
                          <Input
                            className="sm:col-span-6 h-9 text-xs"
                            value={crit.description}
                            onChange={(e) => {
                              const copy = [...rubricDraft];
                              copy[idx] = { ...copy[idx], description: e.target.value };
                              setRubricDraft(copy);
                            }}
                          />
                          <Input
                            type="number"
                            step="0.5"
                            min={0.5}
                            max={10}
                            className="sm:col-span-2 h-9 text-xs"
                            value={crit.maxPoints}
                            onChange={(e) => {
                              const copy = [...rubricDraft];
                              copy[idx] = { ...copy[idx], maxPoints: Number(e.target.value) };
                              setRubricDraft(copy);
                            }}
                          />
                        </div>
                      ))}
                      <div className="flex justify-end gap-2 pt-2">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => setShowRubricEditor(false)}
                        >
                          Cancel
                        </Button>
                        <Button type="submit" size="sm" disabled={Math.abs(rubricSum - 10) > 0.01}>
                          Save Rubric
                        </Button>
                      </div>
                    </form>
                  </CardContent>
                </Card>
              )}

              {subject.labRecords.length === 0 ? (
                <Card>
                  <CardContent className="p-10 text-center text-xs text-slate-500">
                    No digital lab records or PDFs submitted for {subject.code} yet.
                  </CardContent>
                </Card>
              ) : (
                <div className="grid gap-6 lg:grid-cols-12">
                  {/* Left: Lab Submissions Queue */}
                  <div className="lg:col-span-4 space-y-2.5">
                    {subject.labRecords
                      .filter((l) => {
                        if (!matchesStudentSearch(l.student.user.name, l.student.registerNumber))
                          return false;
                        if (labStatusFilter === "PENDING") return l.status !== "GRADED";
                        if (labStatusFilter === "GRADED") return l.status === "GRADED";
                        return true;
                      })
                      .map((lab) => {
                        const isSelected = selectedLab?.id === lab.id;
                        return (
                          <button
                            key={lab.id}
                            type="button"
                            onClick={() => setSelectedLabId(lab.id)}
                            className={`w-full rounded-xl border p-3.5 text-left transition cursor-pointer ${
                              isSelected
                                ? "border-blue-600 bg-blue-50/50 shadow-xs"
                                : "border-slate-200 bg-white hover:border-slate-300"
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-mono text-[11px] font-bold text-blue-800">
                                Exp #{lab.experimentNo} • {lab.submissionType}
                              </span>
                              <Badge
                                variant={
                                  lab.status === "GRADED"
                                    ? "teal"
                                    : lab.aiEvaluationStatus === "MANUAL_REQUIRED"
                                    ? "rose"
                                    : "amber"
                                }
                              >
                                {lab.status === "GRADED"
                                  ? `Final: ${lab.marks}/${lab.maxMarks}`
                                  : lab.aiTotalMarks !== null
                                  ? `AI Rec: ${lab.aiTotalMarks}/${lab.maxMarks}`
                                  : "Pending"}
                              </Badge>
                            </div>
                            <p className="mt-1 text-xs font-bold text-slate-900 line-clamp-1">
                              {lab.topic}
                            </p>
                            <p className="mt-0.5 text-[11px] text-slate-500">
                              {lab.student.user.name} ({lab.student.registerNumber})
                            </p>
                          </button>
                        );
                      })}
                  </div>

                  {/* Right: Full AI Evaluation Report & PDF Preview */}
                  {selectedLab && (
                    <Card className="lg:col-span-8">
                      <CardHeader className="border-b border-slate-100">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <Badge variant="navy">Exp #{selectedLab.experimentNo}</Badge>
                              <Badge variant="slate">{selectedLab.submissionType}</Badge>
                              <Badge
                                variant={
                                  selectedLab.aiEvaluationStatus === "APPROVED"
                                    ? "teal"
                                    : selectedLab.aiEvaluationStatus === "MANUAL_REQUIRED"
                                    ? "rose"
                                    : "amber"
                                }
                              >
                                AI Status: {selectedLab.aiEvaluationStatus}
                              </Badge>
                              {selectedLab.aiConfidence && (
                                <Badge variant="default">
                                  Confidence: {selectedLab.aiConfidence}
                                </Badge>
                              )}
                            </div>
                            <CardTitle className="mt-2 text-lg">{selectedLab.topic}</CardTitle>
                            <CardDescription>
                              {selectedLab.student.user.name} ({selectedLab.student.registerNumber})
                              • {formatDate(selectedLab.experimentDate)}
                            </CardDescription>
                          </div>

                          {selectedLab.fileUrl && (
                            <a
                              href={`${selectedLab.fileUrl}?download=1`}
                              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                            >
                              <Download className="h-3.5 w-3.5 text-blue-700" />
                              Download PDF
                            </a>
                          )}
                        </div>
                      </CardHeader>

                      <CardContent className="space-y-5 pt-4 text-xs">
                        {/* Embedded PDF Preview */}
                        {selectedLab.fileUrl && (
                          <div className="space-y-2">
                            <p className="flex items-center gap-1.5 font-bold text-slate-900">
                              <FileText className="h-4 w-4 text-blue-700" />
                              Uploaded PDF Preview ({selectedLab.fileName})
                            </p>
                            <iframe
                              src={selectedLab.fileUrl}
                              title={`PDF Preview - ${selectedLab.fileName}`}
                              className="h-72 w-full rounded-xl border border-slate-200 bg-slate-100"
                            />
                          </div>
                        )}

                        {/* Warnings, Missing Sections & Technical Issues */}
                        {((selectedLab.aiMissingSections?.length ?? 0) > 0 ||
                          (selectedLab.aiTechnicalIssues?.length ?? 0) > 0) && (
                          <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3.5 space-y-1.5">
                            <p className="font-bold text-amber-900">
                              Diagnostic Flags & Missing Sections
                            </p>
                            {selectedLab.aiMissingSections &&
                              selectedLab.aiMissingSections.length > 0 && (
                                <p className="text-amber-900">
                                  <strong>Missing:</strong>{" "}
                                  {selectedLab.aiMissingSections.join(", ")}
                                </p>
                              )}
                            {selectedLab.aiTechnicalIssues &&
                              selectedLab.aiTechnicalIssues.length > 0 && (
                                <ul className="list-disc pl-4 text-amber-900 space-y-0.5">
                                  {selectedLab.aiTechnicalIssues.map((iss, i) => (
                                    <li key={i}>{iss}</li>
                                  ))}
                                </ul>
                              )}
                          </div>
                        )}

                        {/* Extracted Content with Page References */}
                        <div className="space-y-2.5">
                          <p className="font-bold text-slate-900">
                            Extracted Lab Sections{" "}
                            {selectedLab.extractedData?.pageCount
                              ? `(${selectedLab.extractedData.pageCount} page PDF)`
                              : ""}
                          </p>
                          <div className="grid gap-3 md:grid-cols-2">
                            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 space-y-2">
                              <div className="flex items-center justify-between">
                                <span className="font-bold text-slate-800">Aim</span>
                                {selectedLab.extractedData?.aim?.pageRefs?.length ? (
                                  <Badge variant="slate">
                                    Page {selectedLab.extractedData.aim.pageRefs.join(", ")}
                                  </Badge>
                                ) : null}
                              </div>
                              <p className="text-slate-700 whitespace-pre-wrap">{selectedLab.aim}</p>
                            </div>
                            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 space-y-2">
                              <div className="flex items-center justify-between">
                                <span className="font-bold text-slate-800">Algorithm</span>
                                {selectedLab.extractedData?.algorithm?.pageRefs?.length ? (
                                  <Badge variant="slate">
                                    Page {selectedLab.extractedData.algorithm.pageRefs.join(", ")}
                                  </Badge>
                                ) : null}
                              </div>
                              <p className="text-slate-700 whitespace-pre-wrap">
                                {selectedLab.algorithm}
                              </p>
                            </div>
                          </div>

                          <div className="space-y-1">
                            <div className="flex items-center justify-between">
                              <span className="font-bold text-slate-800">Source Code</span>
                              {selectedLab.extractedData?.code?.pageRefs?.length ? (
                                <Badge variant="slate">
                                  Page {selectedLab.extractedData.code.pageRefs.join(", ")}
                                </Badge>
                              ) : null}
                            </div>
                            <pre className="max-h-56 overflow-auto rounded-xl bg-slate-900 p-3.5 font-mono text-[11px] leading-relaxed text-slate-100">
                              {selectedLab.code}
                            </pre>
                          </div>

                          <div className="grid gap-3 md:grid-cols-2">
                            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 space-y-1">
                              <div className="flex items-center justify-between">
                                <span className="font-bold text-slate-800">Sample Output</span>
                                {selectedLab.extractedData?.output?.pageRefs?.length ? (
                                  <Badge variant="slate">
                                    Page {selectedLab.extractedData.output.pageRefs.join(", ")}
                                  </Badge>
                                ) : null}
                              </div>
                              <p className="font-mono text-[11px] text-slate-700 whitespace-pre-wrap">
                                {selectedLab.output}
                              </p>
                            </div>
                            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 space-y-1">
                              <div className="flex items-center justify-between">
                                <span className="font-bold text-slate-800">Result & Explanation</span>
                                {selectedLab.extractedData?.result?.pageRefs?.length ? (
                                  <Badge variant="slate">
                                    Page {selectedLab.extractedData.result.pageRefs.join(", ")}
                                  </Badge>
                                ) : null}
                              </div>
                              <p className="text-slate-700 whitespace-pre-wrap">
                                {selectedLab.result}
                              </p>
                              {selectedLab.explanation && (
                                <p className="mt-1 border-t border-slate-200 pt-1 text-slate-600">
                                  {selectedLab.explanation}
                                </p>
                              )}
                            </div>
                          </div>
                        </div>

                        {/* Criterion-Wise AI Evaluation Breakdown */}
                        {selectedLab.aiCriterionScores && selectedLab.aiCriterionScores.length > 0 && (
                          <div className="space-y-2">
                            <div className="flex items-center justify-between">
                              <p className="font-bold text-slate-900">
                                Criterion-Wise AI Recommendation (Provisional:{" "}
                                {selectedLab.aiTotalMarks ?? 0} / {selectedLab.maxMarks})
                              </p>
                            </div>
                            <div className="overflow-x-auto rounded-xl border border-slate-200">
                              <table className="w-full text-left text-xs">
                                <thead className="bg-slate-50 text-slate-500">
                                  <tr>
                                    <th className="p-2.5">Criterion</th>
                                    <th className="p-2.5">AI Rec.</th>
                                    <th className="p-2.5">Edit Score</th>
                                    <th className="p-2.5">Rationale & Page Ref</th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                  {selectedLab.aiCriterionScores.map((crit) => (
                                    <tr key={crit.criterionId}>
                                      <td className="p-2.5 font-semibold text-slate-900">
                                        {crit.criterion}
                                        <span className="ml-1 text-slate-400">
                                          (/{crit.maxPoints})
                                        </span>
                                      </td>
                                      <td className="p-2.5 font-bold tabular-nums text-blue-800">
                                        {crit.aiScore}
                                      </td>
                                      <td className="p-2.5">
                                        <Input
                                          type="number"
                                          step="0.5"
                                          min={0}
                                          max={crit.maxPoints}
                                          className="h-7 w-20 text-xs"
                                          value={
                                            labEditCriteria[selectedLab.id]?.[crit.criterionId] ??
                                            String(crit.finalScore ?? crit.aiScore)
                                          }
                                          onChange={(e) =>
                                            setLabEditCriteria((p) => ({
                                              ...p,
                                              [selectedLab.id]: {
                                                ...(p[selectedLab.id] ?? {}),
                                                [crit.criterionId]: e.target.value,
                                              },
                                            }))
                                          }
                                        />
                                      </td>
                                      <td className="p-2.5 text-slate-600">
                                        {crit.rationale}
                                        {crit.pageRefs && crit.pageRefs.length > 0 && (
                                          <span className="ml-1.5 font-mono text-[10px] text-slate-400">
                                            [p.{crit.pageRefs.join(",")}]
                                          </span>
                                        )}
                                      </td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          </div>
                        )}

                        {/* Instructor Actions: Approve AI / Edit Marks / Reject & Manual */}
                        <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-4 space-y-3">
                          <div className="flex items-center justify-between">
                            <p className="font-bold text-slate-900">Instructor Evaluation Decision</p>
                            {selectedLab.teacherDecision && (
                              <Badge variant="teal">Decision: {selectedLab.teacherDecision}</Badge>
                            )}
                          </div>

                          <div className="grid gap-2 sm:grid-cols-12">
                            <Input
                              type="number"
                              step="0.5"
                              min={0}
                              max={selectedLab.maxMarks}
                              placeholder={`Manual / Override Marks (/${selectedLab.maxMarks})`}
                              className="sm:col-span-4 h-9 text-xs bg-white"
                              value={
                                labManualMarks[selectedLab.id] ??
                                (selectedLab.marks !== null
                                  ? String(selectedLab.marks)
                                  : selectedLab.aiTotalMarks !== null
                                  ? String(selectedLab.aiTotalMarks)
                                  : "")
                              }
                              onChange={(e) =>
                                setLabManualMarks((p) => ({
                                  ...p,
                                  [selectedLab.id]: e.target.value,
                                }))
                              }
                            />
                            <Input
                              placeholder="Instructor feedback (or edit AI suggested feedback)..."
                              className="sm:col-span-8 h-9 text-xs bg-white"
                              value={
                                labFeedbackInputs[selectedLab.id] ??
                                selectedLab.feedback ??
                                selectedLab.aiSuggestedFeedback ??
                                ""
                              }
                              onChange={(e) =>
                                setLabFeedbackInputs((p) => ({
                                  ...p,
                                  [selectedLab.id]: e.target.value,
                                }))
                              }
                            />
                          </div>

                          <div className="flex flex-wrap gap-2">
                            <Button
                              size="sm"
                              variant="teal"
                              disabled={
                                selectedLab.aiTotalMarks === null ||
                                selectedLab.aiEvaluationStatus === "MANUAL_REQUIRED" ||
                                (selectedLab.teacherDecision === "APPROVED_AI" &&
                                  selectedLab.status === "GRADED")
                              }
                              onClick={() =>
                                setConfirmState({
                                  title: "Approve AI Recommended Marks",
                                  description: `Finalize ${selectedLab.aiTotalMarks}/${selectedLab.maxMarks} marks for ${selectedLab.student.user.name} (Exp #${selectedLab.experimentNo}) and recalculate their 40-mark internal assessment?`,
                                  confirmLabel: "Approve AI Marks",
                                  variant: "teal",
                                  action: () => handleLabDecision(selectedLab, "APPROVE_AI"),
                                })
                              }
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              Approve AI Marks
                            </Button>

                            <Button
                              size="sm"
                              variant="default"
                              onClick={() => handleLabDecision(selectedLab, "EDIT_AI")}
                            >
                              Edit Marks & Save
                            </Button>

                            <Button
                              size="sm"
                              variant="destructive"
                              onClick={() =>
                                setConfirmState({
                                  title: "Reject AI & Evaluate Manually",
                                  description: `Discard the AI recommendation and record your manual score for ${selectedLab.student.user.name}?`,
                                  confirmLabel: "Save Manual Score",
                                  variant: "destructive",
                                  action: () => handleLabDecision(selectedLab, "REJECT_MANUAL"),
                                })
                              }
                            >
                              Reject AI & Evaluate Manually
                            </Button>
                          </div>
                        </div>

                        {/* Evaluation Audit History */}
                        {selectedLab.evaluationHistory.length > 0 && (
                          <div className="space-y-2">
                            <p className="flex items-center gap-1.5 font-bold text-slate-900">
                              <History className="h-4 w-4 text-slate-600" />
                              Evaluation History
                            </p>
                            <div className="space-y-1.5">
                              {selectedLab.evaluationHistory.map((h) => (
                                <div
                                  key={h.id}
                                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-100 bg-slate-50 px-3 py-2 text-[11px]"
                                >
                                  <div>
                                    <span className="font-bold text-slate-800">{h.action}</span>{" "}
                                    <span className="text-slate-500">by {h.actorName}</span>
                                    {h.notes && (
                                      <p className="text-slate-600 mt-0.5">{h.notes}</p>
                                    )}
                                  </div>
                                  <div className="text-right">
                                    {h.finalMarks !== null && (
                                      <Badge variant="teal">Final: {h.finalMarks}</Badge>
                                    )}
                                    {h.finalMarks === null && h.provisionalMarks !== null && (
                                      <Badge variant="amber">AI: {h.provisionalMarks}</Badge>
                                    )}
                                    <p className="mt-0.5 text-[10px] text-slate-400">
                                      {formatDateTime(h.createdAt)}
                                    </p>
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </CardContent>
                    </Card>
                  )}
                </div>
              )}
            </div>
          )}

          {activeTab === "internals" && (
            <div className="space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle>Internal Assessment Ledger (/40) & Certificates — {subject.code}</CardTitle>
                  <CardDescription>
                    Synchronized breakdown across Assignments, Quizzes, Case Studies, Lab Records, and Attendance
                  </CardDescription>
                </CardHeader>
                <CardContent className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 text-slate-500">
                        <th className="py-2 pr-3">Student</th>
                        <th className="py-2 pr-2">Asgn</th>
                        <th className="py-2 pr-2">Quiz</th>
                        <th className="py-2 pr-2">Case</th>
                        <th className="py-2 pr-2">Lab</th>
                        <th className="py-2 pr-2">Att</th>
                        <th className="py-2 pr-3">Total /40</th>
                        <th className="py-2 pr-3">AR2025 Att %</th>
                        <th className="py-2 text-right">Certificate</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {subject.internalAssessments
                        .filter((ia) =>
                          matchesStudentSearch(ia.student.user.name, ia.student.registerNumber)
                        )
                        .map((ia) => {
                          const cert = data.certificates.find(
                            (c) => c.studentId === ia.studentId && c.subjectId === subject.id
                          );
                          const eligibleForCert =
                            ia.isExamEligible &&
                            ia.attendancePct >= 80 &&
                            (ia.totalMarks / (subject.internalMaxMarks || 40)) * 100 >= 50;
                          return (
                            <tr key={ia.id}>
                              <td className="py-2.5 pr-3">
                                <p className="font-bold text-slate-900">{ia.student.user.name}</p>
                                <p className="font-mono text-[11px] text-slate-500">
                                  {ia.student.registerNumber}
                                </p>
                              </td>
                              <td className="py-2.5 pr-2 tabular-nums">{ia.assignmentMarks}</td>
                              <td className="py-2.5 pr-2 tabular-nums">{ia.quizMarks}</td>
                              <td className="py-2.5 pr-2 tabular-nums">{ia.caseStudyMarks}</td>
                              <td className="py-2.5 pr-2 tabular-nums">{ia.labMarks}</td>
                              <td className="py-2.5 pr-2 tabular-nums">{ia.attendanceMarks}</td>
                              <td className="py-2.5 pr-3 font-extrabold tabular-nums text-blue-800">
                                {ia.totalMarks} / {subject.internalMaxMarks}
                              </td>
                              <td className="py-2.5 pr-3">
                                <Badge variant={ia.isExamEligible ? "teal" : "rose"}>
                                  {ia.attendancePct}%{" "}
                                  {ia.isExamEligible ? "Eligible" : "SA Risk"}
                                </Badge>
                              </td>
                              <td className="py-2.5 text-right">
                                {cert ? (
                                  <div className="inline-flex flex-col items-end">
                                    <Badge variant="teal">
                                      <CheckCircle2 className="mr-1 h-3 w-3" />
                                      {cert.verificationCode}
                                    </Badge>
                                    <span className="mt-0.5 text-[10px] text-slate-500">
                                      Grade {cert.gradeAchieved} • {cert.internalMarks}/{cert.maxMarks}
                                    </span>
                                  </div>
                                ) : (
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    disabled={!eligibleForCert}
                                    title={
                                      eligibleForCert
                                        ? "Issue verified course certificate"
                                        : "Requires >=80% attendance and >=50% internal marks"
                                    }
                                    onClick={() =>
                                      setConfirmState({
                                        title: "Issue Course Completion Certificate",
                                        description: `Generate a unique verifiable certificate for ${ia.student.user.name} in ${subject.code} (${ia.totalMarks}/${subject.internalMaxMarks}, Attendance ${ia.attendancePct}%)?`,
                                        confirmLabel: "Issue Certificate",
                                        variant: "teal",
                                        action: () => executeIssueCertificate(ia.studentId),
                                      })
                                    }
                                  >
                                    {eligibleForCert ? "Issue Cert" : "Ineligible"}
                                  </Button>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                    </tbody>
                  </table>
                </CardContent>
              </Card>
            </div>
          )}

          {activeTab === "risk" && (
            <div className="space-y-6">
              <div className="rounded-xl border border-blue-200 bg-blue-50/80 px-4 py-3 text-xs text-slate-800">
                <ShieldAlert className="mr-1.5 inline h-4 w-4 text-blue-700" />
                <strong>Explainable AI Analytics & Advisory Risk Governance:</strong> Analytics
                summarize observed attendance, submission completion, and assessment score trends.
                AI projections are indicative only—all final academic interventions and grading
                decisions belong strictly to course instructors.
              </div>

              {/* Risk Visualizations */}
              <div className="grid gap-6 lg:grid-cols-12">
                <Card className="lg:col-span-4">
                  <CardHeader>
                    <CardTitle>Risk Classification Summary</CardTitle>
                    <CardDescription>Students grouped by explainable risk level</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <RiskDistributionChart data={riskCounts} />
                  </CardContent>
                </Card>

                <Card className="lg:col-span-4">
                  <CardHeader>
                    <CardTitle>Attendance Analysis vs. 80% Gate</CardTitle>
                    <CardDescription>AR2025 Clause 11.2 threshold monitoring</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <AttendanceBarChart
                      data={subject.internalAssessments.map((ia) => ({
                        name: ia.student.user.name.split(" ")[0],
                        percentage: ia.attendancePct,
                      }))}
                    />
                  </CardContent>
                </Card>

                <Card className="lg:col-span-4">
                  <CardHeader>
                    <CardTitle>Assessment Standing (/40)</CardTitle>
                    <CardDescription>Internal marks vs. attendance across students</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <StudentComparisonChart
                      data={subject.internalAssessments.map((ia) => ({
                        name: ia.student.user.name.split(" ")[0],
                        internalMarks: ia.totalMarks,
                        attendancePct: ia.attendancePct,
                      }))}
                    />
                  </CardContent>
                </Card>
              </div>

              {/* Filter Bar */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5">
                <span className="text-xs font-bold text-slate-700">Filter by Risk Classification:</span>
                <div className="flex gap-1.5">
                  {(["ALL", "HIGH", "MEDIUM", "LOW"] as const).map((lvl) => (
                    <Button
                      key={lvl}
                      size="sm"
                      variant={riskFilter === lvl ? "default" : "outline"}
                      onClick={() => setRiskFilter(lvl)}
                    >
                      {lvl}
                    </Button>
                  ))}
                </div>
              </div>

              {/* Student Risk & Analytics Cards */}
              <div className="grid gap-4 md:grid-cols-2">
                {subject.riskIndicators
                  .filter((ri) => {
                    if (!matchesStudentSearch(ri.student.user.name, ri.student.registerNumber))
                      return false;
                    if (riskFilter !== "ALL" && ri.riskLevel !== riskFilter) return false;
                    return true;
                  })
                  .map((ri) => {
                    const metric = subject.performanceMetrics.find(
                      (m) => m.studentId === ri.studentId
                    );
                    const ia = subject.internalAssessments.find(
                      (x) => x.studentId === ri.studentId
                    );
                    return (
                      <Card key={ri.id}>
                        <CardHeader>
                          <div className="flex items-center justify-between">
                            <CardTitle>{ri.student.user.name}</CardTitle>
                            <Badge
                              variant={
                                ri.riskLevel === "HIGH"
                                  ? "rose"
                                  : ri.riskLevel === "MEDIUM"
                                  ? "amber"
                                  : "teal"
                              }
                            >
                              {ri.riskLevel} RISK
                            </Badge>
                          </div>
                          <CardDescription>
                            {ri.student.registerNumber} • Internal: {ia?.totalMarks ?? 0}/
                            {subject.internalMaxMarks} • Att: {ia?.attendancePct ?? 100}% • Trend:{" "}
                            {metric?.trendDirection ?? "STABLE"} • Indicative Band:{" "}
                            {metric?.predictedBand ?? "—"}
                          </CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-3 text-xs">
                          {metric && (
                            <p className="rounded-lg bg-slate-50 p-2.5 text-slate-700">
                              {metric.summaryText}
                            </p>
                          )}

                          <div>
                            <p className="font-bold text-slate-800">Early Warning Triggers:</p>
                            {Array.isArray(ri.reasons) && ri.reasons.length > 0 ? (
                              <ul className="mt-1 list-disc pl-4 text-slate-600 space-y-0.5">
                                {ri.reasons.map((r, i) => (
                                  <li key={i}>{r}</li>
                                ))}
                              </ul>
                            ) : (
                              <p className="mt-1 text-teal-700">
                                No early-warning triggers detected.
                              </p>
                            )}
                          </div>

                          {ri.recommendedActions && ri.recommendedActions.length > 0 && (
                            <div className="rounded-lg border border-blue-100 bg-blue-50/50 p-2.5">
                              <p className="font-bold text-blue-900">
                                Recommended Support Actions:
                              </p>
                              <ul className="mt-1 list-disc pl-4 text-blue-900 space-y-0.5">
                                {ri.recommendedActions.map((act, i) => (
                                  <li key={i}>{act}</li>
                                ))}
                              </ul>
                            </div>
                          )}

                          <p className="italic text-[11px] text-slate-500">{ri.advisoryNote}</p>

                          <div className="flex gap-2">
                            <Input
                              placeholder="Record instructor's final decision & feedback..."
                              className="h-8 text-xs"
                              value={decisionInputs[ri.id] ?? ri.teacherDecision ?? ""}
                              onChange={(e) =>
                                setDecisionInputs((p) => ({ ...p, [ri.id]: e.target.value }))
                              }
                            />
                            <Button size="sm" onClick={() => saveRiskDecision(ri.id)}>
                              Save Decision
                            </Button>
                          </div>
                        </CardContent>
                      </Card>
                    );
                  })}
              </div>
            </div>
          )}
        </>
      )}
    </AppShell>
  );
}
