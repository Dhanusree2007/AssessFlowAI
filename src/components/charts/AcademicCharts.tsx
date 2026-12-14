"use client";

import React from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

export function AttendanceBarChart({
  data,
}: {
  data: { name: string; percentage: number }[];
}) {
  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 10, right: 16, left: -12, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
          <XAxis dataKey="name" tick={{ fontSize: 11, fill: "#475569" }} />
          <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: "#475569" }} unit="%" />
          <Tooltip
            contentStyle={{ borderRadius: 10, borderColor: "#cbd5e1", fontSize: 12 }}
            formatter={(value) => [`${value ?? 0}%`, "Attendance"]}
          />
          <ReferenceLine
            y={80}
            stroke="#0d9488"
            strokeDasharray="4 4"
            label={{ value: "AR2025 80%", position: "right", fill: "#0d9488", fontSize: 10 }}
          />
          <Bar dataKey="percentage" radius={[6, 6, 0, 0]} maxBarSize={44}>
            {data.map((entry, idx) => (
              <Cell key={idx} fill={entry.percentage >= 80 ? "#1d4ed8" : "#e11d48"} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function InternalMarksStackedChart({
  data,
}: {
  data: {
    subject: string;
    assignments: number;
    quizzes: number;
    caseStudy: number;
    lab: number;
    attendance: number;
  }[];
}) {
  return (
    <div className="h-72 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 10, right: 16, left: -12, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
          <XAxis dataKey="subject" tick={{ fontSize: 11, fill: "#475569" }} />
          <YAxis domain={[0, 40]} tick={{ fontSize: 11, fill: "#475569" }} />
          <Tooltip contentStyle={{ borderRadius: 10, borderColor: "#cbd5e1", fontSize: 12 }} />
          <Legend wrapperStyle={{ fontSize: 11 }} />
          <Bar dataKey="assignments" name="Assignments" stackId="a" fill="#1e3a8a" />
          <Bar dataKey="quizzes" name="Quizzes" stackId="a" fill="#2563eb" />
          <Bar dataKey="caseStudy" name="Case Study" stackId="a" fill="#0d9488" />
          <Bar dataKey="lab" name="Lab Record" stackId="a" fill="#14b8a6" />
          <Bar
            dataKey="attendance"
            name="Attendance"
            stackId="a"
            fill="#64748b"
            radius={[6, 6, 0, 0]}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function SubjectProgressChart({
  data,
}: {
  data: { code: string; avgInternalMarks: number; avgAttendancePct: number }[];
}) {
  return (
    <div className="h-72 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 10, right: 16, left: -12, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
          <XAxis dataKey="code" tick={{ fontSize: 11, fill: "#475569" }} />
          <YAxis tick={{ fontSize: 11, fill: "#475569" }} />
          <Tooltip contentStyle={{ borderRadius: 10, borderColor: "#cbd5e1", fontSize: 12 }} />
          <Legend wrapperStyle={{ fontSize: 11 }} />
          <Bar
            dataKey="avgAttendancePct"
            name="Avg Attendance %"
            fill="#0d9488"
            radius={[6, 6, 0, 0]}
            maxBarSize={36}
          />
          <Bar
            dataKey="avgInternalMarks"
            name="Avg Internal (/40)"
            fill="#1d4ed8"
            radius={[6, 6, 0, 0]}
            maxBarSize={36}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function PerformanceTrendLineChart({
  data,
}: {
  data: { label: string; scorePct: number; attendancePct: number }[];
}) {
  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 10, right: 16, left: -12, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
          <XAxis dataKey="label" tick={{ fontSize: 11, fill: "#475569" }} />
          <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: "#475569" }} unit="%" />
          <Tooltip contentStyle={{ borderRadius: 10, borderColor: "#cbd5e1", fontSize: 12 }} />
          <Legend wrapperStyle={{ fontSize: 11 }} />
          <Line
            type="monotone"
            dataKey="scorePct"
            name="Internal Score %"
            stroke="#1d4ed8"
            strokeWidth={2.5}
            dot={{ r: 4 }}
          />
          <Line
            type="monotone"
            dataKey="attendancePct"
            name="Attendance %"
            stroke="#0d9488"
            strokeWidth={2.5}
            dot={{ r: 4 }}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

export function RiskDistributionChart({
  data,
}: {
  data: { level: string; count: number }[];
}) {
  const colors: Record<string, string> = {
    HIGH: "#e11d48",
    MEDIUM: "#d97706",
    LOW: "#0d9488",
  };
  return (
    <div className="h-56 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 10, right: 16, left: -16, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
          <XAxis dataKey="level" tick={{ fontSize: 11, fill: "#475569" }} />
          <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "#475569" }} />
          <Tooltip contentStyle={{ borderRadius: 10, borderColor: "#cbd5e1", fontSize: 12 }} />
          <Bar dataKey="count" name="Students" radius={[6, 6, 0, 0]} maxBarSize={48}>
            {data.map((entry, idx) => (
              <Cell key={idx} fill={colors[entry.level] ?? "#2563eb"} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function StudentComparisonChart({
  data,
}: {
  data: { name: string; internalMarks: number; attendancePct: number }[];
}) {
  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 10, right: 16, left: -12, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
          <XAxis dataKey="name" tick={{ fontSize: 11, fill: "#475569" }} />
          <YAxis tick={{ fontSize: 11, fill: "#475569" }} />
          <Tooltip contentStyle={{ borderRadius: 10, borderColor: "#cbd5e1", fontSize: 12 }} />
          <Legend wrapperStyle={{ fontSize: 11 }} />
          <Bar
            dataKey="internalMarks"
            name="Internal (/40)"
            fill="#1d4ed8"
            radius={[6, 6, 0, 0]}
            maxBarSize={32}
          />
          <Bar
            dataKey="attendancePct"
            name="Attendance %"
            fill="#0d9488"
            radius={[6, 6, 0, 0]}
            maxBarSize={32}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

