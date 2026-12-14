"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Award,
  CalendarCheck,
  CheckCircle2,
  ClipboardList,
  Clock,
  Download,
  FileCode2,
  FileText,
  FolderKanban,
  HelpCircle,
  LayoutDashboard,
  Lock,
  Megaphone,
  ShieldCheck,
  Sparkles,
  Upload,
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
  PerformanceTrendLineChart,
} from "@/components/charts/AcademicCharts";
import { formatDate } from "@/lib/utils";
import type { SessionUser } from "@/types/academic";

interface StudentOverviewData {
  profile: {
    registerNumber: string;
    semester: number;
    section: string;
    department: { code: string; name: string };
  };
  stats: {
    overallAttendancePct: number;
    pendingAssignmentsCount: number;
    upcomingQuizzesCount: number;
    avgInternalMarks: number;
    certificatesCount: number;
  };
  subjects: Array<{ id: string; code: string; name: string; credits: number }>;
  subjectAttendance: Array<{
    subjectId: string;
    code: string;
    name: string;
    attended: number;
    total: number;
    percentage: number;
    ar2025Eligible: boolean;
  }>;
  attendanceHistory: Array<{
    id: string;
    date: string;
    period: number;
    status: string;
    subject: { code: string; name: string };
  }>;
  assignments: Array<{
    id: string;
    title: string;
    description: string;
    maxMarks: number;
    dueDate: string;
    subject: { code: string; name: string };
    submissions: Array<{
      id: string;
      submissionText: string | null;
      fileName: string | null;
      marks: number | null;
      feedback: string | null;
      status: string;
    }>;
  }>;
  quizzes: Array<{
    id: string;
    title: string;
    description: string | null;
    durationMinutes: number;
    maxMarks: number;
    opensAt: string;
    closesAt: string;
    isOpen: boolean;
    isClosed: boolean;
    answersRevealed: boolean;
    subject: { code: string; name: string };
    attempt: {
      id: string;
      score: number;
      maxScore: number;
      submittedAt: string | null;
      answers: Record<string, number>;
    } | null;
    questions: Array<{
      id: string;
      prompt: string;
      options: string[];
      marks: number;
      correctOptionIndex?: number;
      explanation?: string | null;
    }>;
  }>;
  caseStudies: Array<{
    id: string;
    title: string;
    scenario: string;
    maxMarks: number;
    dueDate: string;
    subject: { code: string; name: string };
    rubrics: Array<{ id: string; criterion: string; description: string; maxPoints: number }>;
    submissions: Array<{
      id: string;
      analysisText: string;
      totalScore: number | null;
      feedback: string | null;
      status: string;
    }>;
  }>;
  labRecords: Array<{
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
    submissionType: string;
    extractionStatus: string;
    aiEvaluationStatus: string;
    aiTotalMarks: number | null;
    aiSuggestedFeedback: string | null;
    teacherDecision: string | null;
    marks: number | null;
    maxMarks: number;
    feedback: string | null;
    status: string;
    subject: { code: string; name: string };
  }>;
  internals: Array<{
    id: string;
    assignmentMarks: number;
    quizMarks: number;
    caseStudyMarks: number;
    labMarks: number;
    attendanceMarks: number;
    totalMarks: number;
    attendancePct: number;
    isExamEligible: boolean;
    subject: { code: string; name: string; internalMaxMarks: number };
  }>;
  analytics: Array<{
    id: string;
    summaryText: string;
    trendDirection: string;
    predictedBand: string | null;
    subject: { code: string; name: string };
  }>;
  risks: Array<{
    id: string;
    riskLevel: "LOW" | "MEDIUM" | "HIGH";
    reasons: string[];
    advisoryNote: string;
    teacherDecision: string | null;
    subject: { code: string; name: string };
  }>;
  certificates: Array<{
    id: string;
    verificationCode: string;
    title: string;
    gradeAchieved: string;
    internalMarks: number;
    maxMarks: number;
    attendancePct: number;
    scoreSummary: string;
    issuedAt: string;
    student?: {
      registerNumber: string;
      user: { name: string };
      department: { name: string };
    };
  }>;
  announcements: Array<{
    id: string;
    title: string;
    content: string;
    scope: string;
    createdAt: string;
    author: { name: string; role: string };
    subject?: { code: string } | null;
  }>;
}

