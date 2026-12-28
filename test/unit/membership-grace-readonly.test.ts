import { describe, expect, it } from "vitest";
import { appendAccountRecord } from "../../src/lib/membership-account-record-core";
import { decideGraceAction } from "../../src/lib/membership-grace-readonly-core";
import { buildCockpitBackendsBatch10 } from "../../src/lib/cockpit-ui-backends-batch10";

function ledger(expiresAt: string) {
  let rows: any[] = [];
  const add = (e: any) => {
    const r: any = appendAccountRecord(rows, e);
    expect(r.ok).toBe(true);
    rows = r.ledger;
  };
  add({ accountId: "u1", kind: "register", at: "2026-12-01T00:00:00Z", tier: "free", detailZh: "注册自动免费档" });
  add({ accountId: "u1", kind: "order", at: "2026-12-02T00:00:00Z", detailZh: "下单中级档", orderRef: "ord-1" });
  add({ accountId: "u1", kind: "payment", at: "2026-12-02T01:00:00Z", detailZh: "已付款", orderRef: "ord-1" });
  add({ accountId: "u1", kind: "upgrade", at: "2026-12-02T02:00:00Z", tier: "medium", expiresAt, detailZh: "自动升级中级档" });
  return rows;
}

describe("grace readonly gate", () => {
  const rows = ledger("2027-01-02T00:00:00Z");
  it("in grace (expiry+2d): write refused named, export/read/renew open", () => {
    const w: any = decideGraceAction(rows, "u1", "2027-01-04T00:00:00Z", "write");
    expect(w).toMatchObject({ allowed: false, reason: "grace_readonly", state: "grace", readonly: true, price: null });
    expect(w.grace_ends_at).toBe("2027-01-09T00:00:00.000Z");
    for (const a of ["export", "read", "renew"] as const) {
      expect(decideGraceAction(rows, "u1", "2027-01-04T00:00:00Z", a).allowed).toBe(true);
    }
  });
  it("active and past-grace writes not refused by this gate", () => {
    expect(decideGraceAction(rows, "u1", "2026-12-20T00:00:00Z", "write"))
      .toMatchObject({ allowed: true, state: "active" });
    expect(decideGraceAction(rows, "u1", "2027-01-20T00:00:00Z", "write"))
      .toMatchObject({ allowed: true, state: "expired" });
  });
  it("no ledger chain is not grace; broken chain fails closed", () => {
    expect(decideGraceAction([], "u9", "2027-01-04T00:00:00Z", "write").allowed).toBe(true);
    const broken: any = [{ seq: 1, account_id: "u1", kind: "bogus", at: "x", tier: null, detail_zh: "", order_ref: null, expires_at: null }];
    expect(decideGraceAction(broken, "u1", "2027-01-04T00:00:00Z", "write"))
      .toMatchObject({ allowed: false, reason: "account_ledger_invalid" });
  });
  it("unknown action fails closed, never echoed; non-array rows fail closed", () => {
    for (const a of ["Write", "write ", "delete", "\ud800", "", null, 42, {}] as any[]) {
      const d: any = decideGraceAction(rows, "u1", "2027-01-04T00:00:00Z", a);
      expect(d).toMatchObject({ allowed: false, action: null, reason: "grace_action_invalid", price: null });
      expect(JSON.stringify(d)).not.toContain("\ufffd");
    }
    expect(decideGraceAction(null as any, "u1", "2027-01-04T00:00:00Z", "write"))
      .toMatchObject({ allowed: false, reason: "account_ledger_invalid" });
    // Named open actions still open in grace.
    expect(decideGraceAction(rows, "u1", "2027-01-04T00:00:00Z", "export").allowed).toBe(true);
  });
});

describe("batch10 write wiring in grace", () => {
  it("connect_device/storage_write refused, no ledger write; admin direct", async () => {
    const rows = ledger(new Date(Date.now() - 2 * 86400000).toISOString());
    const inserted: unknown[][] = [];
    const db = {
      prepare(sql: string) {
        return {
          async first() { return null; },
          bind() {
            return {
              async all() {
                if (sql.includes("membership_account_record_events")) return { results: rows };
                if (sql.includes("membership_entitlement_set")) {
                  return { results: ["iot_connect", "storage_expanded"].map((f) => ({
                    id: `e-${f}`, actor_id: "admin", target_user_id: "u1", workspace_id: "",
                    event: "membership_entitlement_set",
                    payload: JSON.stringify({ feature: f, action: "grant" }), created_at: 1,
                  })) };
                }
                return { results: [] };
              },
              async first() { return null; },
              async run() { inserted.push([]); return { meta: { changes: 1 } }; },
            };
          },
        };
      },
    };
    const b: any = buildCockpitBackendsBatch10({ DB: db } as never);
    const member = { session: { userId: "u1", role: "member" } };
    expect(await b["membership-switch"].connect_device("dev-1", member))
      .toMatchObject({ ok: false, reason: "grace_readonly", price: null });
    expect(await b["membership-switch"].storage_write(1024, "wk-1", member))
      .toMatchObject({ ok: false, reason: "grace_readonly" });
    expect(inserted.length).toBe(0);
    const admin = { session: { userId: "u1", role: "admin" } };
    const r = await b["membership-switch"].connect_device("dev-1", admin);
    expect(r.ok).toBe(true);
  });
  it("ledger query failure refuses member writes fail-closed, no insert", async () => {
    const inserted: unknown[][] = [];
    const db = {
      prepare(sql: string) {
        return {
          async first() { return null; },
          bind() {
            return {
              async all() {
                if (sql.includes("membership_account_record_events")) {
                  throw new Error("d1 unavailable");
                }
                return { results: [] };
              },
              async first() { return null; },
              async run() { inserted.push([]); return { meta: { changes: 1 } }; },
            };
          },
        };
      },
    };
    const b: any = buildCockpitBackendsBatch10({ DB: db } as never);
    const member = { session: { userId: "u1", role: "member" } };
    expect(await b["membership-switch"].connect_device("dev-1", member))
      .toMatchObject({ ok: false, reason: "account_ledger_invalid", price: null, purchasable: false });
    expect(inserted.length).toBe(0);
  });
});
