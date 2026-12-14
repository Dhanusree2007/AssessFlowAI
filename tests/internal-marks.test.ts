import { describe, expect, it } from "vitest";
import {
  calculateInternalMarks,
  computeAR2025AttendanceBandPoints,
  scoreToAR2025Grade,
} from "@/services/internal-marks.service";

describe("Internal Assessment Engine (out of 40 + AR2025)", () => {
  it("computes default 8+8+8+8+8 = 40 marks accurately", () => {
    const result = calculateInternalMarks({
      assignmentPct: 100,
      quizPct: 75,
      caseStudyPct: 50,
      labPct: 100,
      attendancePct: 90,
    });

    expect(result.assignmentMarks).toBe(8);
    expect(result.quizMarks).toBe(6);
    expect(result.caseStudyMarks).toBe(4);
    expect(result.labMarks).toBe(8);
    expect(result.attendanceMarks).toBe(7.2);
    expect(result.totalMarks).toBe(33.2);
    expect(result.maxTotalMarks).toBe(40);
    expect(result.isExamEligible).toBe(true);
  });

  it("supports custom college regulation weight configurations", () => {
    const result = calculateInternalMarks(
      {
        assignmentPct: 80,
        quizPct: 90,
        caseStudyPct: 100,
        labPct: 50,
        attendancePct: 100,
      },
      { assignment: 10, quiz: 10, caseStudy: 5, lab: 10, attendance: 5 }
    );

    expect(result.assignmentMarks).toBe(8);
    expect(result.quizMarks).toBe(9);
    expect(result.caseStudyMarks).toBe(5);
    expect(result.labMarks).toBe(5);
    expect(result.attendanceMarks).toBe(5);
    expect(result.totalMarks).toBe(32);
    expect(result.maxTotalMarks).toBe(40);
  });

  it("enforces AR2025 Clause 11.3 attendance bands and 80% eligibility gate", () => {
    expect(computeAR2025AttendanceBandPoints(78)).toBe(0);
    expect(computeAR2025AttendanceBandPoints(82)).toBe(1);
    expect(computeAR2025AttendanceBandPoints(88)).toBe(2);
    expect(computeAR2025AttendanceBandPoints(93)).toBe(3);
    expect(computeAR2025AttendanceBandPoints(97)).toBe(5);

    const ineligible = calculateInternalMarks(
      {
        assignmentPct: 100,
        quizPct: 100,
        caseStudyPct: 100,
        labPct: 100,
        attendancePct: 76,
      },
      undefined,
      "AR2025_BANDS",
      80
    );
    expect(ineligible.attendanceMarks).toBe(0);
    expect(ineligible.isExamEligible).toBe(false);

    const condoned = calculateInternalMarks(
      {
        assignmentPct: 100,
        quizPct: 100,
        caseStudyPct: 100,
        labPct: 100,
        attendancePct: 74,
        medicalCondonation: true,
      },
      undefined,
      "AR2025_BANDS",
      80
    );
    expect(condoned.isExamEligible).toBe(true);
  });

  it("maps AR2025 absolute grades and Shortage of Attendance (SA)", () => {
    expect(scoreToAR2025Grade(95, 92).grade).toBe("S");
    expect(scoreToAR2025Grade(85, 88).grade).toBe("A+");
    expect(scoreToAR2025Grade(45, 90).grade).toBe("U");
    expect(scoreToAR2025Grade(95, 75).grade).toBe("SA");
  });
});
