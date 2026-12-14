"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  BarChart3,
  BookOpen,
  Building2,
  Download,
  LayoutDashboard,
  Megaphone,
  Settings,
  UserCheck,
  UserPlus,
  Users,
} from "lucide-react";
import { AppShell, type NavItem } from "@/components/layout/AppShell";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input, Select, Textarea } from "@/components/ui/input";
import { ActionFeedbackBanner, useActionFeedback } from "@/components/ui/toast-banner";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { SubjectProgressChart } from "@/components/charts/AcademicCharts";
import { toCsv } from "@/lib/utils";
import type { SessionUser } from "@/types/academic";

interface AdminOverviewData {
  stats: {
    totalStudents: number;
    totalTeachers: number;
    totalDepartments: number;
    totalSubjects: number;
    activeUsers: number;
  };
  departments: Array<{
    id: string;
    code: string;
    name: string;
    description: string | null;
    hod: { id: string; name: string; email: string } | null;
    _count: { students: number; teachers: number; subjects: number };
  }>;
  subjects: Array<{
    id: string;
    code: string;
    name: string;
    semester: number;
    credits: number;
    ltp: string;
    category: string;
    deliveryType: string;
    internalMaxMarks: number;
    department: { id: string; code: string; name: string };
    _count: { enrollments: number; teacherAssignments: number };
  }>;
  users: Array<{
    id: string;
    email: string;
    name: string;
    role: string;
    isActive: boolean;
    studentProfile: { registerNumber: string; semester: number; section: string } | null;
    teacherProfile: { id: string; employeeId: string; designation: string } | null;
  }>;
  teacherAssignments: Array<{
    id: string;
    section: string;
    teacher: { user: { name: string; email: string } };
    subject: { code: string; name: string; semester: number };
  }>;
  settings: {
    institutionName: string;
    regulationCode: string;
    academicYear: string;
    minAttendancePct: number;
    condonationMinPct: number;
    attendanceMode: "PROPORTIONAL" | "AR2025_BANDS";
    defaultWeights: {
      assignment: number;
      quiz: number;
      caseStudy: number;
      lab: number;
      attendance: number;
    };
  } | null;
  departmentPerformance: Array<{
    code: string;
    name: string;
    students: number;
    teachers: number;
    subjects: number;
    avgInternalMarks: number;
    avgAttendancePct: number;
  }>;
}

