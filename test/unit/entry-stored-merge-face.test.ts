import { describe, it, expect } from "vitest";
import { storedEntryFace } from "../../src/capture/entry";

// Brain blueprint body129: merge/conflict stored tags+vector_ids were bare
// JSON.parse casts — corrupt columns threw the capture away, string-form
// tags hid canonical/held protection, string-form vector_ids iterated as
// characters into stale-vector cleanup.
describe("entry stored merge face (body129)", () => {
  it("rebuilds producer shape and keeps astral tags whole", () => {
    const face = storedEntryFace(
      JSON.stringify(["status:canonical", "note\u{1F600}", 7, "x".repeat(600)]),
      JSON.stringify(["vec-1", "vec-2", null]),
    );
    expect(face.tags).toEqual(["status:canonical", "note\u{1F600}"]);
    expect(face.vectorIds).toEqual(["vec-1", "vec-2"]);
    expect(face.tagsUnverifiable).toBe(false);
  });

  it("marks corrupt and non-array tags unverifiable instead of throwing", () => {
    for (const raw of ["{not json", '"status:canonical"', "{}", "42", 42, { tags: [] }]) {
      const face = storedEntryFace(raw as any, JSON.stringify(["vec-1"]));
      expect(face.tags).toEqual([]);
      expect(face.tagsUnverifiable).toBe(true);
      expect(face.vectorIds).toEqual(["vec-1"]);
    }
  });

  it("string-form vector_ids delete nothing; null columns are empty and verifiable", () => {
    expect(storedEntryFace("[]", '"vec-1"').vectorIds).toEqual([]);
    expect(storedEntryFace("[]", "{bad").vectorIds).toEqual([]);
    const face = storedEntryFace(null, null);
    expect(face).toEqual({ tags: [], vectorIds: [], tagsUnverifiable: false });
    expect(storedEntryFace(undefined).tagsUnverifiable).toBe(false);
  });
});
