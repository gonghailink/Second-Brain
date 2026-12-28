import { describe, it, expect } from "vitest";
import { parseClassification } from "../../src/capture/classify";

const DEFAULT = { importance: 3, canonical: false, kind: null };

describe("brain229 classify verdict depth face", () => {
  it("flat producer verdict and brackets inside strings pass intact", () => {
    expect(parseClassification('{"importance":5,"canonical":true,"kind":"episodic"}'))
      .toEqual({ importance: 5, canonical: true, kind: "episodic" });
    // Brackets/escaped quotes inside a string value are not nesting.
    expect(parseClassification('{"importance":4,"canonical":true,"kind":"semantic [[[[[[[[[ \\"x\\""}'))
      .toEqual({ importance: 4, canonical: true, kind: "semantic" });
  });

  it("deep array nesting in an unknown field reads as no verdict, never mined", () => {
    const bomb = `{"importance":5,"canonical":true,"kind":"semantic","x":${"[".repeat(1500)}${"]".repeat(1500)}}`;
    expect(bomb.length).toBeLessThanOrEqual(4096);
    expect(parseClassification(bomb)).toEqual(DEFAULT);
    // Unclosed deep nesting must not reach the regex fallback either.
    expect(parseClassification(`{"importance":5,"canonical":true,"x":${"[".repeat(100)}`)).toEqual(DEFAULT);
  });

  it("at-cap depth 8 scans through, depth 9 rejects", () => {
    const atCap = `{"importance":2,"canonical":false,"kind":"semantic","x":${"[".repeat(7)}1${"]".repeat(7)}}`;
    expect(parseClassification(atCap)).toEqual({ importance: 2, canonical: false, kind: "semantic" });
    const overCap = `{"importance":2,"canonical":false,"kind":"semantic","x":${"[".repeat(8)}1${"]".repeat(8)}}`;
    expect(parseClassification(overCap)).toEqual(DEFAULT);
  });
});
