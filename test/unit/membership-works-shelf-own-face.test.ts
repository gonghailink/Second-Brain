import { describe, expect, it } from "vitest";
import {
  planWorksShelfFace,
} from "../../src/lib/membership-works-shelf-face-core";

const NOW = 1_798_000_000_000;
const rows = [
  { id: "w2", content: "# 计划😀\n正文", tags: '["pdf"]',
    source: "api", created_at: NOW - 1000 },
  { id: "w1", content: "表格一", tags: '["xlsx"]',
    source: "api", created_at: NOW - 2000 },
  // Polluted rows: future / text time must not top the shelf.
  { id: "future", content: "未来种植", tags: '["pdf"]',
    source: "api", created_at: NOW + 86_400_000 },
  { id: "texttime", content: "文本时间", tags: '["pdf"]',
    source: "api", created_at: "9999999999999" },
  { id: "bad\ud800id", content: "脏 id", tags: "[]",
    source: "api", created_at: NOW - 500 },
];
function dbCapture() {
  const seen: any = {};
  const db = {
    prepare: (sql: string) => {
      const isEntries = sql.includes("FROM entries");
      if (isEntries) seen.sql = sql;
      return {
        bind: (...args: unknown[]) => {
          if (isEntries) seen.binds = args;
          return {
            all: async () => ({ results: isEntries ? rows : [] }),
          };
        },
      };
    },
  };
  return { db, seen };
}

describe("works shelf own face", () => {
  it("inherited/hidden/accessor admin do not impersonate", async () => {
    const { db } = dbCapture();
    const inherited: any = Object.create({ role: "admin" });
    inherited.userId = "u1";
    expect(await planWorksShelfFace(db as any, inherited, "u2", undefined, NOW))
      .toMatchObject({ ok: false, reason: "cannot_read_other_user" });
    const hidden: any = { userId: "u1" };
    Object.defineProperty(hidden, "role",
      { enumerable: false, value: "admin" });
    expect(await planWorksShelfFace(db as any, hidden, "u2", undefined, NOW))
      .toMatchObject({ ok: false, reason: "cannot_read_other_user" });
    let calls = 0;
    const flipping: any = { userId: "u1" };
    Object.defineProperty(flipping, "role", {
      enumerable: true, get: () => { calls++; return "admin"; },
    });
    expect(await planWorksShelfFace(db as any, flipping, "u2", undefined, NOW))
      .toMatchObject({ ok: false, reason: "cannot_read_other_user" });
    expect(calls).toBe(0);
    const inheritedId: any = Object.create({ userId: "u1" });
    inheritedId.role = "member";
    expect(await planWorksShelfFace(db as any, inheritedId, undefined, undefined, NOW))
      .toMatchObject({ ok: false, reason: "cannot_read_other_user" });
  });
  it("SQL window/guards + ceiling bind; polluted rows dropped", async () => {
    const { db, seen } = dbCapture();
    const r: any = await planWorksShelfFace(db as any,
      { userId: "u1", role: "member" }, undefined, undefined, NOW);
    expect(r.ok).toBe(true);
    expect(r.total_count).toBe(2);
    expect(r.counts).toMatchObject({ pdf: 1, spreadsheet: 1 });
    expect(r.items[0].title).toContain("😀");
    expect(JSON.stringify(r)).not.toContain("�");
    expect(seen.sql).toContain("e.created_at>0 AND e.created_at<=?");
    expect(seen.sql).toContain("length(e.tags)<=16384");
    expect(seen.sql).toContain("typeof(e.valid_until)");
    expect(seen.binds).toEqual(["u1", NOW, NOW + 60_000]);
    expect(r.price).toBeNull();
    expect(r.purchasable).toBe(false);
  });
  it("clean admin audits target; bad target/clock handled", async () => {
    const { db } = dbCapture();
    const a: any = await planWorksShelfFace(db as any,
      { userId: "root", role: "admin" }, "u1", "pdf", NOW);
    expect(a.ok).toBe(true);
    expect(a.scope).toBe("admin_panel");
    expect(a.filtered_count).toBe(1);
    expect(a.can_view_full).toBe(true);
    for (const bad of ["x".repeat(200), "bad\ud800", "a\u0001b"]) {
      expect(await planWorksShelfFace(db as any,
        { userId: "root", role: "admin" }, bad, undefined, NOW))
        .toMatchObject({ ok: false, reason: "cannot_read_other_user" });
    }
    const nanClock: any = await planWorksShelfFace(db as any,
      { userId: "u1", role: "member" }, undefined, undefined, Number.NaN);
    expect(nanClock.ok).toBe(true);
  });
});
