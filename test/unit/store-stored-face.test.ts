import { describe, it, expect } from "vitest";
import { storedRowFace } from "../../src/capture/store";

// Brain blueprint body130: update/append read stored tags/vector_ids with
// bare JSON.parse casts — corrupt columns threw the edit away, string-form
// tags hid held/canonical protection (edit overwrote Worker tags and
// re-embedded), string-form vector_ids iterated as characters into cleanup.
describe("store stored face (body130)", () => {
  it("rebuilds producer shape and keeps astral tags whole", () => {
    const face = storedRowFace(
      JSON.stringify(["quarantine:instruction", "note\u{1F600}", 7, "x".repeat(600), "bad\ud800"]),
      JSON.stringify(["vec-1", "vec-2", null]),
    );
    expect(face.tags).toEqual(["quarantine:instruction", "note\u{1F600}"]);
    expect(face.vectorIds).toEqual(["vec-1", "vec-2"]);
    expect(face.tagsUnverifiable).toBe(false);
  });

  it("marks corrupt and non-array tags unverifiable instead of throwing", () => {
    for (const raw of ["{not json", '"quarantine:instruction"', "{}", "42", 42, { tags: [] }, "x".repeat(300 * 1024)]) {
      const face = storedRowFace(raw as any, JSON.stringify(["vec-1"]));
      expect(face.tags).toEqual([]);
      expect(face.tagsUnverifiable).toBe(true);
      expect(face.vectorIds).toEqual(["vec-1"]);
    }
  });

  it("string-form vector_ids delete nothing; null columns are empty and verifiable", () => {
    expect(storedRowFace("[]", '"vec-1"').vectorIds).toEqual([]);
    expect(storedRowFace("[]", "{bad").vectorIds).toEqual([]);
    expect(storedRowFace(null, null)).toEqual({ tags: [], vectorIds: [], tagsUnverifiable: false });
    expect(storedRowFace(undefined).tagsUnverifiable).toBe(false);
  });
});
