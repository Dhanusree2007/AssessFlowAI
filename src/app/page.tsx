"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Award,
  BarChart3,
  BookOpenCheck,
  CheckCircle2,
  GraduationCap,
  Search,
  ShieldCheck,
  Sparkles,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";

interface VerifiedCert {
  verificationCode: string;
  title: string;
  gradeAchieved: string;
  scoreSummary: string;
  issuedAt: string;
  studentName: string;
  registerNumber: string;
  department: string;
}

export default function HomePage() {
  const [verifyCode, setVerifyCode] = useState("");
  const [verifying, setVerifying] = useState(false);
  const [verifyError, setVerifyError] = useState<string | null>(null);
  const [verifiedCert, setVerifiedCert] = useState<VerifiedCert | null>(null);

  async function handleVerify(e: React.FormEvent) {
    e.preventDefault();
    if (!verifyCode.trim()) return;
    setVerifying(true);
    setVerifyError(null);
    setVerifiedCert(null);
    try {
      const res = await fetch(
        `/api/certificates/verify?code=${encodeURIComponent(verifyCode.trim())}`
      );
      const data = await res.json();
      if (!res.ok || !data.valid) {
        setVerifyError(data.error ?? "Certificate not found");
      } else {
        setVerifiedCert(data.certificate);
      }
    } catch {
      setVerifyError("Unable to verify certificate right now.");
    } finally {
      setVerifying(false);
    }
  }

  return (
    <div className="min-h-screen bg-white text-slate-900">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-900 text-white">
              <GraduationCap className="h-5 w-5 text-teal-400" />
            </div>
            <div>
              <span className="text-base font-extrabold tracking-tight text-slate-900">
                AssessFlowAI
              </span>
              <span className="ml-2 hidden rounded-full bg-teal-50 px-2 py-0.5 text-[11px] font-semibold text-teal-700 sm:inline-block">
                AR2025 Ready
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <a
              href="#verify"
              className="hidden text-sm font-medium text-slate-600 hover:text-slate-900 sm:inline-block"
            >
              Verify Certificate
            </a>
            <Link href="/login">
              <Button variant="navy" size="sm">
                Sign In to Portal
                <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden border-b border-slate-200 bg-gradient-to-b from-slate-50 via-white to-white">
        <div className="mx-auto grid max-w-7xl gap-10 px-4 py-14 sm:px-6 lg:grid-cols-12 lg:items-center lg:py-20">
          <div className="lg:col-span-7">
            <Badge variant="teal" className="mb-4">
              Academic Regulations 2025 • B.E. / B.Tech. Platform
            </Badge>
            <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 sm:text-5xl">
              From Performance to Potential.
            </h1>
            <p className="mt-4 max-w-2xl text-base leading-relaxed text-slate-600 sm:text-lg">
              AssessFlowAI centralizes college attendance, assignments, timed online quizzes,
              rubric-driven case studies, digital laboratory records, configurable 40-mark internal
              assessments, and explainable student support analytics in one secure platform.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link href="/login">
                <Button size="lg" className="bg-blue-700 hover:bg-blue-800">
                  Launch Academic Portal
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
              <a href="#verify">
                <Button variant="outline" size="lg">
                  <Award className="h-4 w-4 text-teal-600" />
                  Verify Certificate ID
                </Button>
              </a>
            </div>

            <div className="mt-10 grid grid-cols-2 gap-4 sm:grid-cols-4">
              {[
                { label: "Role Portals", value: "4 Roles" },
                { label: "Internal Scale", value: "40 Marks" },
                { label: "Attendance Gate", value: "80% AR2025" },
                { label: "Risk Engine", value: "Advisory AI" },
              ].map((item) => (
                <div
                  key={item.label}
                  className="rounded-xl border border-slate-200 bg-white p-3 shadow-2xs"
                >
                  <p className="text-xs font-medium text-slate-500">{item.label}</p>
                  <p className="mt-0.5 text-base font-extrabold text-slate-900">{item.value}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-5">
            <Card className="border-slate-200 shadow-lg">
              <CardHeader className="border-b border-slate-100 bg-slate-900 text-white rounded-t-xl">
                <CardTitle className="text-white flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-teal-400" />
                  Unified Role Architecture
                </CardTitle>
                <CardDescription className="text-slate-300">
                  Isolated server-side access controls for every academic stakeholder
                </CardDescription>
              </CardHeader>
              <CardContent className="divide-y divide-slate-100 p-0">
                {[
                  {
                    role: "Admin",
                    desc: "Manage users, departments, AR2025 subjects, teacher allocations & mark weights.",
                    icon: <ShieldCheck className="h-4 w-4 text-blue-700" />,
                  },
                  {
                    role: "Head of Department (HOD)",
                    desc: "Monitor department attendance, subject progress, risk alerts & publish notices.",
                    icon: <BarChart3 className="h-4 w-4 text-teal-600" />,
                  },
                  {
                    role: "Faculty / Teacher",
                    desc: "Mark attendance, grade assignments & labs, run timed quizzes, review risk.",
                    icon: <BookOpenCheck className="h-4 w-4 text-indigo-600" />,
                  },
                  {
                    role: "Student",
                    desc: "Track attendance, submit labs & assignments, attempt quizzes, earn certificates.",
                    icon: <Users className="h-4 w-4 text-sky-600" />,
                  },
                ].map((r) => (
                  <div key={r.role} className="flex items-start gap-3 p-4">
                    <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100">
                      {r.icon}
                    </div>
                    <div>
                      <p className="text-sm font-bold text-slate-900">{r.role}</p>
                      <p className="text-xs text-slate-600">{r.desc}</p>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      {/* Certificate Verification Section */}
      <section id="verify" className="mx-auto max-w-4xl px-4 py-14 sm:px-6">
        <Card className="border-slate-200">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Award className="h-5 w-5 text-teal-600" />
              Course Completion Certificate Verification
            </CardTitle>
            <CardDescription>
              Enter a unique AssessFlowAI verification ID (e.g., AF-2025-CS25301-...) to confirm
              authenticity.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleVerify} className="flex flex-col gap-3 sm:flex-row">
              <Input
                value={verifyCode}
                onChange={(e) => setVerifyCode(e.target.value)}
                placeholder="Enter Verification ID (e.g., AF-2025-CS25301-XXXXXXXX)"
                className="font-mono text-xs sm:text-sm"
              />
              <Button type="submit" disabled={verifying} className="shrink-0">
                <Search className="h-4 w-4" />
                {verifying ? "Verifying..." : "Verify ID"}
              </Button>
            </form>

            {verifyError && (
              <p className="mt-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
                {verifyError}
              </p>
            )}

            {verifiedCert && (
              <div className="mt-4 rounded-xl border border-teal-200 bg-teal-50/60 p-4">
                <div className="flex items-center gap-2 text-teal-800">
                  <CheckCircle2 className="h-5 w-5 text-teal-600" />
                  <p className="text-sm font-bold">Verified Authentic Certificate</p>
                </div>
                <div className="mt-3 grid gap-2 text-xs text-slate-700 sm:grid-cols-2">
                  <p>
                    <span className="font-semibold">Student:</span> {verifiedCert.studentName} (
                    {verifiedCert.registerNumber})
                  </p>
                  <p>
                    <span className="font-semibold">Department:</span> {verifiedCert.department}
                  </p>
                  <p>
                    <span className="font-semibold">Course:</span> {verifiedCert.title}
                  </p>
                  <p>
                    <span className="font-semibold">Grade Achieved:</span>{" "}
                    <Badge variant="teal">{verifiedCert.gradeAchieved}</Badge>
                  </p>
                  <p className="sm:col-span-2">
                    <span className="font-semibold">Assessment Summary:</span>{" "}
                    {verifiedCert.scoreSummary}
                  </p>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </section>
    </div>
  );
}
