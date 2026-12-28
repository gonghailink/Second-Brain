import { describe, it, expect } from "vitest";
import { nearestParents, vectorParentId } from "../../src/vectorize/parents";

describe("vectorParentId face (brain172)", () => {
  it("clean producer parentId and astral id pass through", () => {
    expect(vectorParentId({ id: "a-chunk-0", score: 0.9, metadata: { parentId: "a" } })).toBe("a");
    expect(vectorParentId({ id: "x", score: 0.9, metadata: { parentId: "note-🚀" } })).toBe("note-🚀");
    expect(vectorParentId({ id: "solo", score: 0.9 })).toBe("solo");
  });
  it("planted parentId shapes fall back to own id, never guess a parent", () => {
    for (const bad of [{}, [], 42, true, "", "x".repeat(129), "a\uD800b", "a\u0000b", "a\uFFFD", null]) {
      expect(vectorParentId({ id: "chunk-1", score: 0.9, metadata: { parentId: bad } })).toBe("chunk-1");
    }
    expect(vectorParentId({ id: "chunk-1", score: 0.9, metadata: "nope" })).toBe("chunk-1");
    expect(vectorParentId({ id: "", score: 0.9, metadata: { parentId: {} } })).toBeNull();
  });
  it("nearestParents drops non-finite scores and unusable ids, keeps clean collapse", () => {
    const hits = [
      { id: "a-0", score: 0.9, metadata: { parentId: "a" } },
      { id: "a-1", score: Number.NaN, metadata: { parentId: "a" } },
      { id: "b", score: Number.POSITIVE_INFINITY },
      { id: "", score: 0.99, metadata: { parentId: { evil: 1 } } },
      { id: "c-0", score: 0.8, metadata: { parentId: 42 } },
    ] as never[];
    const out = nearestParents(hits, 5);
    expect(out.map(m => m.id)).toEqual(["a-0", "c-0"]);
    expect(JSON.stringify(out)).not.toContain("\uFFFD");
  });
});
