import { describe, it, expect } from "vitest";
import { graphNodeLabel, graphNodeTags } from "../../src/graph/traverse";
import { hasLoneSurrogate } from "../../src/text/chunk";

// Brain blueprint body117: canvas label raw slice(0,80) split an
// astral pair straddling the cut; stored lone surrogates in content
// and tags rode to the canvas raw.
describe("graphNodeLabel (body117)", () => {
  it("drops an astral character straddling the 80-char cut whole", () => {
    const label = graphNodeLabel("a".repeat(79) + "\u{1F600}" + "tail");
    expect(label).toBe("a".repeat(79));
    expect(hasLoneSurrogate(label)).toBe(false);
  });
  it("keeps a pair wholly inside the budget and strips stored halves", () => {
    expect(graphNodeLabel("a".repeat(78) + "\u{1F600}")).toBe("a".repeat(78) + "\u{1F600}");
    expect(graphNodeLabel("a\ud800b\udc00c")).toBe("abc");
    expect(graphNodeLabel(undefined)).toBe("");
  });
});

describe("graphNodeTags (body117)", () => {
  it("filters lone-surrogate, non-string and oversized tags, keeps whole pairs", () => {
    expect(graphNodeTags(JSON.stringify(["ok", "a\ud800", 7, "x".repeat(513), "tag\u{1F600}"])))
      .toEqual(["ok", "tag\u{1F600}"]);
  });
  it("returns null for unparseable or non-array tags (held state unverifiable)", () => {
    expect(graphNodeTags("{not json")).toBeNull();
    expect(graphNodeTags(JSON.stringify({ held: true }))).toBeNull();
    expect(graphNodeTags(null)).toEqual([]);
  });
});
