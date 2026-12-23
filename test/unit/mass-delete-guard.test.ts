import { describe, expect, it } from "vitest";
// @ts-expect-error plain .mjs guard script, no types
import { judgeMassDelete, LIMITS } from "../../scripts/mass-delete-guard.mjs";

const del = (path: string, deleted = 10) => ({ status: "D", path, added: 0, deleted });
const many = (n: number, prefix = "docs/x") => Array.from({ length: n }, (_, i) => del(`${prefix}${i}.md`));

describe("mass-delete guard", () => {
  it("passes ordinary small deletions", () => {
    expect(judgeMassDelete(many(5), 10390).ok).toBe(true);
  });
  it("blocks the 2026-12-24 incident shape (8251 files)", () => {
    const v = judgeMassDelete(many(8251, "mesh/events/"), 10368);
    expect(v.ok).toBe(false);
    expect(v.breaches.length).toBeGreaterThanOrEqual(3);
  });
  it("blocks by deleted lines alone", () => {
    expect(judgeMassDelete([del("a.ts", LIMITS.deletedLines + 1)], 10390).ok).toBe(false);
  });
  it("blocks protected-path wipes under file limit", () => {
    expect(judgeMassDelete(many(LIMITS.protectedDeleted + 1, "src/lib/"), 10390).ok).toBe(false);
  });
  it("renames/modifies never count as deletions", () => {
    const entries = Array.from({ length: 500 }, (_, i) => ({
      status: i % 2 ? "R" : "M",
      path: `src/f${i}.ts`,
      added: 1,
      deleted: 999,
    }));
    expect(judgeMassDelete(entries, 10390).ok).toBe(true);
  });
  it("override needs a real reason, short reason still blocks", () => {
    expect(judgeMassDelete(many(100), 10390, "oops").ok).toBe(false);
    const v = judgeMassDelete(many(100), 10390, "retire template dirs per owner order");
    expect(v.ok).toBe(true);
    expect(v.overridden).toBe(true);
  });
});

describe("mass-delete guard CI wiring", () => {
  it("ci.yml runs the guard server-side on push and PR", async () => {
    const { readFileSync } = await import("node:fs");
    const ci = readFileSync(new URL("../../.github/workflows/ci.yml", import.meta.url), "utf8");
    expect(ci).toContain("mass-delete-guard:");
    expect(ci).toContain("node scripts/mass-delete-guard.mjs");
    expect(ci).toContain("fetch-depth: 0");
    expect(ci).not.toContain("ALLOW_MASS_DELETE=");
  });
});
