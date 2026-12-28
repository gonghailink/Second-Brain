import { describe, it, expect } from "vitest";
import { parseStoredAliases } from "../../src/projects/registry";

// Brain220: the 16Ki aliases-cell cap left nesting depth unbounded — a
// planted cell could hand JSON.parse a depth bomb on every project read.
// Over-deep reads as no aliases; brackets inside strings do not count.
describe("stored project aliases depth face", () => {
  it("keeps clean aliases, astral and bracket-bearing strings included", () => {
    expect(parseStoredAliases(JSON.stringify(["hosting", "deploy-🚀"])))
      .toEqual(["hosting", "deploy-🚀"]);
    // Brackets inside a string are text, not nesting: ten '[' in one alias
    // must not trip the depth cap.
    expect(parseStoredAliases('["[[[[[[[[[["]')).toEqual(["[[[[[[[[[["]);
    expect(parseStoredAliases('["hosting"]')).toEqual(["hosting"]);
  });

  it("rejects depth bombs whole, at-cap nesting still parses", () => {
    const nest = (n: number) => "[".repeat(n) + '"hosting"' + "]".repeat(n);
    expect(parseStoredAliases(nest(8))).toEqual([]); // parses, non-producer shape
    expect(parseStoredAliases(nest(9))).toEqual([]);
    expect(parseStoredAliases(nest(2000))).toEqual([]);
    expect(parseStoredAliases('{"a":'.repeat(100) + "1" + "}".repeat(100))).toEqual([]);
    // Escaped quote does not end the string early and fake depth.
    expect(parseStoredAliases('["a\\"[[[[[[[[[["]')).toEqual([]);
    expect(parseStoredAliases('["hosting"]')).toEqual(["hosting"]);
  });
});
