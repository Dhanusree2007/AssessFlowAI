"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  BarChart3,
  BookOpen,
  Download,
  LayoutDashboard,
  Megaphone,
} from "lucide-react";
import { AppShell, type NavItem } from "@/components/layout/AppShell";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input, Textarea } from "@/components/ui/input";
import { ActionFeedbackBanner, useActionFeedback } from "@/components/ui/toast-banner";
import { SubjectProgressChart } from "@/components/charts/AcademicCharts";
import { formatDate, toCsv } from "@/lib/utils";
import type { SessionUser } from "@/types/academic";

interface HodData {
  department: { id: string; code: string; name: string; description: string | null };
  stats: {
    totalStudents: number;
    totalTeachers: number;
    totalSubjects: number;
    overallAttendancePct: number;
    overallAssignmentCompletionPct: number;
    highRiskCount: number;
    mediumRiskCount: number;
  };
  subjectProgress: Array<{
    id: string;
    code: string;
    name: string;
    semester: number;
    credits: number;
    deliveryType: string;
    facultyNames: string[];
    enrolledCount: number;
    avgInternalMarks: number;
    avgAttendancePct: number;
    eligibleCount: number;
    assignmentCompletionPct: number;
  }>;
  riskIndicators: Array<{
    id: string;
    riskLevel: "LOW" | "MEDIUM" | "HIGH";
    reasons: string[];
    advisoryNote: string;
    teacherDecision: string | null;
    student: { registerNumber: string; user: { name: string } };
    subject: { code: string; name: string };
  }>;
  announcements: Array<{
    id: string;
    title: string;
    content: string;
    scope: string;
    createdAt: string;
    author: { name: string; role: string };
  }>;
}