export function AdminDashboard({ session }: { session: SessionUser }) {
  const [activeTab, setActiveTab] = useState("overview");
  const [data, setData] = useState<AdminOverviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const { feedback, showFeedback, clearFeedback } = useActionFeedback(activeTab);
  const [confirmToggleUser, setConfirmToggleUser] = useState<{
    id: string;
    name: string;
    isActive: boolean;
  } | null>(null);

  // Forms
  const [newUser, setNewUser] = useState({
    name: "",
    email: "",
    password: "",
    role: "STUDENT",
    departmentId: "",
    registerNumber: "",
    semester: "3",
  });
  const [newDept, setNewDept] = useState({ code: "", name: "", description: "", hodId: "" });
  const [newSubject, setNewSubject] = useState({
    code: "",
    name: "",
    semester: "3",
    credits: "3",
    ltp: "3-0-0",
    category: "ES_PC",
    deliveryType: "THEORY",
    departmentId: "",
  });
  const [newAlloc, setNewAlloc] = useState({ teacherId: "", subjectId: "", section: "A" });
  const [settingsForm, setSettingsForm] = useState({
    institutionName: "AssessFlowAI Institute of Engineering & Technology",
    regulationCode: "AR2025-UG(Affl.)",
    academicYear: "2025-2026",
    minAttendancePct: 80,
    condonationMinPct: 70,
    attendanceMode: "PROPORTIONAL" as "PROPORTIONAL" | "AR2025_BANDS",
    assignment: 8,
    quiz: 8,
    caseStudy: 8,
    lab: 8,
    attendance: 8,
  });
  const [noticeForm, setNoticeForm] = useState({ title: "", content: "" });

  const loadData = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/overview", { cache: "no-store" });
      if (res.ok) {
        const json: AdminOverviewData = await res.json();
        setData(json);
        if (json.departments[0]) {
          setNewUser((p) => ({ ...p, departmentId: p.departmentId || json.departments[0].id }));
          setNewSubject((p) => ({ ...p, departmentId: p.departmentId || json.departments[0].id }));
        }
        if (json.settings) {
          setSettingsForm({
            institutionName: json.settings.institutionName,
            regulationCode: json.settings.regulationCode,
            academicYear: json.settings.academicYear,
            minAttendancePct: json.settings.minAttendancePct,
            condonationMinPct: json.settings.condonationMinPct,
            attendanceMode: json.settings.attendanceMode,
            ...json.settings.defaultWeights,
          });
        }
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/admin/overview", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((json: AdminOverviewData | null) => {
        if (!active || !json) return;
        setData(json);
        if (json.departments[0]) {
          setNewUser((p) => ({ ...p, departmentId: p.departmentId || json.departments[0].id }));
          setNewSubject((p) => ({ ...p, departmentId: p.departmentId || json.departments[0].id }));
        }
        if (json.settings) {
          setSettingsForm({
            institutionName: json.settings.institutionName,
            regulationCode: json.settings.regulationCode,
            academicYear: json.settings.academicYear,
            minAttendancePct: json.settings.minAttendancePct,
            condonationMinPct: json.settings.condonationMinPct,
            attendanceMode: json.settings.attendanceMode,
            ...json.settings.defaultWeights,
          });
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const navItems: NavItem[] = [
    { id: "overview", label: "Overview", icon: <LayoutDashboard className="h-4 w-4" /> },
    { id: "users", label: "User & Role Management", icon: <Users className="h-4 w-4" /> },
    { id: "departments", label: "Departments", icon: <Building2 className="h-4 w-4" /> },
    { id: "subjects", label: "Subjects (AR2025)", icon: <BookOpen className="h-4 w-4" /> },
    { id: "allocations", label: "Teacher Assignments", icon: <UserCheck className="h-4 w-4" /> },
    { id: "settings", label: "Academic Settings", icon: <Settings className="h-4 w-4" /> },
    { id: "reports", label: "Reports & Notices", icon: <BarChart3 className="h-4 w-4" /> },
  ];

  async function handleCreateUser(e: React.FormEvent) {
    e.preventDefault();
    clearFeedback();
    const res = await fetch("/api/admin/users", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...newUser,
        semester: Number(newUser.semester),
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      showFeedback("err", json.error ?? "Failed to create user");
      return;
    }
    showFeedback("ok", `Created user ${json.user.name} (${json.user.role}).`);
    setNewUser({ ...newUser, name: "", email: "", password: "", registerNumber: "" });
    loadData();
  }

  async function toggleUserStatus(userId: string, currentActive: boolean) {
    clearFeedback();
    const res = await fetch("/api/admin/users", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId, isActive: !currentActive }),
    });
    const json = await res.json();
    if (!res.ok) {
      showFeedback("err", json.error ?? "Action failed");
      return;
    }
    showFeedback(
      "ok",
      `${json.user.name} is now ${json.user.isActive ? "Active" : "Deactivated"}.`
    );
    setConfirmToggleUser(null);
    loadData();
  }

  async function updateUserRole(userId: string, role: string) {
    clearFeedback();
    const res = await fetch("/api/admin/users", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId, role }),
    });
    if (res.ok) {
      showFeedback("ok", "User role updated.");
      loadData();
    } else {
      showFeedback("err", "Failed to update user role.");
    }
  }

  async function handleCreateDepartment(e: React.FormEvent) {
    e.preventDefault();
    clearFeedback();
    const res = await fetch("/api/admin/departments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(newDept),
    });
    const json = await res.json();
    if (!res.ok) {
      showFeedback("err", json.error ?? "Failed to save department");
      return;
    }
    showFeedback("ok", `Saved department ${json.department.code}.`);
    setNewDept({ code: "", name: "", description: "", hodId: "" });
    loadData();
  }

  async function handleCreateSubject(e: React.FormEvent) {
    e.preventDefault();
    clearFeedback();
    const res = await fetch("/api/admin/subjects", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...newSubject,
        semester: Number(newSubject.semester),
        credits: Number(newSubject.credits),
        weightConfig: {
          assignment: settingsForm.assignment,
          quiz: settingsForm.quiz,
          caseStudy: settingsForm.caseStudy,
          lab: settingsForm.lab,
          attendance: settingsForm.attendance,
        },
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      showFeedback("err", json.error ?? "Failed to create subject");
      return;
    }
    showFeedback("ok", `Saved subject ${json.subject.code} — ${json.subject.name}.`);
    setNewSubject({ ...newSubject, code: "", name: "" });
    loadData();
  }

  async function handleAssignTeacher(e: React.FormEvent) {
    e.preventDefault();
    clearFeedback();
    const res = await fetch("/api/admin/teacher-assignments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(newAlloc),
    });
    const json = await res.json();
    if (!res.ok) {
      showFeedback("err", json.error ?? "Failed to assign teacher");
      return;
    }
    showFeedback("ok", "Teacher assigned to subject successfully.");
    loadData();
  }

  async function handleSaveSettings(e: React.FormEvent) {
    e.preventDefault();
    clearFeedback();
    const res = await fetch("/api/admin/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        institutionName: settingsForm.institutionName,
        regulationCode: settingsForm.regulationCode,
        academicYear: settingsForm.academicYear,
        minAttendancePct: Number(settingsForm.minAttendancePct),
        condonationMinPct: Number(settingsForm.condonationMinPct),
        attendanceMode: settingsForm.attendanceMode,
        defaultWeights: {
          assignment: Number(settingsForm.assignment),
          quiz: Number(settingsForm.quiz),
          caseStudy: Number(settingsForm.caseStudy),
          lab: Number(settingsForm.lab),
          attendance: Number(settingsForm.attendance),
        },
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      showFeedback("err", json.error ?? "Failed to save settings");
      return;
    }
    showFeedback(
      "ok",
      `Academic regulation settings saved & recalculated across ${json.recalculatedCount ?? 0} enrollment(s).`
    );
    loadData();
  }

  async function handlePublishNotice(e: React.FormEvent) {
    e.preventDefault();
    clearFeedback();
    const res = await fetch("/api/announcements", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...noticeForm, scope: "INSTITUTION", isPinned: true }),
    });
    if (res.ok) {
      showFeedback("ok", "Institution-wide announcement published.");
      setNoticeForm({ title: "", content: "" });
    } else {
      showFeedback("err", "Failed to publish announcement.");
    }
  }

  function downloadInstitutionCsv() {
    if (!data) return;
    const csv = toCsv(
      ["Department Code", "Department Name", "Students", "Teachers", "Subjects", "Avg Internal (/40)", "Avg Attendance %"],
      data.departmentPerformance.map((d) => [
        d.code,
        d.name,
        d.students,
        d.teachers,
        d.subjects,
        d.avgInternalMarks,
        d.avgAttendancePct,
      ])
    );
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "assessflow-institution-report.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  const hodCandidates = data?.users.filter((u) => u.role === "HOD") ?? [];
  const teacherProfiles = data?.users.filter((u) => u.teacherProfile) ?? [];
  const weightSum =
    Number(settingsForm.assignment) +
    Number(settingsForm.quiz) +
    Number(settingsForm.caseStudy) +
    Number(settingsForm.lab) +
    Number(settingsForm.attendance);

  return (
    <AppShell
      userName={session.name}
      userEmail={session.email}
      userRole={session.role}
      subtitle="Institution Administration"
      navItems={navItems}
      activeTab={activeTab}
      onTabChange={setActiveTab}
    >
      <ActionFeedbackBanner feedback={feedback} onDismiss={clearFeedback} />
      <ConfirmDialog
        open={Boolean(confirmToggleUser)}
        title={confirmToggleUser?.isActive ? "Deactivate User Account" : "Reactivate User Account"}
        description={
          confirmToggleUser?.isActive
            ? `Deactivating ${confirmToggleUser.name} will immediately revoke their portal access while preserving academic history.`
            : `Reactivate ${confirmToggleUser?.name}'s portal access?`
        }
        confirmLabel={confirmToggleUser?.isActive ? "Deactivate" : "Reactivate"}
        variant={confirmToggleUser?.isActive ? "destructive" : "teal"}
        onConfirm={() =>
          confirmToggleUser && toggleUserStatus(confirmToggleUser.id, confirmToggleUser.isActive)
        }
        onCancel={() => setConfirmToggleUser(null)}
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
                  { label: "Total Students", value: data.stats.totalStudents, accent: "text-blue-700" },
                  { label: "Total Teachers", value: data.stats.totalTeachers, accent: "text-teal-700" },
                  { label: "Departments", value: data.stats.totalDepartments, accent: "text-slate-900" },
                  { label: "Subjects Offered", value: data.stats.totalSubjects, accent: "text-indigo-700" },
                ].map((kpi) => (
                  <Card key={kpi.label}>
                    <CardContent className="p-5">
                      <p className="text-xs font-semibold text-slate-500">{kpi.label}</p>
                      <p className={`mt-2 text-3xl font-extrabold ${kpi.accent}`}>{kpi.value}</p>
                    </CardContent>
                  </Card>
                ))}
              </div>

              <div className="grid gap-6 lg:grid-cols-12">
                <Card className="lg:col-span-7">
                  <CardHeader>
                    <CardTitle>Department Performance & Attendance</CardTitle>
                    <CardDescription>
                      Live average attendance (%) vs. continuous assessment (/40) across departments
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <SubjectProgressChart data={data.departmentPerformance} />
                  </CardContent>
                </Card>

                <Card className="lg:col-span-5">
                  <CardHeader>
                    <CardTitle>Active Regulation Snapshot</CardTitle>
                    <CardDescription>Configurable college compliance parameters</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-3 text-xs">
                    <div className="flex justify-between border-b border-slate-100 pb-2">
                      <span className="text-slate-500">Regulation</span>
                      <span className="font-bold text-slate-900">{data.settings?.regulationCode}</span>
                    </div>
                    <div className="flex justify-between border-b border-slate-100 pb-2">
                      <span className="text-slate-500">Minimum Attendance</span>
                      <Badge variant="teal">{data.settings?.minAttendancePct ?? 80}%</Badge>
                    </div>
                    <div className="flex justify-between border-b border-slate-100 pb-2">
                      <span className="text-slate-500">Medical Condonation Floor</span>
                      <span className="font-bold text-slate-900">
                        {data.settings?.condonationMinPct ?? 70}%
                      </span>
                    </div>
                    <div className="flex justify-between border-b border-slate-100 pb-2">
                      <span className="text-slate-500">Attendance Scoring</span>
                      <span className="font-bold text-slate-900">{data.settings?.attendanceMode}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Active Accounts</span>
                      <span className="font-bold text-slate-900">
                        {data.stats.activeUsers} / {data.users.length}
                      </span>
                    </div>
                  </CardContent>
                </Card>
              </div>
            </div>
          )}

          {activeTab === "users" && (
            <div className="grid gap-6 lg:grid-cols-12">
              <Card className="lg:col-span-4">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <UserPlus className="h-4 w-4 text-blue-700" />
                    Create Academic User
                  </CardTitle>
                  <CardDescription>Provision Admin, HOD, Teacher, or Student accounts</CardDescription>
                </CardHeader>
                <CardContent>
                  <form onSubmit={handleCreateUser} className="space-y-3">
                    <Input
                      required
                      placeholder="Full Name"
                      value={newUser.name}
                      onChange={(e) => setNewUser({ ...newUser, name: e.target.value })}
                    />
                    <Input
                      required
                      type="email"
                      placeholder="Email Address"
                      value={newUser.email}
                      onChange={(e) => setNewUser({ ...newUser, email: e.target.value })}
                    />
                    <Input
                      required
                      type="password"
                      placeholder="Initial Password (min 8 chars)"
                      value={newUser.password}
                      onChange={(e) => setNewUser({ ...newUser, password: e.target.value })}
                    />
                    <Select
                      value={newUser.role}
                      onChange={(e) => setNewUser({ ...newUser, role: e.target.value })}
                    >
                      <option value="STUDENT">Student</option>
                      <option value="TEACHER">Teacher</option>
                      <option value="HOD">HOD</option>
                      <option value="ADMIN">Admin</option>
                    </Select>
                    <Select
                      value={newUser.departmentId}
                      onChange={(e) => setNewUser({ ...newUser, departmentId: e.target.value })}
                    >
                      {data.departments.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.code} — {d.name}
                        </option>
                      ))}
                    </Select>
                    {newUser.role === "STUDENT" && (
                      <div className="grid grid-cols-2 gap-2">
                        <Input
                          placeholder="Register No."
                          value={newUser.registerNumber}
                          onChange={(e) => setNewUser({ ...newUser, registerNumber: e.target.value })}
                        />
                        <Input
                          type="number"
                          min={1}
                          max={8}
                          placeholder="Sem"
                          value={newUser.semester}
                          onChange={(e) => setNewUser({ ...newUser, semester: e.target.value })}
                        />
                      </div>
                    )}
                    <Button type="submit" className="w-full">
                      Create Account
                    </Button>
                  </form>
                </CardContent>
              </Card>

              <Card className="lg:col-span-8">
                <CardHeader>
                  <CardTitle>Directory & Role Access Control</CardTitle>
                  <CardDescription>Edit roles or deactivate user accounts</CardDescription>
                </CardHeader>
                <CardContent className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 text-slate-500">
                        <th className="py-2 pr-3">Name & Email</th>
                        <th className="py-2 pr-3">Role</th>
                        <th className="py-2 pr-3">ID</th>
                        <th className="py-2 pr-3">Status</th>
                        <th className="py-2 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {data.users.map((u) => (
                        <tr key={u.id}>
                          <td className="py-2.5 pr-3">
                            <p className="font-bold text-slate-900">{u.name}</p>
                            <p className="text-[11px] text-slate-500">{u.email}</p>
                          </td>
                          <td className="py-2.5 pr-3">
                            <select
                              value={u.role}
                              onChange={(e) => updateUserRole(u.id, e.target.value)}
                              className="rounded border border-slate-200 bg-white px-2 py-1 text-xs font-semibold"
                            >
                              <option value="ADMIN">ADMIN</option>
                              <option value="HOD">HOD</option>
                              <option value="TEACHER">TEACHER</option>
                              <option value="STUDENT">STUDENT</option>
                            </select>
                          </td>
                          <td className="py-2.5 pr-3 font-mono text-[11px] text-slate-600">
                            {u.studentProfile?.registerNumber ?? u.teacherProfile?.employeeId ?? "—"}
                          </td>
                          <td className="py-2.5 pr-3">
                            <Badge variant={u.isActive ? "teal" : "rose"}>
                              {u.isActive ? "Active" : "Inactive"}
                            </Badge>
                          </td>
                          <td className="py-2.5 text-right">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() =>
                                setConfirmToggleUser({
                                  id: u.id,
                                  name: u.name,
                                  isActive: u.isActive,
                                })
                              }
                            >
                              {u.isActive ? "Deactivate" : "Reactivate"}
                            </Button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </CardContent>
              </Card>
            </div>
          )}

          {activeTab === "departments" && (
            <div className="grid gap-6 lg:grid-cols-12">
              <Card className="lg:col-span-4">
                <CardHeader>
                  <CardTitle>Add / Update Department</CardTitle>
                </CardHeader>
                <CardContent>
                  <form onSubmit={handleCreateDepartment} className="space-y-3">
                    <Input
                      required
                      placeholder="Code (e.g., CS, EC, AI)"
                      value={newDept.code}
                      onChange={(e) => setNewDept({ ...newDept, code: e.target.value })}
                    />
                    <Input
                      required
                      placeholder="Department Name"
                      value={newDept.name}
                      onChange={(e) => setNewDept({ ...newDept, name: e.target.value })}
                    />
                    <Select
                      value={newDept.hodId}
                      onChange={(e) => setNewDept({ ...newDept, hodId: e.target.value })}
                    >
                      <option value="">Assign HOD (Optional)</option>
                      {hodCandidates.map((h) => (
                        <option key={h.id} value={h.id}>
                          {h.name}
                        </option>
                      ))}
                    </Select>
                    <Textarea
                      placeholder="Department overview..."
                      value={newDept.description}
                      onChange={(e) => setNewDept({ ...newDept, description: e.target.value })}
                    />
                    <Button type="submit" className="w-full">
                      Save Department
                    </Button>
                  </form>
                </CardContent>
              </Card>

              <div className="lg:col-span-8 grid gap-4 sm:grid-cols-2">
                {data.departments.map((d) => (
                  <Card key={d.id}>
                    <CardHeader>
                      <div className="flex items-center justify-between">
                        <Badge variant="navy">{d.code}</Badge>
                        <span className="text-xs text-slate-500">
                          {d._count.subjects} subjects
                        </span>
                      </div>
                      <CardTitle className="mt-2">{d.name}</CardTitle>
                      <CardDescription>{d.description ?? "Affiliated UG Programme"}</CardDescription>
                    </CardHeader>
                    <CardContent className="flex items-center justify-between text-xs text-slate-600">
                      <span>HOD: {d.hod?.name ?? "Unassigned"}</span>
                      <span>
                        {d._count.students} students • {d._count.teachers} faculty
                      </span>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </div>
          )}

          {activeTab === "subjects" && (
            <div className="grid gap-6 lg:grid-cols-12">
              <Card className="lg:col-span-4">
                <CardHeader>
                  <CardTitle>Add AR2025 Subject</CardTitle>
                  <CardDescription>Follows AR2025 course code & delivery types</CardDescription>
                </CardHeader>
                <CardContent>
                  <form onSubmit={handleCreateSubject} className="space-y-3">
                    <Input
                      required
                      placeholder="Code (e.g. CS25401)"
                      value={newSubject.code}
                      onChange={(e) => setNewSubject({ ...newSubject, code: e.target.value })}
                    />
                    <Input
                      required
                      placeholder="Subject Name"
                      value={newSubject.name}
                      onChange={(e) => setNewSubject({ ...newSubject, name: e.target.value })}
                    />
                    <Select
                      value={newSubject.departmentId}
                      onChange={(e) => setNewSubject({ ...newSubject, departmentId: e.target.value })}
                    >
                      {data.departments.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.code} — {d.name}
                        </option>
                      ))}
                    </Select>
                    <div className="grid grid-cols-3 gap-2">
                      <Input
                        type="number"
                        min={1}
                        max={8}
                        placeholder="Sem"
                        value={newSubject.semester}
                        onChange={(e) => setNewSubject({ ...newSubject, semester: e.target.value })}
                      />
                      <Input
                        type="number"
                        step="0.5"
                        placeholder="Credits"
                        value={newSubject.credits}
                        onChange={(e) => setNewSubject({ ...newSubject, credits: e.target.value })}
                      />
                      <Input
                        placeholder="L-T-P"
                        value={newSubject.ltp}
                        onChange={(e) => setNewSubject({ ...newSubject, ltp: e.target.value })}
                      />
                    </div>
                    <Select
                      value={newSubject.category}
                      onChange={(e) => setNewSubject({ ...newSubject, category: e.target.value })}
                    >
                      <option value="ES_PC">ES (PC) - Programme Core</option>
                      <option value="ES_PE">ES (PE) - Programme Elective</option>
                      <option value="ES_ET">ES (ET) - Emerging Tech</option>
                      <option value="SD">SD - Skill Development</option>
                      <option value="BS">BS - Basic Science</option>
                      <option value="HUM">HUM - Humanities</option>
                      <option value="OE">OE - Open Elective</option>
                    </Select>
                    <Select
                      value={newSubject.deliveryType}
                      onChange={(e) => setNewSubject({ ...newSubject, deliveryType: e.target.value })}
                    >
                      <option value="THEORY">Theory (40% CA / 60% ESE)</option>
                      <option value="LAB_INTEGRATED">Lab Integrated Theory (50% / 50%)</option>
                      <option value="LABORATORY">Laboratory (60% CA / 40% ESE)</option>
                      <option value="CONTINUOUS_ONLY">Continuous Only (100% CA)</option>
                    </Select>
                    <Button type="submit" className="w-full">
                      Save Subject
                    </Button>
                  </form>
                </CardContent>
              </Card>

              <Card className="lg:col-span-8">
                <CardHeader>
                  <CardTitle>Curriculum Subjects</CardTitle>
                </CardHeader>
                <CardContent className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 text-slate-500">
                        <th className="py-2 pr-3">Code</th>
                        <th className="py-2 pr-3">Title</th>
                        <th className="py-2 pr-3">Dept / Sem</th>
                        <th className="py-2 pr-3">L-T-P (Cr)</th>
                        <th className="py-2 pr-3">Type</th>
                        <th className="py-2">Enrolled</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {data.subjects.map((s) => (
                        <tr key={s.id}>
                          <td className="py-2.5 pr-3 font-mono font-bold text-blue-800">{s.code}</td>
                          <td className="py-2.5 pr-3 font-semibold text-slate-900">{s.name}</td>
                          <td className="py-2.5 pr-3">
                            {s.department.code} • Sem {s.semester}
                          </td>
                          <td className="py-2.5 pr-3 font-mono">
                            {s.ltp} ({s.credits})
                          </td>
                          <td className="py-2.5 pr-3">
                            <Badge variant="slate">{s.deliveryType}</Badge>
                          </td>
                          <td className="py-2.5">{s._count.enrollments}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </CardContent>
              </Card>
            </div>
          )}

          {activeTab === "allocations" && (
            <div className="grid gap-6 lg:grid-cols-12">
              <Card className="lg:col-span-4">
                <CardHeader>
                  <CardTitle>Allocate Faculty to Subject</CardTitle>
                  <CardDescription>Teachers only manage subjects assigned here</CardDescription>
                </CardHeader>
                <CardContent>
                  <form onSubmit={handleAssignTeacher} className="space-y-3">
                    <Select
                      required
                      value={newAlloc.teacherId}
                      onChange={(e) => setNewAlloc({ ...newAlloc, teacherId: e.target.value })}
                    >
                      <option value="">Select Teacher</option>
                      {teacherProfiles.map((u) => (
                        <option key={u.id} value={u.teacherProfile!.id}>
                          {u.name} ({u.teacherProfile!.employeeId})
                        </option>
                      ))}
                    </Select>
                    <Select
                      required
                      value={newAlloc.subjectId}
                      onChange={(e) => setNewAlloc({ ...newAlloc, subjectId: e.target.value })}
                    >
                      <option value="">Select Subject</option>
                      {data.subjects.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.code} — {s.name}
                        </option>
                      ))}
                    </Select>
                    <Input
                      placeholder="Section (e.g., A)"
                      value={newAlloc.section}
                      onChange={(e) => setNewAlloc({ ...newAlloc, section: e.target.value })}
                    />
                    <Button type="submit" className="w-full">
                      Assign Subject
                    </Button>
                  </form>
                </CardContent>
              </Card>

              <Card className="lg:col-span-8">
                <CardHeader>
                  <CardTitle>Active Faculty Allocations</CardTitle>
                </CardHeader>
                <CardContent className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 text-slate-500">
                        <th className="py-2 pr-3">Subject</th>
                        <th className="py-2 pr-3">Faculty</th>
                        <th className="py-2">Section</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {data.teacherAssignments.map((ta) => (
                        <tr key={ta.id}>
                          <td className="py-2.5 pr-3 font-semibold text-slate-900">
                            <span className="font-mono text-blue-800">{ta.subject.code}</span> —{" "}
                            {ta.subject.name}
                          </td>
                          <td className="py-2.5 pr-3">{ta.teacher.user.name}</td>
                          <td className="py-2.5">
                            <Badge variant="default">Sec {ta.section}</Badge>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </CardContent>
              </Card>
            </div>
          )}

          {activeTab === "settings" && (
            <Card className="max-w-3xl">
              <CardHeader>
                <CardTitle>Academic Regulations & 40-Mark Internal Weights</CardTitle>
                <CardDescription>
                  Configure college regulations (AR2025-UG(Affl.) thresholds and component weights totaling 40 marks)
                </CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleSaveSettings} className="space-y-4">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Institution Name
                      </label>
                      <Input
                        value={settingsForm.institutionName}
                        onChange={(e) =>
                          setSettingsForm({ ...settingsForm, institutionName: e.target.value })
                        }
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Regulation Code
                      </label>
                      <Input
                        value={settingsForm.regulationCode}
                        onChange={(e) =>
                          setSettingsForm({ ...settingsForm, regulationCode: e.target.value })
                        }
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Min Attendance % (AR2025 Clause 11.2)
                      </label>
                      <Input
                        type="number"
                        value={settingsForm.minAttendancePct}
                        onChange={(e) =>
                          setSettingsForm({
                            ...settingsForm,
                            minAttendancePct: Number(e.target.value),
                          })
                        }
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Attendance Scoring Mode
                      </label>
                      <Select
                        value={settingsForm.attendanceMode}
                        onChange={(e) =>
                          setSettingsForm({
                            ...settingsForm,
                            attendanceMode: e.target.value as "PROPORTIONAL" | "AR2025_BANDS",
                          })
                        }
                      >
                        <option value="PROPORTIONAL">Proportional (% × Weight)</option>
                        <option value="AR2025_BANDS">AR2025 Clause 11.3 Bands (80-85:1, 86-90:2, 91-95:3, &gt;95:5)</option>
                      </Select>
                    </div>
                  </div>

                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                    <div className="mb-3 flex items-center justify-between">
                      <p className="text-xs font-bold text-slate-900">
                        Internal Assessment Weightage (Must Sum to 40)
                      </p>
                      <Badge variant={weightSum === 40 ? "teal" : "rose"}>
                        Total: {weightSum} / 40
                      </Badge>
                    </div>
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                      {(
                        [
                          ["assignment", "Assignments"],
                          ["quiz", "Quizzes"],
                          ["caseStudy", "Case Study"],
                          ["lab", "Lab Record"],
                          ["attendance", "Attendance"],
                        ] as const
                      ).map(([key, label]) => (
                        <div key={key}>
                          <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                            {label}
                          </label>
                          <Input
                            type="number"
                            min={0}
                            max={40}
                            value={settingsForm[key]}
                            onChange={(e) =>
                              setSettingsForm({ ...settingsForm, [key]: Number(e.target.value) })
                            }
                          />
                        </div>
                      ))}
                    </div>
                  </div>

                  <Button type="submit" disabled={weightSum !== 40}>
                    Save Regulation Settings
                  </Button>
                </form>
              </CardContent>
            </Card>
          )}

          {activeTab === "reports" && (
            <div className="grid gap-6 lg:grid-cols-12">
              <Card className="lg:col-span-6">
                <CardHeader>
                  <CardTitle>Institutional Reports</CardTitle>
                  <CardDescription>
                    Download department-wise academic and AR2025 attendance summaries
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <Button onClick={downloadInstitutionCsv} variant="teal">
                    <Download className="h-4 w-4" />
                    Export Department Performance CSV
                  </Button>
                </CardContent>
              </Card>

              <Card className="lg:col-span-6">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Megaphone className="h-4 w-4 text-blue-700" />
                    Publish Institution Announcement
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <form onSubmit={handlePublishNotice} className="space-y-3">
                    <Input
                      required
                      placeholder="Announcement Title"
                      value={noticeForm.title}
                      onChange={(e) => setNoticeForm({ ...noticeForm, title: e.target.value })}
                    />
                    <Textarea
                      required
                      placeholder="Announcement message for all departments..."
                      value={noticeForm.content}
                      onChange={(e) => setNoticeForm({ ...noticeForm, content: e.target.value })}
                    />
                    <Button type="submit">Publish Notice</Button>
                  </form>
                </CardContent>
              </Card>
            </div>
          )}
        </>
      )}
    </AppShell>
  );
}
