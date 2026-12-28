import { describe, it, expect } from "vitest";
import { mirrorStoredFace } from "../../src/integrations/mirror";

// Brain blueprint body131: mirror updateEntry read stored tags/vector_ids
// with bare JSON.parse casts — corrupt columns threw the sync away,
// string-form tags hid held protection, string-form vector_ids iterated
// as characters into vector cleanup.
describe("mirror stored face (body131)", () => {
  it("rebuilds producer shape and keeps astral tags whole", () => {
    const face = mirrorStoredFace(
      JSON.stringify(["quarantine:instruction", "note\u{1F600}", 7, "x".repeat(600), "bad\ud800"]),
      JSON.stringify(["vec-1", "vec-2", null]),
    );
    expect(face.tags).toEqual(["quarantine:instruction", "note\u{1F600}"]);
    expect(face.vectorIds).toEqual(["vec-1", "vec-2"]);
    expect(face.tagsUnverifiable).toBe(false);
  });

  it("marks corrupt and non-array tags unverifiable instead of throwing", () => {
    for (const raw of ["{not json", '"quarantine:instruction"', "{}", "42", 42, { tags: [] }, "x".repeat(300 * 1024)]) {
      const face = mirrorStoredFace(raw as any, JSON.stringify(["vec-1"]));
      expect(face.tags).toEqual([]);
      expect(face.tagsUnverifiable).toBe(true);
      expect(face.vectorIds).toEqual(["vec-1"]);
    }
  });

  it("string-form vector_ids delete nothing; null columns are empty and verifiable", () => {
    expect(mirrorStoredFace("[]", '"vec-1"').vectorIds).toEqual([]);
    expect(mirrorStoredFace("[]", "{bad").vectorIds).toEqual([]);
    expect(mirrorStoredFace(null, null)).toEqual({ tags: [], vectorIds: [], tagsUnverifiable: false });
    expect(mirrorStoredFace(undefined).tagsUnverifiable).toBe(false);
  });
});
