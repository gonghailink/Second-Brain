/**
 * Brain204: jev reasons/risks/hard_gate rejected lone surrogates but
 * let U+FFFD/control chars into the judgment of record verbatim.
 */
import { describe, it, expect } from "vitest";
import { parseJevJudgment } from "../../src/jev/criteria";

const reply = (o: Record<string, unknown>) => JSON.stringify({
  verdict: "PASS", score: 0.9,
  breakdown: { coverage: 0.9, hardness: 0.9, consistency: 0.9, timeliness: 0.9 },
  hard_gate: "PASS", prediction_issue: false, reasons: ["ok"], risks: [],
  ...o,
});

describe("jev reply dirty text face (brain204)", () => {
  it("keeps clean astral reasons/risks and hard gate", () => {
    const j = parseJevJudgment(reply({
      hard_gate: "FAIL(未打标📋)",
      reasons: ["覆盖不足😀"], risks: ["时效风险"],
    }));
    expect(j.verdict).toBe("reject");
    expect(j.hardGate).toBe("FAIL(未打标📋)");
    expect(j.reasons).toEqual(["覆盖不足😀"]);
    expect(j.risks).toEqual(["时效风险"]);
  });

  it("drops dirty reason/risk lines, zero U+FFFD out", () => {
    const j = parseJevJudgment(reply({
      reasons: ["bad\uFFFD", "bell\u0007", "two\nlines", "好理由"],
      risks: ["bad\uFFFD", "del\u007f", "真风险"],
    }));
    expect(j.reasons).toEqual(["好理由"]);
    expect(j.risks).toEqual(["真风险"]);
    expect(JSON.stringify(j)).not.toContain("\uFFFD");
  });

  it("dirty hard_gate throws instead of entering the record", () => {
    for (const hard_gate of ["FAIL(\uFFFD)", "PASS\u0007", "FAIL\n(未打标)"]) {
      expect(() => parseJevJudgment(reply({ hard_gate }))).toThrow();
    }
  });
});