export function HodDashboard({ session }: { session: SessionUser }) {
  const [activeTab, setActiveTab] = useState("overview");
  const [data, setData] = useState<HodData | null>(null);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState({ title: "", content: "" });
  const { feedback, showFeedback, clearFeedback } = useActionFeedback(activeTab);

  const loadData = useCallback(async () => {
    try {
      const res = await fetch("/api/hod/overview", { cache: "no-store" });
      if (res.ok) setData(await res.json());
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/hod/overview", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (active && json) setData(json);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const navItems: NavItem[] = [
    { id: "overview", label: "Department Overview", icon: <LayoutDashboard className="h-4 w-4" /> },
    { id: "subjects", label: "Subject Progress & Marks", icon: <BookOpen className="h-4 w-4" /> },
    {
      id: "risk",
      label: "Academic Support Alerts",
      icon: <AlertTriangle className="h-4 w-4" />,
      badge: (data?.stats.highRiskCount ?? 0) + (data?.stats.mediumRiskCount ?? 0),
    },
    { id: "announcements", label: "Announcements & Reports", icon: <Megaphone className="h-4 w-4" /> },
  ];

  async function publishAnnouncement(e: React.FormEvent) {
    e.preventDefault();
    if (!data) return;
    clearFeedback();
    const res = await fetch("/api/announcements", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: notice.title,
        content: notice.content,
        scope: "DEPARTMENT",
        departmentId: data.department.id,
        isPinned: true,
      }),
    });
    if (res.ok) {
      setNotice({ title: "", content: "" });
      showFeedback("ok", "Department announcement published & notifications sent.");
      loadData();
    } else {
      showFeedback("err", "Failed to publish announcement.");
    }
  }

  function downloadDeptReport() {
    if (!data) return;
    const csv = toCsv(
      [
        "Subject Code",
        "Subject Name",
        "Semester",
        "Faculty",
        "Enrolled",
        "Avg Attendance %",
        "Avg Internal (/40)",
        "AR2025 Eligible",
        "Assignment Completion %",
      ],
      data.subjectProgress.map((s) => [
        s.code,
        s.name,
        s.semester,
        s.facultyNames.join("; "),
        s.enrolledCount,
        s.avgAttendancePct,
        s.avgInternalMarks,
        s.eligibleCount,
        s.assignmentCompletionPct,
      ])
    );
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${data.department.code}-academic-report.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <AppShell
      userName={session.name}
      userEmail={session.email}
      userRole={session.role}
      subtitle={data ? `${data.department.code} — ${data.department.name}` : "HOD Portal"}
      navItems={navItems}
      activeTab={activeTab}
      onTabChange={setActiveTab}
    >
      <ActionFeedbackBanner feedback={feedback} onDismiss={clearFeedback} />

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
                  { label: "Department Students", value: data.stats.totalStudents, accent: "text-blue-700" },
                  { label: "Department Faculty", value: data.stats.totalTeachers, accent: "text-slate-900" },
                  {
                    label: "Avg Attendance",
                    value: `${data.stats.overallAttendancePct}%`,
                    accent: data.stats.overallAttendancePct >= 80 ? "text-teal-700" : "text-rose-600",
                  },
                  {
                    label: "Assignment Completion",
                    value: `${data.stats.overallAssignmentCompletionPct}%`,
                    accent: "text-indigo-700",
                  },
                ].map((k) => (
                  <Card key={k.label}>
                    <CardContent className="p-5">
                      <p className="text-xs font-semibold text-slate-500">{k.label}</p>
                      <p className={`mt-2 text-3xl font-extrabold ${k.accent}`}>{k.value}</p>
                    </CardContent>
                  </Card>
                ))}
              </div>

              <div className="grid gap-6 lg:grid-cols-12">
                <Card className="lg:col-span-8">
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <BarChart3 className="h-4 w-4 text-blue-700" />
                      Subject-Wise Attendance & Internal Marks (/40)
                    </CardTitle>
                    <CardDescription>
                      Department academic progress across {data.department.name}
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <SubjectProgressChart data={data.subjectProgress} />
                  </CardContent>
                </Card>

                <Card className="lg:col-span-4">
                  <CardHeader>
                    <CardTitle>Academic Support Indicators</CardTitle>
                    <CardDescription>Advisory risk summary (AR2025 rules)</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <div className="flex items-center justify-between rounded-lg border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs">
                      <span className="font-semibold text-rose-800">High Priority Support</span>
                      <Badge variant="rose">{data.stats.highRiskCount}</Badge>
                    </div>
                    <div className="flex items-center justify-between rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs">
                      <span className="font-semibold text-amber-800">Moderate Watchlist</span>
                      <Badge variant="amber">{data.stats.mediumRiskCount}</Badge>
                    </div>
                    <Button variant="outline" className="w-full" onClick={downloadDeptReport}>
                      <Download className="h-4 w-4" />
                      Export Dept Audit CSV
                    </Button>
                  </CardContent>
                </Card>
              </div>
            </div>
          )}

          {activeTab === "subjects" && (
            <Card>
              <CardHeader>
                <CardTitle>Subject-Wise Academic Progress & Internal Marks</CardTitle>
                <CardDescription>
                  Faculty delivery, AR2025 80% attendance eligibility, and assignment completion
                </CardDescription>
              </CardHeader>
              <CardContent className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500">
                      <th className="py-2 pr-3">Course</th>
                      <th className="py-2 pr-3">Faculty</th>
                      <th className="py-2 pr-3">Enrolled</th>
                      <th className="py-2 pr-3">Avg Attendance</th>
                      <th className="py-2 pr-3">Avg Internal (/40)</th>
                      <th className="py-2 pr-3">Assignments Done</th>
                      <th className="py-2">AR2025 Eligible</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {data.subjectProgress.map((s) => (
                      <tr key={s.id}>
                        <td className="py-3 pr-3">
                          <p className="font-mono font-bold text-blue-800">{s.code}</p>
                          <p className="font-semibold text-slate-900">{s.name}</p>
                        </td>
                        <td className="py-3 pr-3 text-slate-600">
                          {s.facultyNames.join(", ") || "Unassigned"}
                        </td>
                        <td className="py-3 pr-3">{s.enrolledCount}</td>
                        <td className="py-3 pr-3">
                          <Badge variant={s.avgAttendancePct >= 80 ? "teal" : "rose"}>
                            {s.avgAttendancePct}%
                          </Badge>
                        </td>
                        <td className="py-3 pr-3 font-bold text-slate-900">
                          {s.avgInternalMarks} / 40
                        </td>
                        <td className="py-3 pr-3">{s.assignmentCompletionPct}%</td>
                        <td className="py-3">
                          {s.eligibleCount} / {s.enrolledCount}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </CardContent>
            </Card>
          )}

          {activeTab === "risk" && (
            <div className="space-y-4">
              <div className="rounded-xl border border-blue-200 bg-blue-50/70 px-4 py-3 text-xs text-slate-700">
                <strong className="text-slate-900">Advisory Governance Notice:</strong> Risk
                indicators highlight explainable attendance, submission, and score trends. Final
                mentoring and academic decisions rest with course instructors and Faculty Advisors.
              </div>
              <div className="grid gap-4 md:grid-cols-2">
                {data.riskIndicators
                  .filter((r) => r.riskLevel !== "LOW")
                  .map((r) => (
                    <Card key={r.id}>
                      <CardHeader>
                        <div className="flex items-center justify-between">
                          <span className="font-mono text-xs font-bold text-slate-500">
                            {r.student.registerNumber} • {r.subject.code}
                          </span>
                          <Badge variant={r.riskLevel === "HIGH" ? "rose" : "amber"}>
                            {r.riskLevel} RISK
                          </Badge>
                        </div>
                        <CardTitle>{r.student.user.name}</CardTitle>
                        <CardDescription>{r.subject.name}</CardDescription>
                      </CardHeader>
                      <CardContent className="space-y-2 text-xs">
                        <ul className="list-disc pl-4 text-slate-700 space-y-1">
                          {(Array.isArray(r.reasons) ? r.reasons : []).map((reason, idx) => (
                            <li key={idx}>{reason}</li>
                          ))}
                        </ul>
                        {r.teacherDecision && (
                          <div className="rounded-lg bg-teal-50 p-2.5 text-teal-900">
                            <strong>Teacher Decision:</strong> {r.teacherDecision}
                          </div>
                        )}
                      </CardContent>
                    </Card>
                  ))}
              </div>
            </div>
          )}

          {activeTab === "announcements" && (
            <div className="grid gap-6 lg:grid-cols-12">
              <Card className="lg:col-span-5">
                <CardHeader>
                  <CardTitle>Publish Department Announcement</CardTitle>
                  <CardDescription>
                    Notifies all students & faculty in {data.department.name}
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <form onSubmit={publishAnnouncement} className="space-y-3">
                    <Input
                      required
                      placeholder="Announcement Title"
                      value={notice.title}
                      onChange={(e) => setNotice({ ...notice, title: e.target.value })}
                    />
                    <Textarea
                      required
                      placeholder="Details, deadlines, or department instructions..."
                      value={notice.content}
                      onChange={(e) => setNotice({ ...notice, content: e.target.value })}
                    />
                    <Button type="submit" className="w-full">
                      Publish to Department
                    </Button>
                  </form>
                </CardContent>
              </Card>

              <Card className="lg:col-span-7">
                <CardHeader>
                  <CardTitle>Department Notice Board</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  {data.announcements.map((a) => (
                    <div key={a.id} className="rounded-xl border border-slate-200 p-3.5">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-sm font-bold text-slate-900">{a.title}</p>
                        <Badge variant={a.scope === "DEPARTMENT" ? "teal" : "slate"}>{a.scope}</Badge>
                      </div>
                      <p className="mt-1 text-xs text-slate-600">{a.content}</p>
                      <p className="mt-2 text-[11px] text-slate-400">
                        By {a.author.name} • {formatDate(a.createdAt)}
                      </p>
                    </div>
                  ))}
                </CardContent>
              </Card>
            </div>
          )}
        </>
      )}
    </AppShell>
  );
}
