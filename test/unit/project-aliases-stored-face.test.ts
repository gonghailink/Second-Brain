import { describe, it, expect } from "vitest";
import { parseStoredAliases, projectRowsOf } from "../../src/projects/registry";
import { expandProjectFilter, projectMemberTags } from "../../src/projects/filter";

// Brain156: a planted aliases cell must not bypass cleanAliases on read —
// reserved aliases claiming Worker-owned tags, quote/backslash aliases,
// oversized/unbounded cells all read as no aliases; producer shape passes.
describe("stored project aliases face", () => {
  it("rejects every non-producer shape whole", () => {
    const bad: unknown[] = [
      JSON.stringify(["hosting", "status:deprecated"]),
      JSON.stringify(["project:other"]),
      JSON.stringify(["kind:fact"]),
      JSON.stringify(['a"b']),
      JSON.stringify(["a\\b"]),
      JSON.stringify([" Hosting "]),
      JSON.stringify(["hosting", "hosting"]),
      JSON.stringify(["x".repeat(129)]),
      JSON.stringify(Array.from({ length: 17 }, (_, i) => `a${i}`)),
      JSON.stringify(["ok", 42]),
      JSON.stringify(["\ud800"]),
      JSON.stringify("hosting"),
      JSON.stringify({ 0: "hosting" }),
      "not json",
      "[" + '"a",'.repeat(9000) + '"b"]',
      null,
      42,
    ];
    for (const cell of bad) expect(parseStoredAliases(cell)).toEqual([]);
  });

  it("keeps clean producer aliases, astral included, and the filter claims only those", () => {
    const aliases = ["hosting", "deploy-🚀", "a_b"];
    expect(parseStoredAliases(JSON.stringify(aliases))).toEqual(aliases);
    expect(parseStoredAliases("[]")).toEqual([]);

    const rows = projectRowsOf([
      { id: "app", workspace_id: "ws1", name: "App", description: "", aliases: JSON.stringify(aliases), status: "active", created_at: 1, updated_at: null },
      { id: "app", workspace_id: "ws2", name: "App", description: "", aliases: JSON.stringify(["status:deprecated"]), status: "active", created_at: 1, updated_at: null },
    ]);
    expect(rows[1].aliases).toEqual([]);
    const memberTags = projectMemberTags(rows);
    expect(memberTags.has("project:app")).toBe(true);
    expect(memberTags.has("deploy-🚀")).toBe(true);
    expect(memberTags.has("status:deprecated")).toBe(false);
    expect(expandProjectFilter(rows).patterns).toHaveLength(1 + aliases.length);
    expect(JSON.stringify(rows)).not.toContain("\uFFFD");
  });
});
