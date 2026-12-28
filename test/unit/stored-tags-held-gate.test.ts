import { describe, it, expect } from "vitest";
import { excludeHeld, parseStoredTags } from "../../src/quarantine/tags";
import { graphNodeTags } from "../../src/graph/traverse";

// Brain blueprint body126: excludeHeld is the gate between a candidate
// row and any AI model prompt, but it failed OPEN on stored tags it
// could not read — unparseable JSON caught and kept the row, a
// non-array column (object/number) threw inside heldReason into the
// same keep, and a string-form column iterated as characters and read
// as not held. Graph traversal raw-parsed the same column with no
// try at all, so one corrupt row crashed the whole walk.
describe("parseStoredTags / excludeHeld (body126)", () => {
  it("excludes rows whose held state is unverifiable, keeps clean rows", () => {
    const rows = [
      { id: "clean", tags: JSON.stringify(["note", "status:canonical"]) },
      { id: "held", tags: JSON.stringify(["quarantine:jev", "status:draft"]) },
      { id: "corrupt", tags: "{not json" },
      { id: "object-form", tags: JSON.stringify({ held: true }) },
      { id: "number-form", tags: "7" },
      { id: "string-form", tags: JSON.stringify("quarantine:jev") },
      { id: "null-col", tags: null },
      { id: "oversized", tags: JSON.stringify(["x".repeat(300 * 1024)]) },
    ];
    expect(excludeHeld(rows).map(r => r.id)).toEqual(["clean", "null-col"]);
  });

  it("keeps producer-shaped tags whole, drops bad elements, caps count", () => {
    expect(parseStoredTags(JSON.stringify(["ok", "a\ud800", 7, "y".repeat(513), "tag\u{1F600}"])))
      .toEqual(["ok", "tag\u{1F600}"]);
    expect(parseStoredTags(null)).toEqual([]);
    expect(parseStoredTags(undefined)).toEqual([]);
    expect(parseStoredTags(JSON.stringify(Array.from({ length: 2000 }, (_, i) => `t${i}`)))).toHaveLength(1024);
    expect(parseStoredTags("x".repeat(256 * 1024 + 1))).toBeNull();
  });

  it("graphNodeTags shares the bounded parser (null = unverifiable)", () => {
    expect(graphNodeTags(JSON.stringify(["ok", "", "a\ud800"]))).toEqual(["ok"]);
    expect(graphNodeTags("{not json")).toBeNull();
    expect(graphNodeTags(JSON.stringify("status:deprecated"))).toBeNull();
    expect(graphNodeTags(null)).toEqual([]);
    expect(graphNodeTags(JSON.stringify(Array.from({ length: 2000 }, (_, i) => `t${i}`)))).toHaveLength(1024);
  });
});
