/**
 * Brain205: jev reply byte cap did not bound nesting depth or the
 * reasons/risks scan (dirty lines never hit the 20-line break).
 */
import { describe, it, expect } from "vitest";
import { parseJevJudgment } from "../../src/jev/criteria";

const base = {
  verdict: "PASS", score: 0.9,
  breakdown: { coverage: 0.9, hardness: 0.9, consistency: 0.9, timeliness: 0.9 },
  hard_gate: "PASS", prediction_issue: false, reasons: ["ok"], risks: [] as string[],
};

describe("jev reply depth face (brain205)", () => {
  it("keeps clean astral text with braces inside strings", () => {
    const j = parseJevJudgment(JSON.stringify({ ...base, reasons: ["理由{[(😀)]} \"引\u0022"] }));
    expect(j.verdict).toBe("pass");
    expect(j.reasons).toEqual(["理由{[(😀)]} \"引\""]);
  });

  it("rejects unknown-field nesting beyond depth 32", () => {
    let deep: unknown = 1;
    for (let i = 0; i < 40; i++) deep = { a: deep };
    expect(() => parseJevJudgment(JSON.stringify({ ...base, extra: deep }))).toThrow(/nested too deep/);
    let shallow: unknown = 1;
    for (let i = 0; i < 10; i++) shallow = { a: shallow };
    expect(parseJevJudgment(JSON.stringify({ ...base, extra: shallow })).verdict).toBe("pass");
  });

  it("bounds the reasons scan to the first 1024 entries", () => {
    const reasons = [...Array.from({ length: 2000 }, () => "bad\uFFFD"), "late-valid"];
    const j = parseJevJudgment(JSON.stringify({ ...base, reasons }));
    expect(j.reasons).toEqual([]);
    const early = parseJevJudgment(JSON.stringify({ ...base, reasons: ["bad\uFFFD", "early-valid"] }));
    expect(early.reasons).toEqual(["early-valid"]);
  });
});
