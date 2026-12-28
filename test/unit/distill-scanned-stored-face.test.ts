import { describe, expect, it } from "vitest";
import { parseScannedCounts } from "../../src/recall/distill";

describe("brain192 distill scanned stored face", () => {
  it("keeps clean producer shape, null SUM reads zero", () => {
    expect(parseScannedCounts("[120,3,null,0]", 3)).toEqual({ total: 120, counts: [3, 0, 0] });
    expect(parseScannedCounts("[0]", 0)).toEqual({ total: 0, counts: [] });
  });
  it("corrupt, oversized and wrong-length blobs read absent, never throw", () => {
    expect(parseScannedCounts("not json", 1)).toBeNull();
    expect(parseScannedCounts("[1,2", 1)).toBeNull();
    expect(parseScannedCounts("x".repeat(65537), 1)).toBeNull();
    expect(parseScannedCounts("[10,1,2]", 1)).toBeNull();
    expect(parseScannedCounts("[10]", 1)).toBeNull();
    expect(parseScannedCounts('{"total":10}', 0)).toBeNull();
    expect(parseScannedCounts(42, 0)).toBeNull();
  });
  it("dirty cells never impersonate exact df", () => {
    for (const raw of ['[10,-1]', '[10,1.5]', '[10,"3"]', '[10,true]', '[-5,1]', '[10,9007199254740993]']) {
      expect(parseScannedCounts(raw, 1)).toBeNull();
    }
  });
});
