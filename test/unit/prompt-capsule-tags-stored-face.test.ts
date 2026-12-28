import { describe, expect, it } from "vitest";
import { selectPromptCapsuleEntries } from "../../src/prompt-capsule/select";

const good = ["capsule:core", "capsule-slot:identity", "status:canonical"];
const cand = (id: string, tags: unknown) => ({ id, content: "x", tags });

describe("prompt capsule candidate tags stored face (brain202)", () => {
  it("clean producer shape still selects, astral tag preserved", () => {
    const sel = selectPromptCapsuleEntries("core", [cand("a", [...good, "note:\u{1f600}"])]);
    expect(sel.invalidEntries).toEqual([]);
    expect(sel.sections.map(s => s.slot)).toEqual(["identity"]);
  });

  it("dirty or oversized tags are malformed, never a slot definition", () => {
    const sel = selectPromptCapsuleEntries("core", [
      cand("lone", [...good, "\ud800"]),
      cand("fffd", [...good, "bad\ufffd"]),
      cand("ctrl", [...good, "bad\u0001tag"]),
      cand("long", [...good, "x".repeat(513)]),
      cand("many", [...good, ...Array.from({ length: 1022 }, (_, i) => `t${i}`)]),
      cand("nonstring", [...good, 7]),
    ]);
    expect(sel.sections).toEqual([]);
    expect(sel.invalidEntries).toEqual(
      ["ctrl", "fffd", "lone", "long", "many", "nonstring"].map(entryId => ({ entryId, reason: "malformed-tags" })),
    );
    expect(JSON.stringify(sel)).not.toContain("\ufffd");
  });

  it("boundary shapes pass: 512-char tag and 1024 tags", () => {
    const sel = selectPromptCapsuleEntries("core", [
      cand("edge", [...good, "x".repeat(512), ...Array.from({ length: 1020 }, (_, i) => `t${i}`)]),
    ]);
    expect(sel.invalidEntries).toEqual([]);
    expect(sel.sections.map(s => s.slot)).toEqual(["identity"]);
  });
});
