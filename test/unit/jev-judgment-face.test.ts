import { describe, it, expect } from "vitest";
import { parseJevJudgment } from "../../src/jev/criteria";

// Brain139: judgment reply face — coercion masquerades and the
// fail-open hard_gate default are refused; clean replies unchanged.
const reply = (o: Record<string, unknown>) => JSON.stringify({
  verdict: "PASS", score: 0.9,
  breakdown: { coverage: 0.9, hardness: 0.9, consistency: 0.9, timeliness: 0.9 },
  hard_gate: "PASS", prediction_issue: false, reasons: ["ok"], risks: [],
  ...o,
});

describe("parseJevJudgment producer-shape face (brain139)", () => {
  it("non-string or unrecognized hard_gate throws instead of defaulting PASS", () => {
    for (const hard_gate of [123, null, ["FAIL"], "UNKNOWN", "", "FAIL\uD800"]) {
      expect(() => parseJevJudgment(reply({ hard_gate }))).toThrow();
    }
    expect(parseJevJudgment(reply({ hard_gate: "FAIL(未打标)" })).verdict).toBe("reject");
    expect(parseJevJudgment(reply({})).verdict).toBe("pass");
  });

  it("breakdown coercion shapes throw; exact numbers clamp as before", () => {
    for (const coverage of ["0.9", true, [0.9], null]) {
      expect(() => parseJevJudgment(reply({
        breakdown: { coverage, hardness: 0.9, consistency: 0.9, timeliness: 0.9 },
      }))).toThrow();
    }
    expect(() => parseJevJudgment(reply({ breakdown: "x" }))).toThrow();
    expect(() => parseJevJudgment(reply({ breakdown: undefined }))).toThrow();
    const j = parseJevJudgment(reply({
      breakdown: { coverage: 2, hardness: 0.9, consistency: 0.9, timeliness: 0.9 },
    }));
    expect(j.breakdown.coverage).toBe(1);
  });

  it("reasons/risks bounded clean, modelScore range-checked, oversized reply refused", () => {
    const j = parseJevJudgment(reply({
      score: 999,
      reasons: ["bad\uD800", "好😀".repeat(300), 42, ...Array(30).fill("r")],
      risks: "nope",
    }));
    expect(j.modelScore).toBeNull();
    expect(j.reasons.length).toBeLessThanOrEqual(20);
    expect(j.reasons[0].length).toBeLessThanOrEqual(500);
    expect(j.reasons.join("")).not.toContain("\uFFFD");
    expect(j.risks).toEqual([]);
    expect(() => parseJevJudgment(reply({ reasons: ["x".repeat(70000)] }))).toThrow();
  });
});
