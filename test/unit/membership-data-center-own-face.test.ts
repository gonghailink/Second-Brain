import { describe, expect, it } from "vitest";
import { planDataCenterFace } from "../../src/lib/membership-data-center-face-core";
import { appendAccountRecord } from "../../src/lib/membership-account-record-core";

const NOW = Date.parse("2026-12-28T00:00:00Z");
function ledger() {
  let rows: any[] = [];
  const add = (e: any) => {
    const r: any = appendAccountRecord(rows, e);
    expect(r.ok).toBe(true);
    rows = r.ledger;
  };
  add({ accountId: "u1", kind: "register", at: "2026-12-01T00:00:00Z", tier: "free", detailZh: "注册" });
  add({ accountId: "u1", kind: "upgrade", at: "2026-12-02T00:00:00Z", tier: "medium", detailZh: "升级", expiresAt: "2027-12-02T00:00:00Z" });
  return rows;
}
const grant = {
  payload: JSON.stringify({ feature: "data_pack:energy", action: "grant", expires_at: NOW + 40 * 86400000 }),
  created_at: 300,
};
function dbOf(grants: any[], capture?: { sql?: string; binds?: unknown[] }) {
  const rows = ledger();
  return {
    prepare: (sql: string) => ({
      bind: (...args: unknown[]) => ({
        all: async () => {
          if (sql.includes("admin_events")) {
            if (capture) { capture.sql = sql; capture.binds = args; }
            return { results: grants };
          }
          return { results: rows.filter((r) => r.account_id === args[0]) };
        },
      }),
    }),
  } as any;
}

describe("data center own face", () => {
  it("inherited admin/userId and hidden role do not impersonate; accessor never invoked", async () => {
    const db = dbOf([grant]);
    const inherited: any = await planDataCenterFace(db,
      Object.create({ userId: "a1", role: "admin" }), "u1", NOW);
    expect(inherited).toMatchObject({ ok: false, reason: "cannot_read_other_user", price: null });
    const hidden: any = { userId: "u2" };
    Object.defineProperty(hidden, "role", { value: "admin", enumerable: false });
    const hiddenR: any = await planDataCenterFace(db, hidden, "u1", NOW);
    expect(hiddenR).toMatchObject({ ok: false, reason: "cannot_read_other_user" });
    let calls = 0;
    const accessor: any = { userId: "u2" };
    Object.defineProperty(accessor, "role", {
      enumerable: true, get() { calls++; return "admin"; },
    });
    const accR: any = await planDataCenterFace(db, accessor, "u1", NOW);
    expect(accR).toMatchObject({ ok: false, reason: "cannot_read_other_user" });
    expect(calls).toBe(0);
    const noId: any = await planDataCenterFace(db,
      Object.create({ userId: "u1", role: "member" }), undefined, NOW);
    expect(noId).toMatchObject({ ok: false, reason: "account_id_invalid" });
  });
  it("SQL window/payload guard with ceiling bind; clean shape intact, no U+FFFD", async () => {
    const capture: { sql?: string; binds?: unknown[] } = {};
    const r: any = await planDataCenterFace(dbOf([grant], capture),
      { userId: "u1", role: "member" }, undefined, NOW);
    expect(r.ok).toBe(true);
    expect(r.packs.map((p: any) => [p.pack, p.state])).toEqual([["energy", "active"]]);
    expect(r.price).toBeNull();
    expect(r.purchasable).toBe(false);
    expect(capture.sql).toContain("created_at > 0 AND created_at <= ?");
    expect(capture.sql).toContain("length(payload) BETWEEN 1 AND 16384");
    expect(capture.binds).toEqual(["u1", NOW + 60000]);
    expect(JSON.stringify(r)).not.toContain("�");
  });
  it("clean admin still audits; astral-plane account id retained", async () => {
    const audit: any = await planDataCenterFace(dbOf([grant]),
      { userId: "a1", role: "admin" }, "u1", NOW);
    expect(audit.ok).toBe(true);
    expect(audit.scope).toBe("admin_panel");
    expect(audit.can_buy_reason).toBe("admin_superset_no_membership_gate");
    const astral: any = await planDataCenterFace(dbOf([]),
      { userId: "u𐀀", role: "member" }, undefined, NOW);
    expect(astral.ok).toBe(true);
    expect(astral.account_id).toBe("u𐀀");
    expect(JSON.stringify(astral)).not.toContain("�");
  });
});
