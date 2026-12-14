import crypto from "node:crypto";
import { prisma } from "@/lib/prisma";
import {
  scoreToAR2025Grade,
  syncStudentSubjectInternal,
} from "@/services/internal-marks.service";
import { notifyUser } from "@/services/notification.service";

export function generateCertificateCode(subjectCode: string): string {
  const clean = subjectCode.replace(/[^A-Z0-9]/gi, "").toUpperCase().slice(0, 8);
  const suffix = crypto.randomBytes(4).toString("hex").toUpperCase();
  return `AF-2025-${clean}-${suffix}`;
}

export function formatCertificateSummary(
  totalMarks: number,
  maxMarks: number,
  attendancePct: number
): string {
  const pct = maxMarks > 0 ? (totalMarks / maxMarks) * 100 : 0;
  return `${totalMarks.toFixed(1)} / ${maxMarks} (${pct.toFixed(1)}%) • Attendance ${attendancePct.toFixed(1)}%`;
}

/**
 * Keep an already-issued certificate synchronized with live InternalAssessment data
 * whenever marks or attendance are updated, ensuring Teacher, Student, and Verify views match.
 */
export async function syncExistingCertificate(studentId: string, subjectId: string) {
  const existing = await prisma.certificate.findUnique({
    where: { studentId_subjectId: { studentId, subjectId } },
  });
  if (!existing) return null;

  const [subject, internal] = await Promise.all([
    prisma.subject.findUnique({ where: { id: subjectId } }),
    prisma.internalAssessment.findUnique({
      where: { studentId_subjectId: { studentId, subjectId } },
    }),
  ]);
  if (!subject || !internal) return existing;

  const maxMarks = subject.internalMaxMarks || 40;
  const pct = maxMarks > 0 ? (internal.totalMarks / maxMarks) * 100 : 0;
  const gradeInfo = scoreToAR2025Grade(pct, internal.attendancePct);

  return prisma.certificate.update({
    where: { id: existing.id },
    data: {
      title: `${subject.code} — ${subject.name}`,
      gradeAchieved: gradeInfo.grade,
      internalMarks: internal.totalMarks,
      maxMarks,
      attendancePct: internal.attendancePct,
      scoreSummary: formatCertificateSummary(internal.totalMarks, maxMarks, internal.attendancePct),
    },
  });
}

export async function issueCertificateIfEligible(
  studentId: string,
  subjectId: string,
  options: { allowExistingReturn?: boolean } = {}
) {
  const [student, subject, enrollment, existing] = await Promise.all([
    prisma.studentProfile.findUnique({ where: { id: studentId }, include: { user: true } }),
    prisma.subject.findUnique({ where: { id: subjectId } }),
    prisma.enrollment.findFirst({ where: { studentId, subjectId } }),
    prisma.certificate.findUnique({
      where: { studentId_subjectId: { studentId, subjectId } },
    }),
  ]);

  if (!student || !subject) {
    return { issued: false, reason: "Student or subject record does not exist." };
  }

  if (!enrollment) {
    return { issued: false, reason: "Student is not enrolled in this subject." };
  }

  // Always recalculate from live records before validating eligibility
  const internal = await syncStudentSubjectInternal(studentId, subjectId);
  if (!internal) {
    return { issued: false, reason: "Missing assessment record for this subject." };
  }

  if (existing) {
    const synced = await syncExistingCertificate(studentId, subjectId);
    if (options.allowExistingReturn) {
      return { issued: true, certificate: synced ?? existing, alreadyExists: true };
    }
    return {
      issued: false,
      alreadyExists: true,
      certificate: synced ?? existing,
      reason: `Certificate already issued (${existing.verificationCode}). Duplicate generation is prevented.`,
    };
  }

  const maxMarks = subject.internalMaxMarks || 40;
  const pct = (internal.totalMarks / maxMarks) * 100;
  if (!internal.isExamEligible || internal.attendancePct < 80) {
    return {
      issued: false,
      reason: `Attendance is ${internal.attendancePct.toFixed(1)}%. Minimum 80% AR2025 attendance is required for certification.`,
    };
  }
  if (pct < 50) {
    return {
      issued: false,
      reason: `Internal score is ${internal.totalMarks.toFixed(1)}/${maxMarks} (${pct.toFixed(1)}%). Minimum 50% is required for certification.`,
    };
  }

  const gradeInfo = scoreToAR2025Grade(pct, internal.attendancePct);
  const certificate = await prisma.certificate.create({
    data: {
      verificationCode: generateCertificateCode(subject.code),
      studentId,
      subjectId,
      courseId: subject.courseId,
      title: `${subject.code} — ${subject.name}`,
      gradeAchieved: gradeInfo.grade,
      internalMarks: internal.totalMarks,
      maxMarks,
      attendancePct: internal.attendancePct,
      scoreSummary: formatCertificateSummary(internal.totalMarks, maxMarks, internal.attendancePct),
    },
  });

  await notifyUser({
    userId: student.userId,
    title: "Course Certificate Issued",
    message: `Your certificate for ${subject.code} (${subject.name}) is ready. Verification ID: ${certificate.verificationCode}`,
    type: "CERTIFICATE",
    link: "/student?tab=certificates",
  });

  return { issued: true, certificate, alreadyExists: false };
}
