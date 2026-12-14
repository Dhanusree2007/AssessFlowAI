"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowRight, GraduationCap, Lock, Mail, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";

const DEMO_ACCOUNTS = [
  { role: "Admin", email: "admin@assessflow.edu", pass: "Admin@1234", badge: "Institution Admin" },
  { role: "HOD (CSE)", email: "hod.cse@assessflow.edu", pass: "Hod@12345", badge: "Dept Head" },
  { role: "Teacher", email: "faculty.ananya@assessflow.edu", pass: "Teacher@123", badge: "Faculty" },
  { role: "Student", email: "aarav.25cs001@assessflow.edu", pass: "Student@123", badge: "High Performer" },
  { role: "Student (Risk)", email: "rohan.25cs003@assessflow.edu", pass: "Student@123", badge: "Support Demo" },
];

export function LoginForm({ showDemoAccounts }: { showDemoAccounts: boolean }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Authentication failed");
        return;
      }
      router.push(data.redirectTo);
      router.refresh();
    } catch {
      setError("Network error while signing in. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col justify-center bg-slate-50 px-4 py-10 sm:px-6">
      <div className="mx-auto w-full max-w-5xl grid gap-8 lg:grid-cols-12 lg:items-center">
        {/* Left Brand Column */}
        <div className="lg:col-span-5 space-y-5">
          <Link href="/" className="inline-flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-900 text-white shadow-sm">
              <GraduationCap className="h-5 w-5 text-teal-400" />
            </div>
            <div>
              <p className="text-lg font-extrabold tracking-tight text-slate-900">AssessFlowAI</p>
              <p className="text-xs font-medium text-teal-700">From Performance to Potential</p>
            </div>
          </Link>

          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
            Academic Assessment & Support Portal
          </h1>
          <p className="text-sm leading-relaxed text-slate-600">
            Sign in with your institutional credentials. AssessFlowAI automatically routes you to
            your authorized Admin, HOD, Teacher, or Student workspace.
          </p>

          <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-2">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-900">
              <ShieldCheck className="h-4 w-4 text-teal-600" />
              Enterprise Academic Security
            </div>
            <p className="text-xs text-slate-600">
              HTTP-only signed sessions, server-side role verification, isolated student records, and
              locked quiz answer keys until closing time.
            </p>
          </div>
        </div>

        {/* Right Login Form & Demo Helper */}
        <div className="lg:col-span-7 space-y-4">
          <Card className="border-slate-200 shadow-md">
            <CardHeader>
              <CardTitle className="text-xl">Sign in to AssessFlowAI</CardTitle>
              <CardDescription>
                Enter your institutional email address and password
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                    Institutional Email
                  </label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
                    <Input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="name@assessflow.edu"
                      className="pl-9"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                    Password
                  </label>
                  <div className="relative">
                    <Lock className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
                    <Input
                      type="password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className="pl-9"
                    />
                  </div>
                </div>

                {error && (
                  <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">
                    {error}
                  </div>
                )}

                <Button type="submit" disabled={loading} className="w-full h-11">
                  {loading ? "Authenticating..." : "Sign In"}
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </form>
            </CardContent>
          </Card>

          {showDemoAccounts && (
            <Card className="border-blue-200/80 bg-blue-50/40">
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-sm text-slate-900">
                    Seeded Testing Accounts (Demo Mode)
                  </CardTitle>
                  <Badge variant="default">Click to Fill</Badge>
                </div>
                <CardDescription>
                  Enabled via NEXT_PUBLIC_ENABLE_DEMO_LOGIN for testing all four roles
                </CardDescription>
              </CardHeader>
              <CardContent className="grid gap-2 sm:grid-cols-2">
                {DEMO_ACCOUNTS.map((acc) => (
                  <button
                    key={acc.email}
                    type="button"
                    onClick={() => {
                      setEmail(acc.email);
                      setPassword(acc.pass);
                      setError(null);
                    }}
                    className="flex flex-col rounded-lg border border-slate-200 bg-white p-2.5 text-left transition hover:border-blue-400 hover:bg-blue-50/40 cursor-pointer"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-900">{acc.role}</span>
                      <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
                        {acc.badge}
                      </span>
                    </div>
                    <span className="mt-1 truncate font-mono text-[11px] text-slate-500">
                      {acc.email}
                    </span>
                  </button>
                ))}
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
