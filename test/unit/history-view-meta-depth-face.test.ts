import { describe, it, expect } from "vitest";
import { parseHistoryViewObject } from "../../src/memory/history-view";

describe("brain231 history-view meta depth face", () => {
  it("producer shape and brackets inside strings retained", () => {
    const raw = JSON.stringify({
      cause: 'a[b]{c}"d\\e',
      hold: { reasons: ["held:review"] },
      valid_until: 1798438400000,
    });
    expect(parseHistoryViewObject(raw)).toEqual({
      cause: 'a[b]{c}"d\\e',
      hold: { reasons: ["held:review"] },
      valid_until: 1798438400000,
    });
  });

  it("depth bombs read absent whole, valid sibling fields not salvaged", () => {
    const arrayBomb = `{"cause":"supersede","u":${"[".repeat(5000)}${"]".repeat(5000)}}`;
    const objectBomb = `{"cause":"supersede","u":${'{"a":'.repeat(100)}1${"}".repeat(100)}}`;
    expect(parseHistoryViewObject(arrayBomb)).toEqual({});
    expect(parseHistoryViewObject(objectBomb)).toEqual({});
  });

  it("at-cap depth 8 passes, depth 9 rejected", () => {
    const atCap = `{"cause":"supersede","u":${"[".repeat(7)}1${"]".repeat(7)}}`;
    const overCap = `{"cause":"supersede","u":${"[".repeat(8)}1${"]".repeat(8)}}`;
    expect(parseHistoryViewObject(atCap)).toEqual({ cause: "supersede" });
    expect(parseHistoryViewObject(overCap)).toEqual({});
  });
});
