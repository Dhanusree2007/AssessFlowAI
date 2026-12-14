import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { handleApiError, requireApiAuth } from "@/lib/rbac";

export async function GET() {
  try {
    const user = await requireApiAuth(["TEACHER"]);
    if (!user.teacherProfileId) {
      return NextResponse.json({ error: "Teacher profile not found" }, { status: 404 });
    }

    const teacherAssignments = await prisma.teacherAssignment.findMany({
      where: { teacherId: user.teacherProfileId },
      include: {
        subject: {
          include: {
            department: { select: { code: true, name: true } },
            enrollments: {
              include: {
                student: {
                  include: {
                    user: { select: { id: true, name: true, email: true } },
                  },
                },
              },
            },
            assignments: {
              include: {
                submissions: {
                  include: {
                    student: {
                      select: { id: true, registerNumber: true, user: { select: { name: true } } },
                    },
                  },
                },
              },
              orderBy: { dueDate: "desc" },
            },
            quizzes: {
              include: {
                questions: { orderBy: { orderIndex: "asc" } },
                attempts: {
                  include: {
                    student: {
                      select: { id: true, registerNumber: true, user: { select: { name: true } } },
                    },
                  },
                },
              },
              orderBy: { closesAt: "desc" },
            },
            caseStudies: {
              include: {
                rubrics: { orderBy: { orderIndex: "asc" } },
                submissions: {
                  include: {
                    student: {
                      select: { id: true, registerNumber: true, user: { select: { name: true } } },
                    },
                  },
                },
              },
              orderBy: { dueDate: "desc" },
            },
            labRecords: {
              include: {
                student: {
                  select: { id: true, registerNumber: true, user: { select: { name: true } } },
                },
                evaluationHistory: {
                  orderBy: { createdAt: "desc" },
                },
              },
              orderBy: [{ experimentNo: "asc" }, { submittedAt: "desc" }],
            },
            internalAssessments: {
              include: {
                student: {
                  select: { id: true, registerNumber: true, user: { select: { name: true } } },
                },
              },
            },
            riskIndicators: {
              include: {
                student: {
                  select: { id: true, registerNumber: true, user: { select: { name: true } } },
                },
              },
            },
            performanceMetrics: true,
          },
        },
      },
    });

    const { deriveRecommendedActionsFromReasons } = await import("@/services/risk-engine.service");

    const subjects = teacherAssignments.map((ta) => ({
      ...ta.subject,
      riskIndicators: ta.subject.riskIndicators.map((ri) => ({
        ...ri,
        recommendedActions: deriveRecommendedActionsFromReasons(
          Array.isArray(ri.reasons) ? (ri.reasons as string[]) : []
        ),
      })),
    }));

    const uniqueStudentIds = new Set<string>();
    for (const s of subjects) {
      for (const e of s.enrollments) {
        uniqueStudentIds.add(e.studentId);
      }
    }

    const certificates = await prisma.certificate.findMany({
      where: { subjectId: { in: subjects.map((s) => s.id) } },
      select: {
        id: true,
        studentId: true,
        subjectId: true,
        verificationCode: true,
        gradeAchieved: true,
        internalMarks: true,
        maxMarks: true,
        attendancePct: true,
        scoreSummary: true,
        issuedAt: true,
      },
    });

    return NextResponse.json({
      stats: {
        assignedSubjectsCount: subjects.length,
        totalStudentsCount: uniqueStudentIds.size,
        pendingGradingCount: subjects.reduce(
          (acc, s) =>
            acc +
            s.assignments.reduce(
              (a2, asgn) => a2 + asgn.submissions.filter((sub) => sub.status !== "GRADED").length,
              0
            ) +
            s.labRecords.filter((l) => l.status !== "GRADED").length,
          0
        ),
        atRiskCount: subjects.reduce(
          (acc, s) => acc + s.riskIndicators.filter((r) => r.riskLevel !== "LOW").length,
          0
        ),
      },
      subjects,
      certificates,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
