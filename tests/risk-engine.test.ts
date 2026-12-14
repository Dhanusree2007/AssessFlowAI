import { describe, expect, it } from "vitest";
import { evaluateAcademicRisk } from "@/services/risk-engine.service";

describe("Explainable Academic Risk Engine", () => {
  it("flags HIGH risk with transparent reasons when attendance < 75% and assignments are missing", () => {
    const res = evaluateAcademicRisk({
      attendancePct: 72,
      internalMarksPct: 48,
      missingAssignmentsCount: 2,
      recentScoreDeltaPct: -15,
    });

    expect(res.riskLevel).toBe("HIGH");
    expect(res.reasons.length).toBeGreaterThanOrEqual(3);
    expect(res.recommendedActions.length).toBeGreaterThanOrEqual(3);
    expect(res.advisoryNote.toLowerCase()).toContain("belong to the course instructor");
  });

  it("returns LOW risk when student satisfies AR2025 attendance and continuous marks", () => {
    const res = evaluateAcademicRisk({
      attendancePct: 92,
      internalMarksPct: 84,
      missingAssignmentsCount: 0,
      recentScoreDeltaPct: 6,
    });

    expect(res.riskLevel).toBe("LOW");
    expect(res.reasons).toHaveLength(0);
  });
});
