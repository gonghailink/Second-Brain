import { describe, expect, it } from "vitest";
import { planCreationCenterFace } from "../../src/lib/membership-creation-center-face-core";
import { appendAccountRecord } from "../../src/lib/membership-account-record-core";

const NOW = Date.parse("2026-12-23T00:00:00Z");
function ledger() {
  let rows: any[] = [];
  const add = (e: any) => {
    const r: any = appendAccountRecord(rows, e);
    expect(r.ok).toBe(true);
    rows = r.ledger;
  };
  add({ accountId: "u1", kind: "register", at: "2026-12-01T00:00:00Z", tier: "free", detailZh: "注册自动免费档" });
  return rows;
}
const dbOf = (events: any[] = [], entries: any[] = []) => ({
  prepare: (sql: string) => ({
    bind: (...args: any[]) => ({
      all: async () => ({
        results: sql.includes("admin_events")
          ? events
          : sql.includes("FROM entries")
            ? entries
            : ledger().filter((r) => r.account_id === args[0]),
      }),
    }),
  }),
});
const entry = {
  id: "e1", content: "# 星平面标题🚀\n正文", tags: '["doc"]',
  source: "api", created_at: 350,
};

describe("creation center own face", () => {
  it("inherited admin/userId and hidden role do not impersonate", async () => {
    const inherited = Object.create({ userId: "u1", role: "admin" });
    const r1: any = await planCreationCenterFace(
      dbOf([], [entry]) as any, inherited, "u1", NOW);
    expect(r1.ok).toBe(false);
    expect(r1.reason).toBe("cannot_read_other_user");

    const hidden: any = { userId: "u1" };
    Object.defineProperty(hidden, "role", { value: "admin", enumerable: false });
    const r2: any = await planCreationCenterFace(
      dbOf([], [entry]) as any, hidden, "u2", NOW);
    expect(r2.ok).toBe(false);
    expect(r2.reason).toBe("cannot_read_other_user");

    let calls = 0;
    const accessor: any = { userId: "u1" };
    Object.defineProperty(accessor, "role", {
      enumerable: true,
      get() { calls++; return "admin"; },
    });
    const r3: any = await planCreationCenterFace(
      dbOf([], [entry]) as any, accessor, "u2", NOW);
    expect(r3.ok).toBe(false);
    expect(calls).toBe(0);
  });

  it("dirty target refused named; clean producer shape reads own face", async () => {
    for (const bad of ["", "x".repeat(129), "u\uD800", "u\n1"]) {
      const r: any = await planCreationCenterFace(
        dbOf([], [entry]) as any, { userId: "u1", role: "member" }, bad, NOW);
      expect(r.ok).toBe(false);
      expect(r.reason).toBe("cannot_read_other_user");
      expect(JSON.stringify(r)).not.toContain("\uFFFD");
    }
    const ok: any = await planCreationCenterFace(
      dbOf([], [entry]) as any, { userId: "u1", role: "member" }, undefined, NOW);
    expect(ok.ok).toBe(true);
    expect(ok.price).toBeNull();
    expect(ok.purchasable).toBe(false);
    expect(ok.scope).toBe("session_user");
    expect(ok.items[0].title).toContain("🚀");
    expect(JSON.stringify(ok)).not.toContain("\uFFFD");
  });

  it("clean admin still reads other user as admin_panel", async () => {
    const r: any = await planCreationCenterFace(
      dbOf([], [entry]) as any, { userId: "root", role: "admin" }, "u1", NOW);
    expect(r.ok).toBe(true);
    expect(r.scope).toBe("admin_panel");
    expect(r.can_view_full).toBe(true);
  });
});
