import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  assertTeacherAssignedToSubject,
  handleApiError,
  requireApiAuth,
} from "@/lib/rbac";
import { attendanceBatchSchema } from "@/lib/validators";
import { syncStudentSubjectInternal } from "@/services/internal-marks.service";
import { syncStudentSubjectRisk } from "@/services/risk-engine.service";
import { generateStudentSubjectAnalytics } from "@/services/analytics.service";
import { notifyUser } from "@/services/notification.service";

export async function POST(request: Request) {
  try {
    const user = await requireApiAuth(["TEACHER"]);
    const body = await request.json();
    const parsed = attendanceBatchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid attendance payload" },
        { status: 400 }
      );
    }

    const { subjectId, date, period, records } = parsed.data;
    await assertTeacherAssignedToSubject(user.teacherProfileId, subjectId);

    const parsedDate = new Date(date);
    parsedDate.setHours(9, 0, 0, 0);

    for (const rec of records) {
      await prisma.attendance.upsert({
        where: {
          studentId_subjectId_date_period: {
            studentId: rec.studentId,
            subjectId,
            date: parsedDate,
            period,
          },
        },
        update: {
          status: rec.status,
          remarks: rec.remarks ?? null,
          markedById: user.userId,
        },
        create: {
          studentId: rec.studentId,
          subjectId,
          date: parsedDate,
          period,
          status: rec.status,
          remarks: rec.remarks ?? null,
          markedById: user.userId,
        },
      });

      const updatedInternal = await syncStudentSubjectInternal(rec.studentId, subjectId);
      await syncStudentSubjectRisk(rec.studentId, subjectId);
      await generateStudentSubjectAnalytics(rec.studentId, subjectId);

      if (updatedInternal && updatedInternal.attendancePct < 80) {
        const student = await prisma.studentProfile.findUnique({
          where: { id: rec.studentId },
          select: { userId: true },
        });
        if (student) {
          await notifyUser({
            userId: student.userId,
            title: "Attendance Below AR2025 80% Threshold",
            message: `Your attendance dropped to ${updatedInternal.attendancePct.toFixed(1)}%. Please ensure regular attendance.`,
            type: "ATTENDANCE",
            link: "/student?tab=attendance",
          });
        }
      }
    }

    return NextResponse.json({ ok: true, count: records.length });
  } catch (error) {
    return handleApiError(error);
  }
}
