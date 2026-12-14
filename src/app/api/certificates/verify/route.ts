import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { syncExistingCertificate } from "@/services/certificate.service";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const code = searchParams.get("code")?.trim().toUpperCase();
  if (!code) {
    return NextResponse.json({ error: "Verification code is required" }, { status: 400 });
  }

  let cert = await prisma.certificate.findUnique({
    where: { verificationCode: code },
    include: {
      student: {
        select: {
          registerNumber: true,
          user: { select: { name: true } },
          department: { select: { name: true, code: true } },
        },
      },
      subject: { select: { code: true, name: true, credits: true } },
    },
  });

  if (!cert) {
    return NextResponse.json({ valid: false, error: "Certificate verification ID not found" }, { status: 404 });
  }

  // Ensure returned certificate reflects live InternalAssessment data
  if (cert.subjectId) {
    const synced = await syncExistingCertificate(cert.studentId, cert.subjectId);
    if (synced) {
      cert = {
        ...cert,
        gradeAchieved: synced.gradeAchieved,
        internalMarks: synced.internalMarks,
        maxMarks: synced.maxMarks,
        attendancePct: synced.attendancePct,
        scoreSummary: synced.scoreSummary,
      };
    }
  }

  return NextResponse.json({
    valid: true,
    certificate: {
      verificationCode: cert.verificationCode,
      title: cert.title,
      gradeAchieved: cert.gradeAchieved,
      internalMarks: cert.internalMarks,
      maxMarks: cert.maxMarks,
      attendancePct: cert.attendancePct,
      scoreSummary: cert.scoreSummary,
      issuedAt: cert.issuedAt,
      studentName: cert.student.user.name,
      registerNumber: cert.student.registerNumber,
      department: cert.student.department.name,
      subject: cert.subject,
    },
  });
}