export function StudentDashboard({ session }: { session: SessionUser }) {
  const [activeTab, setActiveTab] = useState("overview");
  const [data, setData] = useState<StudentOverviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const { feedback, showFeedback, clearFeedback } = useActionFeedback(activeTab);

  // Assignment submission state
  const [asgnDrafts, setAsgnDrafts] = useState<
    Record<string, { text: string; fileName: string; fileSize: number }>
  >({});

  // Quiz taking state + confirm
  const [activeQuizId, setActiveQuizId] = useState<string | null>(null);
  const [quizAnswers, setQuizAnswers] = useState<Record<string, number>>({});
  const [quizSecondsLeft, setQuizSecondsLeft] = useState<number>(0);
  const [confirmQuizId, setConfirmQuizId] = useState<string | null>(null);

  // Case study submission state
  const [csDrafts, setCsDrafts] = useState<Record<string, string>>({});

  // Lab submission mode (PDF Upload vs Digital Form)
  const [labMode, setLabMode] = useState<"PDF" | "FORM">("PDF");
  const [pdfUploadForm, setPdfUploadForm] = useState({
    subjectId: "",
    experimentNo: "2",
    experimentDate: new Date().toISOString().slice(0, 10),
    topic: "",
  });
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [uploadProgress, setUploadProgress] = useState<number>(0);
  const [uploadingPdf, setUploadingPdf] = useState(false);

  const [labForm, setLabForm] = useState({
    subjectId: "",
    experimentNo: "2",
    experimentDate: new Date().toISOString().slice(0, 10),
    topic: "",
    aim: "",
    algorithm: "",
    code: "",
    output: "",
    result: "",
    explanation: "",
    fileName: "",
    fileSize: 0,
  });

  // Live Certificate verification check
  const [verifiedMap, setVerifiedMap] = useState<Record<string, string>>({});

  const loadData = useCallback(async () => {
    try {
      const res = await fetch("/api/student/overview", { cache: "no-store" });
      if (res.ok) {
        const json: StudentOverviewData = await res.json();
        setData(json);
        if (json.subjects[0]) {
          setLabForm((p) => ({ ...p, subjectId: p.subjectId || json.subjects[0].id }));
          setPdfUploadForm((p) => ({ ...p, subjectId: p.subjectId || json.subjects[0].id }));
        }
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/student/overview", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((json: StudentOverviewData | null) => {
        if (!active || !json) return;
        setData(json);
        if (json.subjects[0]) {
          setLabForm((p) => ({ ...p, subjectId: p.subjectId || json.subjects[0].id }));
          setPdfUploadForm((p) => ({ ...p, subjectId: p.subjectId || json.subjects[0].id }));
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  // Live Quiz Timer
  useEffect(() => {
    if (!activeQuizId || quizSecondsLeft <= 0) return;
    const timer = setInterval(() => {
      setQuizSecondsLeft((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [activeQuizId, quizSecondsLeft]);

  const navItems: NavItem[] = [
    { id: "overview", label: "Academic Overview", icon: <LayoutDashboard className="h-4 w-4" /> },
    { id: "attendance", label: "Attendance (AR2025)", icon: <CalendarCheck className="h-4 w-4" /> },
    {
      id: "assignments",
      label: "Assignments",
      icon: <ClipboardList className="h-4 w-4" />,
      badge: data?.stats.pendingAssignmentsCount,
    },
    {
      id: "quizzes",
      label: "Online Quizzes",
      icon: <HelpCircle className="h-4 w-4" />,
      badge: data?.stats.upcomingQuizzesCount,
    },
    { id: "casestudies", label: "Case Studies", icon: <FolderKanban className="h-4 w-4" /> },
    { id: "labs", label: "Digital Lab Records", icon: <FileCode2 className="h-4 w-4" /> },
    { id: "certificates", label: "Marks (/40) & Certificates", icon: <Award className="h-4 w-4" /> },
    { id: "announcements", label: "Announcements", icon: <Megaphone className="h-4 w-4" /> },
  ];

  async function submitAssignment(assignmentId: string) {
    const draft = asgnDrafts[assignmentId];
    if (!draft?.text?.trim()) {
      showFeedback("err", "Please enter your assignment notes before submitting.");
      return;
    }
    clearFeedback();
    const res = await fetch("/api/student/assignments/submit", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        assignmentId,
        submissionText: draft.text,
        fileName: draft.fileName || null,
        fileSize: draft.fileSize || null,
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      showFeedback("err", json.error ?? "Failed to submit assignment");
      return;
    }
    showFeedback("ok", "Assignment submitted successfully.");
    loadData();
  }

  async function submitQuiz(quizId: string) {
    clearFeedback();
    const res = await fetch(`/api/student/quizzes/${quizId}/attempt`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ answers: quizAnswers }),
    });
    const json = await res.json();
    if (!res.ok) {
      showFeedback("err", json.error ?? "Quiz submission failed");
      return;
    }
    setActiveQuizId(null);
    setConfirmQuizId(null);
    showFeedback(
      "ok",
      `Quiz submitted! Score: ${json.attempt.score}/${json.attempt.maxScore}. Answer key unlocks after quiz closure.`
    );
    loadData();
  }

  async function submitCaseStudy(caseStudyId: string) {
    const text = csDrafts[caseStudyId];
    if (!text?.trim()) {
      showFeedback("err", "Please write your case study analysis before submitting.");
      return;
    }
    clearFeedback();
    const res = await fetch("/api/student/case-studies/submit", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ caseStudyId, analysisText: text }),
    });
    const json = await res.json();
    if (!res.ok) {
      showFeedback("err", json.error ?? "Submission failed");
      return;
    }
    showFeedback("ok", "Case study analysis submitted.");
    loadData();
  }

  function handlePdfLabUpload(e: React.FormEvent) {
    e.preventDefault();
    if (!pdfFile) {
      showFeedback("err", "Please select a PDF file to upload.");
      return;
    }
    if (!pdfFile.name.toLowerCase().endsWith(".pdf")) {
      showFeedback("err", "Only PDF (.pdf) files are accepted.");
      return;
    }
    if (pdfFile.size > 10 * 1024 * 1024) {
      showFeedback("err", "PDF file size must be 10 MB or less.");
      return;
    }

    clearFeedback();
    setUploadingPdf(true);
    setUploadProgress(15);

    const fd = new FormData();
    fd.append("file", pdfFile);
    fd.append("subjectId", pdfUploadForm.subjectId);
    fd.append("experimentNo", pdfUploadForm.experimentNo);
    fd.append("experimentDate", pdfUploadForm.experimentDate);
    if (pdfUploadForm.topic.trim()) fd.append("topic", pdfUploadForm.topic.trim());

    const xhr = new XMLHttpRequest();
    xhr.open("POST", "/api/student/labs/upload");
    xhr.upload.onprogress = (evt) => {
      if (evt.lengthComputable) {
        setUploadProgress(Math.min(85, Math.round((evt.loaded / evt.total) * 85)));
      }
    };
    xhr.onload = () => {
      setUploadingPdf(false);
      setUploadProgress(100);
      try {
        const json = JSON.parse(xhr.responseText);
        if (xhr.status >= 200 && xhr.status < 300) {
          showFeedback(
            "ok",
            `PDF uploaded and analyzed! Provisional AI recommendation: ${json.evaluation.totalMarks}/${json.evaluation.maxMarks} (pending instructor approval).`
          );
          setPdfFile(null);
          setPdfUploadForm((p) => ({ ...p, topic: "" }));
          loadData();
        } else {
          showFeedback("err", json.error ?? "Failed to upload PDF lab record.");
        }
      } catch {
        showFeedback("err", "Unexpected server response during PDF upload.");
      }
    };
    xhr.onerror = () => {
      setUploadingPdf(false);
      setUploadProgress(0);
      showFeedback("err", "Network error while uploading PDF.");
    };
    xhr.send(fd);
  }

  async function submitLabRecord(e: React.FormEvent) {
    e.preventDefault();
    clearFeedback();
    const res = await fetch("/api/student/labs", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...labForm,
        experimentNo: Number(labForm.experimentNo),
        fileName: labForm.fileName || null,
        fileSize: labForm.fileSize || null,
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      showFeedback("err", json.error ?? "Failed to submit lab record");
      return;
    }
    showFeedback(
      "ok",
      `Lab Experiment #${labForm.experimentNo} submitted. Provisional AI review queued for your instructor.`
    );
    setLabForm({
      ...labForm,
      topic: "",
      aim: "",
      algorithm: "",
      code: "",
      output: "",
      result: "",
      explanation: "",
      fileName: "",
      fileSize: 0,
    });
    loadData();
  }

  async function verifyCertLive(code: string) {
    const res = await fetch(`/api/certificates/verify?code=${encodeURIComponent(code)}`);
    const json = await res.json();
    if (res.ok && json.valid) {
      setVerifiedMap((p) => ({
        ...p,
        [code]: `Verified Live • ${json.certificate.scoreSummary} • Grade ${json.certificate.gradeAchieved}`,
      }));
      showFeedback("ok", `Certificate ${code} verified against live database.`);
    } else {
      showFeedback("err", json.error ?? "Verification failed.");
    }
  }

  function downloadPrintableCertificate(cert: StudentOverviewData["certificates"][number]) {
    const studentName = cert.student?.user.name ?? session.name;
    const regNo = cert.student?.registerNumber ?? data?.profile.registerNumber ?? "";
    const deptName = cert.student?.department.name ?? data?.profile.department.name ?? "";
    const html = `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<title>Certificate - ${cert.verificationCode}</title>
<style>
  body { font-family: 'Segoe UI', Arial, sans-serif; background: #f8fafc; padding: 40px; color: #0f172a; }
  .cert { max-width: 820px; margin: 0 auto; background: #fff; border: 8px double #0f172a; padding: 48px; border-radius: 12px; }
  .brand { color: #0d9488; font-weight: 800; font-size: 14px; letter-spacing: 2px; text-transform: uppercase; }
  h1 { font-size: 30px; margin: 12px 0 6px; color: #0f172a; }
  .sub { color: #475569; font-size: 14px; margin-bottom: 28px; }
  .name { font-size: 26px; font-weight: 800; color: #1d4ed8; margin: 12px 0; }
  .meta { background: #f1f5f9; padding: 16px 20px; border-radius: 8px; margin: 24px 0; font-size: 14px; line-height: 1.7; }
  .footer { display: flex; justify-content: space-between; margin-top: 36px; font-size: 12px; color: #475569; border-top: 1px solid #e2e8f0; padding-top: 16px; }
  .code { font-family: monospace; font-weight: 700; color: #0f172a; }
</style>
</head>
<body>
  <div class="cert">
    <div class="brand">AssessFlowAI • Academic Regulations 2025</div>
    <h1>Certificate of Course Completion</h1>
    <div class="sub">From Performance to Potential — Official Continuous Assessment Credential</div>
    <p>This certifies that</p>
    <div class="name">${studentName}</div>
    <p>Register Number: <strong>${regNo}</strong> • Department of <strong>${deptName}</strong></p>
    <div class="meta">
      <div><strong>Course:</strong> ${cert.title}</div>
      <div><strong>Grade Achieved:</strong> ${cert.gradeAchieved}</div>
      <div><strong>Continuous Assessment Record:</strong> ${cert.scoreSummary}</div>
      <div><strong>Issued Date:</strong> ${formatDate(cert.issuedAt)}</div>
    </div>
    <div class="footer">
      <div>Verification ID: <span class="code">${cert.verificationCode}</span></div>
      <div>Authorized by Course Instructor & AssessFlowAI</div>
    </div>
  </div>
</body>
</html>`;
    const blob = new Blob([html], { type: "text/html;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${cert.verificationCode}.html`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const recentFeedbackItems = data
    ? [
        ...data.assignments
          .filter((a) => a.submissions[0]?.feedback)
          .map((a) => ({
            id: a.id,
            course: a.subject.code,
            title: a.title,
            score: `${a.submissions[0].marks}/${a.maxMarks}`,
            feedback: a.submissions[0].feedback!,
          })),
        ...data.labRecords
          .filter((l) => l.feedback)
          .map((l) => ({
            id: l.id,
            course: l.subject.code,
            title: `Lab Exp #${l.experimentNo}: ${l.topic}`,
            score: l.marks !== null ? `${l.marks}/${l.maxMarks}` : "Reviewed",
            feedback: l.feedback!,
          })),
      ].slice(0, 5)
    : [];

  return (
    <AppShell
      userName={session.name}
      userEmail={session.email}
      userRole={session.role}
      subtitle={
        data
          ? `${data.profile.registerNumber} • ${data.profile.department.code} Sem ${data.profile.semester}`
          : "Student Portal"
      }
      navItems={navItems}
      activeTab={activeTab}
      onTabChange={setActiveTab}
    >
      <ActionFeedbackBanner feedback={feedback} onDismiss={clearFeedback} />

      <ConfirmDialog
        open={Boolean(confirmQuizId)}
        title="Submit Timed Quiz"
        description="Once submitted, your answers are locked and scored automatically. Correct answers will be revealed after the quiz closing deadline."
        confirmLabel="Submit Quiz"
        variant="teal"
        onCancel={() => setConfirmQuizId(null)}
        onConfirm={() => confirmQuizId && submitQuiz(confirmQuizId)}
      />

      {loading || !data ? (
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
                  {
                    label: "Overall Attendance",
                    value: `${data.stats.overallAttendancePct}%`,
                    hint:
                      data.stats.overallAttendancePct >= 80
                        ? "Meets AR2025 80% gate"
                        : "Below 80% AR2025 gate",
                    cls:
                      data.stats.overallAttendancePct >= 80
                        ? "text-teal-700"
                        : data.stats.overallAttendancePct >= 75
                        ? "text-amber-700"
                        : "text-rose-600",
                  },
                  {
                    label: "Avg Internal Marks",
                    value: `${data.stats.avgInternalMarks} / 40`,
                    hint: "Across enrolled subjects",
                    cls: "text-blue-700",
                  },
                  {
                    label: "Pending Assignments",
                    value: data.stats.pendingAssignmentsCount,
                    hint: `${data.stats.upcomingQuizzesCount} live quiz(zes) open`,
                    cls:
                      data.stats.pendingAssignmentsCount === 0
                        ? "text-teal-700"
                        : "text-amber-700",
                  },
                  {
                    label: "Certificates Earned",
                    value: data.stats.certificatesCount,
                    hint: "Verifiable academic credentials",
                    cls: "text-indigo-700",
                  },
                ].map((k) => (
                  <Card key={k.label}>
                    <CardContent className="p-5">
                      <p className="text-xs font-semibold text-slate-500">{k.label}</p>
                      <p className={`mt-2 text-3xl font-extrabold tabular-nums ${k.cls}`}>
                        {k.value}
                      </p>
                      <p className="mt-1 text-[11px] text-slate-500">{k.hint}</p>
                    </CardContent>
                  </Card>
                ))}
              </div>

              {/* Subject-Wise Progress Bars */}
              <div className="grid gap-4 md:grid-cols-3">
                {data.internals.map((ia) => {
                  const maxM = ia.subject.internalMaxMarks || 40;
                  const marksPct = Math.min(100, Math.round((ia.totalMarks / maxM) * 100));
                  const attColor =
                    ia.attendancePct >= 80
                      ? "bg-teal-600"
                      : ia.attendancePct >= 75
                      ? "bg-amber-500"
                      : "bg-rose-600";
                  const marksColor =
                    marksPct >= 70
                      ? "bg-blue-700"
                      : marksPct >= 50
                      ? "bg-amber-500"
                      : "bg-rose-600";
                  return (
                    <Card key={ia.id}>
                      <CardHeader className="pb-2">
                        <div className="flex items-center justify-between">
                          <span className="font-mono text-xs font-bold text-blue-800">
                            {ia.subject.code}
                          </span>
                          <Badge variant={ia.isExamEligible ? "teal" : "rose"}>
                            {ia.isExamEligible ? "Eligible" : "Attendance Alert"}
                          </Badge>
                        </div>
                        <CardTitle className="text-sm">{ia.subject.name}</CardTitle>
                      </CardHeader>
                      <CardContent className="space-y-3 text-xs">
                        <div>
                          <div className="mb-1 flex justify-between font-semibold">
                            <span className="text-slate-600">Attendance</span>
                            <span className="tabular-nums">{ia.attendancePct}%</span>
                          </div>
                          <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                            <div
                              className={`h-full rounded-full ${attColor}`}
                              style={{ width: `${Math.min(100, ia.attendancePct)}%` }}
                            />
                          </div>
                        </div>
                        <div>
                          <div className="mb-1 flex justify-between font-semibold">
                            <span className="text-slate-600">Internal Assessment</span>
                            <span className="tabular-nums">
                              {ia.totalMarks} / {maxM}
                            </span>
                          </div>
                          <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                            <div
                              className={`h-full rounded-full ${marksColor}`}
                              style={{ width: `${marksPct}%` }}
                            />
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>

              <div className="grid gap-6 lg:grid-cols-12">
                <Card className="lg:col-span-6">
                  <CardHeader>
                    <CardTitle>Subject-Wise Attendance vs. AR2025 80% Gate</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <AttendanceBarChart
                      data={data.subjectAttendance.map((s) => ({
                        name: s.code,
                        percentage: s.percentage,
                      }))}
                    />
                  </CardContent>
                </Card>

                <Card className="lg:col-span-6">
                  <CardHeader>
                    <CardTitle>Internal Marks Breakdown (/40)</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <InternalMarksStackedChart
                      data={data.internals.map((i) => ({
                        subject: i.subject.code,
                        assignments: i.assignmentMarks,
                        quizzes: i.quizMarks,
                        caseStudy: i.caseStudyMarks,
                        lab: i.labMarks,
                        attendance: i.attendanceMarks,
                      }))}
                    />
                  </CardContent>
                </Card>
              </div>

              <div className="grid gap-6 lg:grid-cols-12">
                <Card className="lg:col-span-6">
                  <CardHeader>
                    <CardTitle>Academic Progress Trend</CardTitle>
                    <CardDescription>Course-wise internal score % vs. attendance %</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <PerformanceTrendLineChart
                      data={data.internals.map((i) => ({
                        label: i.subject.code,
                        scorePct: Math.round(
                          (i.totalMarks / (i.subject.internalMaxMarks || 40)) * 100
                        ),
                        attendancePct: i.attendancePct,
                      }))}
                    />
                  </CardContent>
                </Card>

                <Card className="lg:col-span-6">
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Sparkles className="h-4 w-4 text-blue-700" />
                      AI-Supported Trend Guidance & Instructor Feedback
                    </CardTitle>
                    <CardDescription>
                      Indicative performance insights—final evaluations belong to instructors
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-3 text-xs">
                    {data.analytics.map((a) => (
                      <div key={a.id} className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                        <div className="flex items-center justify-between">
                          <span className="font-mono font-bold text-blue-800">{a.subject.code}</span>
                          <div className="flex gap-1.5">
                            <Badge variant="slate">{a.trendDirection}</Badge>
                            {a.predictedBand && (
                              <Badge variant="teal">Indicative: {a.predictedBand}</Badge>
                            )}
                          </div>
                        </div>
                        <p className="mt-1.5 text-slate-700">{a.summaryText}</p>
                      </div>
                    ))}
                    {recentFeedbackItems.length > 0 && (
                      <div className="pt-1 space-y-1.5">
                        <p className="font-bold text-slate-800">Recent Instructor Feedback:</p>
                        {recentFeedbackItems.map((fb) => (
                          <div
                            key={fb.id}
                            className="rounded-lg border border-teal-100 bg-teal-50/50 px-3 py-2"
                          >
                            <div className="flex justify-between font-semibold text-teal-900">
                              <span>
                                {fb.course} • {fb.title}
                              </span>
                              <span>{fb.score}</span>
                            </div>
                            <p className="mt-0.5 text-slate-700">{fb.feedback}</p>
                          </div>
                        ))}
                      </div>
                    )}
                  </CardContent>
                </Card>
              </div>
            </div>
          )}

          {activeTab === "attendance" && (
            <div className="space-y-6">
              <div className="grid gap-4 md:grid-cols-3">
                {data.subjectAttendance.map((s) => (
                  <Card key={s.subjectId}>
                    <CardHeader>
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-xs font-bold text-blue-800">{s.code}</span>
                        <Badge variant={s.ar2025Eligible ? "teal" : "rose"}>
                          {s.ar2025Eligible ? "AR2025 Eligible" : "Below 80%"}
                        </Badge>
                      </div>
                      <CardTitle>{s.name}</CardTitle>
                      <CardDescription>
                        Attended {s.attended} / {s.total} sessions
                      </CardDescription>
                    </CardHeader>
                    <CardContent>
                      <p className="text-2xl font-extrabold tabular-nums text-slate-900">
                        {s.percentage}%
                      </p>
                    </CardContent>
                  </Card>
                ))}
              </div>

              <Card>
                <CardHeader>
                  <CardTitle>Recent Attendance Log</CardTitle>
                </CardHeader>
                <CardContent className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 text-slate-500">
                        <th className="py-2 pr-3">Date</th>
                        <th className="py-2 pr-3">Subject</th>
                        <th className="py-2 pr-3">Period</th>
                        <th className="py-2">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {data.attendanceHistory.map((row) => (
                        <tr key={row.id}>
                          <td className="py-2 pr-3">{formatDate(row.date)}</td>
                          <td className="py-2 pr-3 font-semibold">{row.subject.code}</td>
                          <td className="py-2 pr-3">Period {row.period}</td>
                          <td className="py-2">
                            <Badge variant={row.status === "ABSENT" ? "rose" : "teal"}>
                              {row.status}
                            </Badge>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </CardContent>
              </Card>
            </div>
          )}

          {activeTab === "assignments" && (
            <div className="space-y-4">
              {data.assignments.map((a) => {
                const sub = a.submissions[0];
                const draft = asgnDrafts[a.id] ?? { text: "", fileName: "", fileSize: 0 };
                return (
                  <Card key={a.id}>
                    <CardHeader>
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <span className="font-mono text-xs font-bold text-blue-800">
                            {a.subject.code}
                          </span>
                          <CardTitle>{a.title}</CardTitle>
                        </div>
                        <Badge
                          variant={sub?.status === "GRADED" ? "teal" : sub ? "default" : "amber"}
                        >
                          {sub?.status === "GRADED"
                            ? `Graded: ${sub.marks}/${a.maxMarks}`
                            : sub
                            ? sub.status
                            : "Pending"}
                        </Badge>
                      </div>
                      <CardDescription>
                        {a.description} • Due {formatDate(a.dueDate)}
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-3 text-xs">
                      {sub ? (
                        <div className="rounded-lg bg-slate-50 p-3 space-y-1.5">
                          <p>
                            <strong>Your Submission:</strong> {sub.submissionText}
                          </p>
                          {sub.fileName && (
                            <p className="font-mono text-blue-700">File: {sub.fileName}</p>
                          )}
                          {sub.feedback && (
                            <p className="text-teal-800">
                              <strong>Teacher Feedback:</strong> {sub.feedback}
                            </p>
                          )}
                        </div>
                      ) : (
                        <div className="space-y-2">
                          <Textarea
                            placeholder="Write your solution summary or methodology notes..."
                            value={draft.text}
                            onChange={(e) =>
                              setAsgnDrafts((p) => ({
                                ...p,
                                [a.id]: { ...draft, text: e.target.value },
                              }))
                            }
                          />
                          <div className="flex flex-wrap items-center gap-3">
                            <input
                              type="file"
                              accept=".pdf,.doc,.docx,.txt,.png,.jpg,.jpeg"
                              className="text-xs text-slate-600"
                              onChange={(e) => {
                                const file = e.target.files?.[0];
                                if (file) {
                                  setAsgnDrafts((p) => ({
                                    ...p,
                                    [a.id]: { ...draft, fileName: file.name, fileSize: file.size },
                                  }));
                                }
                              }}
                            />
                            <Button size="sm" onClick={() => submitAssignment(a.id)}>
                              Submit Assignment
                            </Button>
                          </div>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}

          {activeTab === "quizzes" && (
            <div className="space-y-4">
              {data.quizzes.map((q) => {
                const taking = activeQuizId === q.id;
                return (
                  <Card key={q.id}>
                    <CardHeader>
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <span className="font-mono text-xs font-bold text-blue-800">
                            {q.subject.code}
                          </span>
                          <CardTitle>{q.title}</CardTitle>
                        </div>
                        <div className="flex items-center gap-2">
                          {taking && (
                            <Badge variant="amber">
                              <Clock className="mr-1 h-3 w-3" />
                              {Math.floor(quizSecondsLeft / 60)}:
                              {String(quizSecondsLeft % 60).padStart(2, "0")}
                            </Badge>
                          )}
                          <Badge variant={q.attempt ? "teal" : q.isOpen ? "default" : "slate"}>
                            {q.attempt
                              ? `Scored ${q.attempt.score}/${q.attempt.maxScore}`
                              : q.isOpen
                              ? "Live Now"
                              : "Closed"}
                          </Badge>
                        </div>
                      </div>
                      <CardDescription>
                        {q.durationMinutes} min • Closes {formatDate(q.closesAt)}
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4 text-xs">
                      {!q.answersRevealed && (
                        <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-slate-600">
                          <Lock className="h-3.5 w-3.5 text-slate-500" />
                          Correct answers are securely withheld until the quiz closes.
                        </div>
                      )}

                      {!q.attempt && q.isOpen && !taking && (
                        <Button
                          onClick={() => {
                            setActiveQuizId(q.id);
                            setQuizAnswers({});
                            setQuizSecondsLeft(q.durationMinutes * 60);
                          }}
                        >
                          Start Timed Quiz
                        </Button>
                      )}

                      {(taking || q.answersRevealed) && (
                        <div className="space-y-3">
                          {q.questions.map((ques, qi) => (
                            <div
                              key={ques.id}
                              className="rounded-lg border border-slate-200 p-3 space-y-2"
                            >
                              <p className="font-bold text-slate-900">
                                Q{qi + 1}. {ques.prompt} ({ques.marks} marks)
                              </p>
                              <div className="grid gap-1.5 sm:grid-cols-2">
                                {ques.options.map((opt, oi) => {
                                  const selected = taking
                                    ? quizAnswers[ques.id] === oi
                                    : q.attempt?.answers?.[ques.id] === oi;
                                  const isCorrect =
                                    q.answersRevealed && ques.correctOptionIndex === oi;
                                  return (
                                    <button
                                      key={oi}
                                      type="button"
                                      disabled={!taking}
                                      onClick={() =>
                                        setQuizAnswers((p) => ({ ...p, [ques.id]: oi }))
                                      }
                                      className={`rounded-lg border px-3 py-2 text-left transition ${
                                        isCorrect
                                          ? "border-teal-500 bg-teal-50 font-bold text-teal-900"
                                          : selected
                                          ? "border-blue-600 bg-blue-50 font-semibold text-blue-900"
                                          : "border-slate-200 bg-white"
                                      }`}
                                    >
                                      {opt}
                                    </button>
                                  );
                                })}
                              </div>
                              {q.answersRevealed && ques.explanation && (
                                <p className="text-[11px] text-teal-800">
                                  <strong>Explanation:</strong> {ques.explanation}
                                </p>
                              )}
                            </div>
                          ))}
                          {taking && (
                            <Button onClick={() => setConfirmQuizId(q.id)} variant="teal">
                              Submit Quiz Answers
                            </Button>
                          )}
                        </div>
                      )}
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}

          {activeTab === "casestudies" && (
            <div className="space-y-4">
              {data.caseStudies.map((cs) => {
                const sub = cs.submissions[0];
                return (
                  <Card key={cs.id}>
                    <CardHeader>
                      <div className="flex items-center justify-between">
                        <CardTitle>
                          {cs.subject.code} — {cs.title}
                        </CardTitle>
                        <Badge variant={sub?.status === "GRADED" ? "teal" : "amber"}>
                          {sub?.totalScore !== null && sub?.totalScore !== undefined
                            ? `${sub.totalScore}/${cs.maxMarks}`
                            : sub?.status ?? "Pending"}
                        </Badge>
                      </div>
                      <CardDescription>{cs.scenario}</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-3 text-xs">
                      <div className="flex flex-wrap gap-2">
                        {cs.rubrics.map((r) => (
                          <Badge key={r.id} variant="slate">
                            {r.criterion}: {r.maxPoints} pts
                          </Badge>
                        ))}
                      </div>
                      {sub ? (
                        <div className="rounded-lg bg-slate-50 p-3 space-y-1">
                          <p>{sub.analysisText}</p>
                          {sub.feedback && (
                            <p className="text-teal-800">
                              <strong>Feedback:</strong> {sub.feedback}
                            </p>
                          )}
                        </div>
                      ) : (
                        <div className="space-y-2">
                          <Textarea
                            placeholder="Write your architecture & rubric-aligned case analysis..."
                            value={csDrafts[cs.id] ?? ""}
                            onChange={(e) =>
                              setCsDrafts((p) => ({ ...p, [cs.id]: e.target.value }))
                            }
                          />
                          <Button size="sm" onClick={() => submitCaseStudy(cs.id)}>
                            Submit Case Study
                          </Button>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}

          {activeTab === "labs" && (
            <div className="grid gap-6 lg:grid-cols-12">
              <Card className="lg:col-span-5 h-fit">
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <CardTitle>Submit Digital Lab Record</CardTitle>
                    <div className="flex rounded-lg border border-slate-200 p-0.5">
                      <button
                        type="button"
                        onClick={() => setLabMode("PDF")}
                        className={`rounded-md px-2.5 py-1 text-[11px] font-bold cursor-pointer ${
                          labMode === "PDF"
                            ? "bg-blue-700 text-white"
                            : "text-slate-600 hover:bg-slate-50"
                        }`}
                      >
                        Upload PDF (AI)
                      </button>
                      <button
                        type="button"
                        onClick={() => setLabMode("FORM")}
                        className={`rounded-md px-2.5 py-1 text-[11px] font-bold cursor-pointer ${
                          labMode === "FORM"
                            ? "bg-blue-700 text-white"
                            : "text-slate-600 hover:bg-slate-50"
                        }`}
                      >
                        Structured Form
                      </button>
                    </div>
                  </div>
                  <CardDescription>
                    {labMode === "PDF"
                      ? "Upload a completed PDF lab record for automatic section extraction and provisional rubric analysis."
                      : "Enter Experiment #, Date, Topic, Aim, Algorithm, Source Code, Sample Output, and Result."}
                  </CardDescription>
                </CardHeader>

                <CardContent>
                  {labMode === "PDF" ? (
                    <form onSubmit={handlePdfLabUpload} className="space-y-3">
                      <Select
                        value={pdfUploadForm.subjectId}
                        onChange={(e) =>
                          setPdfUploadForm({ ...pdfUploadForm, subjectId: e.target.value })
                        }
                      >
                        {data.subjects.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.code} — {s.name}
                          </option>
                        ))}
                      </Select>
                      <div className="grid grid-cols-2 gap-2">
                        <Input
                          type="number"
                          min={1}
                          placeholder="Exp #"
                          value={pdfUploadForm.experimentNo}
                          onChange={(e) =>
                            setPdfUploadForm({ ...pdfUploadForm, experimentNo: e.target.value })
                          }
                        />
                        <Input
                          type="date"
                          value={pdfUploadForm.experimentDate}
                          onChange={(e) =>
                            setPdfUploadForm({ ...pdfUploadForm, experimentDate: e.target.value })
                          }
                        />
                      </div>
                      <Input
                        placeholder="Experiment Topic (optional — auto-extracted if in PDF)"
                        value={pdfUploadForm.topic}
                        onChange={(e) =>
                          setPdfUploadForm({ ...pdfUploadForm, topic: e.target.value })
                        }
                      />

                      <label className="flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-slate-50/70 p-5 text-center hover:border-blue-500 cursor-pointer">
                        <Upload className="h-6 w-6 text-blue-700" />
                        <span className="mt-2 text-xs font-bold text-slate-800">
                          {pdfFile ? pdfFile.name : "Choose PDF Lab Record (.pdf, max 10 MB)"}
                        </span>
                        <span className="mt-0.5 text-[11px] text-slate-500">
                          {pdfFile
                            ? `${(pdfFile.size / 1024).toFixed(1)} KB ready`
                            : "Digital or scanned PDFs supported"}
                        </span>
                        <input
                          type="file"
                          accept=".pdf,application/pdf"
                          className="hidden"
                          onChange={(e) => setPdfFile(e.target.files?.[0] ?? null)}
                        />
                      </label>

                      {uploadingPdf && (
                        <div className="space-y-1">
                          <div className="flex justify-between text-[11px] font-semibold text-blue-800">
                            <span>Uploading & Analyzing PDF...</span>
                            <span>{uploadProgress}%</span>
                          </div>
                          <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200">
                            <div
                              className="h-full bg-blue-700 transition-all"
                              style={{ width: `${uploadProgress}%` }}
                            />
                          </div>
                        </div>
                      )}

                      <p className="text-[11px] text-slate-500">
                        AI-generated marks are provisional recommendations; final grades are
                        approved by your course instructor.
                      </p>

                      <Button type="submit" disabled={uploadingPdf} className="w-full">
                        <FileText className="h-4 w-4" />
                        {uploadingPdf ? "Processing PDF..." : "Upload & Run AI Evaluation"}
                      </Button>
                    </form>
                  ) : (
                    <form onSubmit={submitLabRecord} className="space-y-2.5">
                      <Select
                        value={labForm.subjectId}
                        onChange={(e) => setLabForm({ ...labForm, subjectId: e.target.value })}
                      >
                        {data.subjects.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.code} — {s.name}
                          </option>
                        ))}
                      </Select>
                      <div className="grid grid-cols-2 gap-2">
                        <Input
                          type="number"
                          min={1}
                          placeholder="Exp #"
                          value={labForm.experimentNo}
                          onChange={(e) => setLabForm({ ...labForm, experimentNo: e.target.value })}
                        />
                        <Input
                          type="date"
                          value={labForm.experimentDate}
                          onChange={(e) =>
                            setLabForm({ ...labForm, experimentDate: e.target.value })
                          }
                        />
                      </div>
                      <Input
                        required
                        placeholder="Topic"
                        value={labForm.topic}
                        onChange={(e) => setLabForm({ ...labForm, topic: e.target.value })}
                      />
                      <Input
                        required
                        placeholder="Aim"
                        value={labForm.aim}
                        onChange={(e) => setLabForm({ ...labForm, aim: e.target.value })}
                      />
                      <Textarea
                        required
                        placeholder="Algorithm steps..."
                        value={labForm.algorithm}
                        onChange={(e) => setLabForm({ ...labForm, algorithm: e.target.value })}
                      />
                      <Textarea
                        required
                        className="font-mono text-xs"
                        placeholder="Source Code..."
                        value={labForm.code}
                        onChange={(e) => setLabForm({ ...labForm, code: e.target.value })}
                      />
                      <Input
                        required
                        placeholder="Sample Input & Output"
                        value={labForm.output}
                        onChange={(e) => setLabForm({ ...labForm, output: e.target.value })}
                      />
                      <Input
                        required
                        placeholder="Result / Verification"
                        value={labForm.result}
                        onChange={(e) => setLabForm({ ...labForm, result: e.target.value })}
                      />
                      <Input
                        placeholder="Explanation (optional)"
                        value={labForm.explanation}
                        onChange={(e) => setLabForm({ ...labForm, explanation: e.target.value })}
                      />
                      <input
                        type="file"
                        accept=".pdf,.png,.jpg,.jpeg,.txt"
                        className="text-xs text-slate-600"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) {
                            setLabForm((p) => ({ ...p, fileName: f.name, fileSize: f.size }));
                          }
                        }}
                      />
                      <Button type="submit" className="w-full">
                        Submit Digital Lab Record
                      </Button>
                    </form>
                  )}
                </CardContent>
              </Card>

              <div className="lg:col-span-7 space-y-4">
                {data.labRecords.length === 0 ? (
                  <Card>
                    <CardContent className="p-8 text-center text-xs text-slate-500">
                      No digital lab records submitted yet.
                    </CardContent>
                  </Card>
                ) : (
                  data.labRecords.map((lab) => (
                    <Card key={lab.id}>
                      <CardHeader>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <CardTitle>
                            {lab.subject.code} • Exp #{lab.experimentNo}: {lab.topic}
                          </CardTitle>
                          <div className="flex items-center gap-1.5">
                            <Badge variant="slate">{lab.submissionType}</Badge>
                            <Badge variant={lab.status === "GRADED" ? "teal" : "amber"}>
                              {lab.status === "GRADED"
                                ? `Final: ${lab.marks}/${lab.maxMarks}`
                                : lab.aiTotalMarks !== null
                                ? `Provisional AI: ${lab.aiTotalMarks}/${lab.maxMarks}`
                                : "Submitted"}
                            </Badge>
                          </div>
                        </div>
                        <CardDescription>
                          {formatDate(lab.experimentDate)}
                          {lab.fileName ? ` • Attachment: ${lab.fileName}` : ""}
                        </CardDescription>
                      </CardHeader>
                      <CardContent className="space-y-3 text-xs">
                        <p>
                          <strong>Aim:</strong> {lab.aim}
                        </p>
                        <div className="grid gap-2 md:grid-cols-2">
                          <div className="rounded-lg border border-slate-200 bg-slate-50 p-2.5">
                            <strong>Algorithm:</strong>
                            <p className="mt-1 whitespace-pre-wrap text-slate-700">
                              {lab.algorithm}
                            </p>
                          </div>
                          <div className="rounded-lg border border-slate-200 bg-slate-50 p-2.5 space-y-1">
                            <p>
                              <strong>Sample Output:</strong> {lab.output}
                            </p>
                            <p>
                              <strong>Result:</strong> {lab.result}
                            </p>
                          </div>
                        </div>
                        <pre className="max-h-44 overflow-auto rounded-lg bg-slate-900 p-3 font-mono text-[11px] text-slate-100">
                          {lab.code}
                        </pre>

                        {lab.fileUrl && (
                          <div className="flex gap-2">
                            <a
                              href={lab.fileUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-blue-700 hover:bg-slate-50"
                            >
                              <FileText className="h-3.5 w-3.5" />
                              Preview Uploaded PDF
                            </a>
                            <a
                              href={`${lab.fileUrl}?download=1`}
                              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                            >
                              <Download className="h-3.5 w-3.5" />
                              Download
                            </a>
                          </div>
                        )}

                        {lab.status !== "GRADED" && lab.aiTotalMarks !== null && (
                          <p className="rounded-lg border border-blue-100 bg-blue-50/60 p-2.5 text-blue-900">
                            <strong>Provisional AI Notice:</strong> AI recommended{" "}
                            {lab.aiTotalMarks}/{lab.maxMarks}. Final approval remains with your
                            instructor.
                          </p>
                        )}

                        {lab.feedback && (
                          <p className="rounded-lg bg-teal-50 p-2.5 text-teal-900">
                            <strong>Instructor Feedback:</strong> {lab.feedback}
                          </p>
                        )}
                      </CardContent>
                    </Card>
                  ))
                )}
              </div>
            </div>
          )}

          {activeTab === "certificates" && (
            <div className="space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle>Internal Assessment Summary (Out of 40)</CardTitle>
                  <CardDescription>
                    Synchronized live across Assignments, Quizzes, Case Studies, Lab Records, and Attendance
                  </CardDescription>
                </CardHeader>
                <CardContent className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 text-slate-500">
                        <th className="py-2 pr-3">Course</th>
                        <th className="py-2 pr-2">Asgn</th>
                        <th className="py-2 pr-2">Quiz</th>
                        <th className="py-2 pr-2">Case</th>
                        <th className="py-2 pr-2">Lab</th>
                        <th className="py-2 pr-2">Att</th>
                        <th className="py-2 pr-3">Total /40</th>
                        <th className="py-2">AR2025 Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {data.internals.map((ia) => (
                        <tr key={ia.id}>
                          <td className="py-2.5 pr-3 font-semibold">
                            {ia.subject.code} — {ia.subject.name}
                          </td>
                          <td className="py-2.5 pr-2 tabular-nums">{ia.assignmentMarks}</td>
                          <td className="py-2.5 pr-2 tabular-nums">{ia.quizMarks}</td>
                          <td className="py-2.5 pr-2 tabular-nums">{ia.caseStudyMarks}</td>
                          <td className="py-2.5 pr-2 tabular-nums">{ia.labMarks}</td>
                          <td className="py-2.5 pr-2 tabular-nums">{ia.attendanceMarks}</td>
                          <td className="py-2.5 pr-3 font-extrabold tabular-nums text-blue-800">
                            {ia.totalMarks} / {ia.subject.internalMaxMarks}
                          </td>
                          <td className="py-2.5">
                            <Badge variant={ia.isExamEligible ? "teal" : "rose"}>
                              {ia.attendancePct}%{" "}
                              {ia.isExamEligible ? "Eligible" : "Shortage Risk"}
                            </Badge>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </CardContent>
              </Card>

              <div className="grid gap-4 md:grid-cols-2">
                {data.certificates.length === 0 ? (
                  <Card className="md:col-span-2">
                    <CardContent className="p-6 text-center text-xs text-slate-500">
                      No course completion certificates issued yet. Maintain ≥80% attendance and
                      ≥50% continuous assessment marks for eligibility.
                    </CardContent>
                  </Card>
                ) : (
                  data.certificates.map((c) => (
                    <Card
                      key={c.id}
                      className="border-teal-200 bg-gradient-to-br from-white to-teal-50/40"
                    >
                      <CardHeader>
                        <div className="flex items-center justify-between">
                          <Badge variant="teal">
                            <CheckCircle2 className="mr-1 h-3 w-3" />
                            Verified Certificate
                          </Badge>
                          <span className="font-mono text-xs font-bold text-slate-700">
                            Grade: {c.gradeAchieved}
                          </span>
                        </div>
                        <CardTitle className="mt-2">{c.title}</CardTitle>
                        <CardDescription>{c.scoreSummary}</CardDescription>
                      </CardHeader>
                      <CardContent className="text-xs space-y-3">
                        <div className="space-y-1">
                          <p className="font-mono font-bold text-blue-800">
                            Verification ID: {c.verificationCode}
                          </p>
                          <p className="text-slate-500">Issued: {formatDate(c.issuedAt)}</p>
                        </div>

                        {verifiedMap[c.verificationCode] && (
                          <p className="rounded-lg border border-teal-200 bg-teal-50 px-2.5 py-1.5 text-[11px] font-semibold text-teal-900">
                            {verifiedMap[c.verificationCode]}
                          </p>
                        )}

                        <div className="flex flex-wrap gap-2">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => verifyCertLive(c.verificationCode)}
                          >
                            <ShieldCheck className="h-3.5 w-3.5 text-teal-600" />
                            Verify Live
                          </Button>
                          <Button
                            size="sm"
                            variant="teal"
                            onClick={() => downloadPrintableCertificate(c)}
                          >
                            <Download className="h-3.5 w-3.5" />
                            Download Certificate
                          </Button>
                        </div>
                      </CardContent>
                    </Card>
                  ))
                )}
              </div>
            </div>
          )}

          {activeTab === "announcements" && (
            <div className="space-y-3">
              {data.announcements.map((a) => (
                <Card key={a.id}>
                  <CardHeader>
                    <div className="flex items-center justify-between">
                      <CardTitle>{a.title}</CardTitle>
                      <Badge variant={a.scope === "DEPARTMENT" ? "teal" : "default"}>
                        {a.subject?.code ?? a.scope}
                      </Badge>
                    </div>
                    <CardDescription>
                      {a.author.name} ({a.author.role}) • {formatDate(a.createdAt)}
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="text-xs text-slate-700">{a.content}</CardContent>
                </Card>
              ))}
            </div>
          )}
        </>
      )}
    </AppShell>
  );
}
