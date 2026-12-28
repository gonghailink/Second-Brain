import { describe, it, expect } from "vitest";
import { parseStoredConfigBlob } from "../../src/config";

// Brain212: parseStoredConfigBlob capped chars (64Ki) but not nesting --
// a corrupt/hand-edited KV blob could nest an unknown key thousands deep
// inside the budget and hand JSON.parse a depth bomb, though every
// admitted value is a flat number or string.
describe("config blob depth face (brain212)", () => {
  it("flat overrides and brackets inside strings parse whole", () => {
    expect(parseStoredConfigBlob('{"RECENCY_FLOOR":0.4,"UI_LANGUAGE":"zh"}'))
      .toEqual({ RECENCY_FLOOR: 0.4, UI_LANGUAGE: "zh" });
    // Brackets/escaped quotes inside a string value are not nesting.
    const raw = JSON.stringify({ PUSH_CONTACT: "https://example.com/[[[{{{\\\"", RECENCY_FLOOR: 0.4 });
    expect(parseStoredConfigBlob(raw)?.RECENCY_FLOOR).toBe(0.4);
  });

  it("over-deep nesting reads as no overrides, at-cap still parses", () => {
    const nest = (n: number) => `{"RECENCY_FLOOR":0.4,"x":${"[".repeat(n)}1${"]".repeat(n)}}`;
    expect(parseStoredConfigBlob(nest(100))).toBeNull();
    expect(parseStoredConfigBlob(nest(5000))).toBeNull();
    // Depth 8 total (outer record + 7 arrays) is within the cap; the
    // unknown key is then dropped per-key as before.
    expect(parseStoredConfigBlob(nest(7))).toEqual({ RECENCY_FLOOR: 0.4 });
    expect(parseStoredConfigBlob(nest(8))).toBeNull();
  });

  it("object nesting and escaped quotes do not fool the scan", () => {
    const deepObj = `{"x":${'{"a":'.repeat(50)}1${"}".repeat(50)}}`;
    expect(parseStoredConfigBlob(deepObj)).toBeNull();
    const raw = '{"PUSH_CONTACT":"a\\"[[[[[[[[[[","RECENCY_FLOOR":0.4}';
    expect(parseStoredConfigBlob(raw)?.RECENCY_FLOOR).toBe(0.4);
  });
});
