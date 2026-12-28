import { describe, it, expect } from "vitest";
import { parseClassification } from "../../src/capture/classify";

describe("brain140 classify verdict face", () => {
  it("coercing importance shapes fall to default 3, never verbatim", () => {
    for (const bad of ['"5"', "true", "[5]", "3.5", "0", "6", "null", '"critical"']) {
      const r = parseClassification(`{"importance":${bad},"canonical":true,"kind":"semantic"}`);
      expect(r.importance).toBe(3);
      expect(typeof r.importance).toBe("number");
      expect(r.canonical).toBe(true);
      expect(r.kind).toBe("semantic");
    }
  });

  it("genuine verdicts pass; canonical only strict true", () => {
    expect(parseClassification('{"importance":5,"canonical":true,"kind":"episodic"}'))
      .toEqual({ importance: 5, canonical: true, kind: "episodic" });
    expect(parseClassification('{"importance":1,"canonical":"true","kind":"semantic"}'))
      .toEqual({ importance: 1, canonical: false, kind: "semantic" });
  });

  it("regex fallback does not mine longer/decimal numbers; oversized reply not parsed", () => {
    // No closing brace -> fallback path; 55/3.5 must not mine as 5/3.
    expect(parseClassification('{"importance":55,"canonical":true').importance).toBe(3);
    expect(parseClassification('{"importance":3.5,"canonical":false').importance).toBe(3);
    expect(parseClassification('{"importance":4,"canonical":true').importance).toBe(4);
    const huge = "x".repeat(5000) + '{"importance":5,"canonical":true,"kind":"semantic"}';
    expect(parseClassification(huge)).toEqual({ importance: 3, canonical: false, kind: null });
  });
});
