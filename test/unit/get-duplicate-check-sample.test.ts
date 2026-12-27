import { describe, it, expect } from "vitest";
import { getDuplicateCheckSample } from "../../src/capture/duplicate";

describe("getDuplicateCheckSample", () => {
  it("returns content unchanged when at or under 1500 chars", () => {
    const content = "a".repeat(1500);
    expect(getDuplicateCheckSample(content)).toBe(content);
  });

  it("returns a sample string with ellipsis separators for content over 1500 chars", () => {
    // For very long content the sample (500+500+500 + separators) is shorter than the original
    const content = "a".repeat(2500);
    const sample = getDuplicateCheckSample(content);
    expect(sample).toContain("...");
    expect(sample.length).toBeLessThan(content.length);
  });

  it("samples start, middle, and end sections of long content", () => {
    const start = "S".repeat(500);
    const middle = "M".repeat(800);
    const end = "E".repeat(500);
    const content = start + middle + end; // 1800 chars
    const sample = getDuplicateCheckSample(content);
    expect(sample.startsWith("S".repeat(500))).toBe(true);
    expect(sample.endsWith("E".repeat(500))).toBe(true);
    expect(sample).toContain("M");
  });

  // body110: window edges splitting an astral pair left a lone
  // surrogate the embed gate refuses; whole pairs inside stay.
  it("never splits an astral pair at any sample window edge", () => {
    const lone = /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/;
    const head = getDuplicateCheckSample("a".repeat(499) + "\u{1F600}" + "b".repeat(1500));
    expect(lone.test(head)).toBe(false);
    expect(head.startsWith("a".repeat(499) + "\n")).toBe(true);
    const tail = getDuplicateCheckSample("a".repeat(1499) + "\u{1F600}" + "b".repeat(499));
    expect(lone.test(tail)).toBe(false);
    expect(tail.endsWith("b".repeat(499))).toBe(true);
    const mid = getDuplicateCheckSample(
      "a".repeat(749) + "\u{1F600}" + "c".repeat(498) + "\u{1F600}" + "d".repeat(749),
    );
    expect(lone.test(mid)).toBe(false);
    const inside = getDuplicateCheckSample("a".repeat(498) + "\u{1F600}" + "b".repeat(1500));
    expect(inside.startsWith("a".repeat(498) + "\u{1F600}")).toBe(true);
  });
});
