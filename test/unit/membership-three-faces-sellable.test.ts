import { describe, expect, it } from "vitest";
import { planAdminAuditFace } from "../../src/lib/membership-admin-audit-face-core";
import { planDataCenterFace } from "../../src/lib/membership-data-center-face-core";
import { planSkillCenterFace } from "../../src/lib/membership-skill-center-face-core";
import { appendAccountRecord } from "../../src/lib/membership-account-record-core";

// Admin audit / data center / skill center faces returned
// price=null + purchasable=false but no sellable constant —
// the one membership face family where a downstream reader
// could not see the hard gate. Every return (ok and denied)
// now carries sellable=0; strip-serve stored-row semantics
// encoded in the existing face tests are unchanged.
const NOW = Date.parse("2026-12-28T00:00:00Z");
function ledger() {
  let rows: any[] = [];
  for (const e of [
    { accountId: "u1", kind: "register", at: "2026-12-01T00:00:00Z",
      tier: "free", detailZh: "注册🚀" },
    { accountId: "u1", kind: "upgrade", at: "2026-12-02T00:00:00Z",
      tier: "medium", detailZh: "升级", expiresAt: "2027-12-02T00:00:00Z" },
  ]) {
    const r: any = appendAccountRecord(rows, e);
    expect(r.ok).toBe(true);
    rows = r.ledger;
  }
  return rows;
}
const dbOf = (eventRows: any[]) => {
  const rows = ledger();
  return {
    prepare: (sql: string) => ({
      bind: (...args: any[]) => ({
        all: async () => ({
          results: sql.includes("admin_events")
            ? eventRows
            : rows.filter((r) => r.account_id === args[0]),
        }),
        first: async () => null,
        run: async () => ({ meta: { changes: 1 } }),
      }),
      first: async () => null,
    }),
  } as any;
};
const gate = { price: null, sellable: 0, purchasable: false };

describe("three faces sellable gate", () => {
  it("admin audit ok + denied carry sellable 0, astral intact", async () => {
    const rows = [{
      actor_id: "owner", target_user_id: "u9",
      event: "developer_switch_opened",
      payload: JSON.stringify({ feature: "data_😀", reason: "开🚀" }),
      created_at: Date.now() - 60_000,
    }];
    const r: any = await planAdminAuditFace(
      dbOf(rows), { userId: "owner", role: "admin" });
    expect(r).toMatchObject({ ok: true, ...gate });
    expect(JSON.stringify(r)).toContain("😀");
    expect(JSON.stringify(r)).not.toContain("�");
    expect(await planAdminAuditFace(dbOf(rows), { userId: "u1", role: "member" }))
      .toEqual({ ok: false, reason: "admin_only", ...gate });
  });

  it("data center ok + denied carry sellable 0", async () => {
    const grant = {
      payload: JSON.stringify({
        feature: "data_pack:energy", action: "grant",
        expires_at: NOW + 40 * 86400000,
      }),
      created_at: 300,
    };
    const r: any = await planDataCenterFace(
      dbOf([grant]), { userId: "u1", role: "member" }, undefined, NOW);
    expect(r).toMatchObject({ ok: true, ...gate });
    expect(r.packs.map((p: any) => p.pack)).toEqual(["energy"]);
    const denied: any = await planDataCenterFace(
      dbOf([grant]), { userId: "u2", role: "member" }, "u1", NOW);
    expect(denied).toEqual({ ok: false, reason: "cannot_read_other_user", ...gate });
  });

  it("skill center ok + denied carry sellable 0, astral intact", async () => {
    const rows = [{
      event: "user_skill_registered",
      payload: JSON.stringify({
        skill_key: "flash", name_zh: "闪念🚀", category: "团队", self_built: true,
      }),
      created_at: 100,
    }];
    const r: any = await planSkillCenterFace(
      dbOf(rows), { userId: "u1", role: "member" }, undefined, NOW);
    expect(r).toMatchObject({ ok: true, ...gate });
    expect(r.skills[0].name_zh).toContain("🚀");
    expect(JSON.stringify(r)).not.toContain("�");
    const denied: any = await planSkillCenterFace(
      dbOf(rows), { userId: "u2", role: "member" }, "u1", NOW);
    expect(denied).toEqual({ ok: false, reason: "cannot_read_other_user", ...gate });
  });
});
