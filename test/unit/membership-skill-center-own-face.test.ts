import { describe, expect, it } from "vitest";
import { planSkillCenterFace } from "../../src/lib/membership-skill-center-face-core";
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
const ev = (event: string, payload: any, created: number) => ({
  event, payload: JSON.stringify(payload), created_at: created,
});
const events = [
  ev("user_skill_registered",
    { skill_key: "flash", name_zh: "闪念点火🚀", category: "团队作战", self_built: true }, 100),
  ev("user_skill_annotated", { skill_key: "flash", note_zh: "核心", watch: true }, NOW - 3600000),
];
let lastSql = "";
let lastBinds: any[] = [];
const dbOf = () => ({
  prepare: (sql: string) => ({
    bind: (...args: any[]) => {
      if (sql.includes("admin_events")) { lastSql = sql; lastBinds = args; }
      return {
        all: async () => ({
          results: sql.includes("admin_events")
            ? events
            : ledger().filter((r) => r.account_id === args[0]),
        }),
      };
    },
  }),
});

describe("skill center own face", () => {
  it("inherited admin/userId and hidden/accessor role do not impersonate", async () => {
    const inherited = Object.create({ userId: "u1", role: "admin" });
    const r1: any = await planSkillCenterFace(dbOf() as any, inherited, "u1", NOW);
    expect(r1).toMatchObject({ ok: false, reason: "cannot_read_other_user", price: null });

    const hidden: any = { userId: "u1" };
    Object.defineProperty(hidden, "role", { value: "admin", enumerable: false });
    const r2: any = await planSkillCenterFace(dbOf() as any, hidden, "u2", NOW);
    expect(r2.ok).toBe(false);

    let calls = 0;
    const accessor: any = { userId: "u1" };
    Object.defineProperty(accessor, "role", {
      enumerable: true,
      get() { calls++; return "admin"; },
    });
    const r3: any = await planSkillCenterFace(dbOf() as any, accessor, "u2", NOW);
    expect(r3.ok).toBe(false);
    expect(calls).toBe(0);
  });

  it("dirty target refused named; SQL window and payload guard bound", async () => {
    for (const bad of ["", "x".repeat(129), "u\uD800", "u\n1"]) {
      const r: any = await planSkillCenterFace(
        dbOf() as any, { userId: "u1", role: "member" }, bad, NOW);
      expect(r.ok).toBe(false);
      expect(r.reason).toBe("cannot_read_other_user");
      expect(JSON.stringify(r)).not.toContain("\uFFFD");
    }
    const ok: any = await planSkillCenterFace(
      dbOf() as any, { userId: "u1", role: "member" }, undefined, NOW);
    expect(ok.ok).toBe(true);
    expect(ok.price).toBeNull();
    expect(ok.purchasable).toBe(false);
    expect(ok.scope).toBe("session_user");
    expect(ok.skills[0].name_zh).toContain("🚀");
    expect(JSON.stringify(ok)).not.toContain("\uFFFD");
    expect(lastSql).toContain("created_at > 0 AND created_at <= ?");
    expect(lastSql).toContain("length(payload) BETWEEN 1 AND 16384");
    expect(lastBinds[0]).toBe("u1");
    expect(lastBinds[1]).toBe(NOW + 60000);
  });

  it("clean admin still audits as admin_panel with annotation superset", async () => {
    const r: any = await planSkillCenterFace(
      dbOf() as any, { userId: "root", role: "admin" }, "u1", NOW);
    expect(r.ok).toBe(true);
    expect(r.scope).toBe("admin_panel");
    expect(r.can_annotate).toBe(true);
    expect(r.skills[0].note_zh).toBe("核心");
  });
});
