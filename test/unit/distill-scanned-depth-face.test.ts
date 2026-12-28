import { describe, expect, it } from "vitest";
import { parseScannedCounts } from "../../src/recall/distill";

// Brain222: the 64Ki scanned-counts cap left nesting depth unbounded — a
// corrupt blob could hand JSON.parse a depth bomb on every distillation
// read. Over-deep reads absent (null); brackets inside strings do not count.
describe("distill scanned counts depth face", () => {
  it("keeps clean flat counts", () => {
    expect(parseScannedCounts("[120,3,null,0]", 3)).toEqual({ total: 120, counts: [3, 0, 0] });
    expect(parseScannedCounts("[0]", 0)).toEqual({ total: 0, counts: [] });
  });

  it("rejects depth bombs whole, at-cap nesting still parses", () => {
    const nest = (n: number) => "[".repeat(n) + "1" + "]".repeat(n);
    expect(parseScannedCounts(nest(8), 0)).toBeNull(); // parses, non-producer shape
    expect(parseScannedCounts(nest(9), 0)).toBeNull();
    expect(parseScannedCounts(nest(2000), 0)).toBeNull();
    expect(parseScannedCounts('{"a":'.repeat(100) + "1" + "}".repeat(100), 0)).toBeNull();
    // Brackets inside a string are text, not nesting (still non-producer).
    expect(parseScannedCounts('["[[[[[[[[[["]', 0)).toBeNull();
    expect(parseScannedCounts("[7,2]", 1)).toEqual({ total: 7, counts: [2] });
  });
});
