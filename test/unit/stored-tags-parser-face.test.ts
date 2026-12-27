import { describe, expect, it } from "vitest";
import { parseTags } from "../../src/insight/candidates";

describe("brain125 stored tags/vector_ids parser face", () => {
  it("non-array stored JSON never fakes a tag list or vector id", () => {
    expect(parseTags('"x"')).toEqual([]);
    expect(parseTags("123")).toEqual([]);
    expect(parseTags('{"a":1}')).toEqual([]);
    expect(parseTags("null")).toEqual([]);
    expect(parseTags("not json")).toEqual([]);
    expect(parseTags(null as unknown as string)).toEqual([]);
  });

  it("drops non-string, oversized and lone-surrogate elements, keeps whole astral", () => {
    const raw = JSON.stringify(["task", 1, null, "x".repeat(513), "a\ud800b", "a\udc00b", "ok😀", "vec-1"]);
    expect(parseTags(raw)).toEqual(["task", "ok😀", "vec-1"]);
  });

  it("oversized raw column is not parsed; element count is capped", () => {
    expect(parseTags(JSON.stringify(["x".repeat(300 * 1024)]))).toEqual([]);
    const many = JSON.stringify(Array.from({ length: 2000 }, (_, i) => `t${i}`));
    expect(parseTags(many)).toHaveLength(1024);
    expect(parseTags('["kind:episodic","task"]')).toEqual(["kind:episodic", "task"]);
  });
});
