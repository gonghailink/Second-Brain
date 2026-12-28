import { describe, expect, it } from "vitest";
import { parseTags } from "../../src/insight/candidates";

describe("brain213 stored tags depth face", () => {
  it("flat tags and brackets inside strings parse whole", () => {
    expect(parseTags('["kind:episodic","a[[[{","b\\" ] }","ok😀"]'))
      .toEqual(["kind:episodic", "a[[[{", 'b" ] }', "ok😀"]);
  });

  it("deeply nested corrupt column reads as no tags, at-cap still parses", () => {
    expect(parseTags("[".repeat(100) + '"x"' + "]".repeat(100))).toEqual([]);
    expect(parseTags("[".repeat(5000) + '"x"' + "]".repeat(5000))).toEqual([]);
    // depth 8 is within the gate; non-string elements are dropped as before
    expect(parseTags("[".repeat(8) + '"x"' + "]".repeat(8))).toEqual([]);
    expect(parseTags('["task",{"a":{"b":1}}]')).toEqual(["task"]);
  });

  it("object nesting and escaped quotes do not mis-scan", () => {
    expect(parseTags('[{"a":'.repeat(20) + "1" + "}]".repeat(20))).toEqual([]);
    expect(parseTags('["a\\\\","task"]')).toEqual(["a\\", "task"]);
  });
});
