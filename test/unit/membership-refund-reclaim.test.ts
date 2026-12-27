import { describe, expect, it } from "vitest";
import { buildCockpitBackendsBatch10 } from "../../src/lib/cockpit-ui-backends-batch10";
import { planRefundReclaim, refundCoveredByOtherOrder } from "../../src/lib/membership-refund-reclaim-core";

const member = { userId: "usr-m", role: "member" as const, exp: 1_900_000_000 };
const admin = { userId: "usr-a", role: "admin" as const, exp: 1_900_000_000 };
type Order = { id: string; user_id: string; feature_key: string; sku: string; status: string; created_at: number };

function fakeEnv(seed: Order[], grants: string[] = []) {
  const orders = seed.map((o) => ({ ...o }));
  const events = grants.map((feature) => ({
    event: "membership_entitlement_set", target: "usr-m",
    payload: JSON.stringify({ feature, action: "grant", expires_at: null }),
  }));
  const ledger: any[] = [
    { seq: 1, account_id: "usr-m", kind: "register", at: "2026-12-01T00:00:00.000Z", tier: "free", detail_zh: "注册自动免费档", order_ref: null, expires_at: null },
    { seq: 2, account_id: "usr-m", kind: "upgrade", at: "2026-12-02T00:00:00.000Z", tier: "advanced", detail_zh: "付费开通订单ord-tier", order_ref: null, expires_at: "2027-12-02T00:00:00.000Z" },
  ];
  const DB = {
    prepare(sql: string) {
      const call = { binds: [] as unknown[] };
      return {
        bind(...b: unknown[]) { call.binds = b; return this; },
        async run() {
          if (sql.startsWith("UPDATE membership_orders SET status = 'refunded'")) {
            const o = orders.find((x) => x.id === call.binds[0] && (x.status === "paid" || x.status === "fulfilled"));
            if (o) o.status = "refunded";
            return { success: true, meta: { changes: o ? 1 : 0 } };
          }
          if (sql.includes("INSERT INTO admin_events")) {
            events.push({ target: String(call.binds[2]), event: String(call.binds[4]), payload: String(call.binds[5]) });
            return { success: true, meta: { changes: 1 } };
          }
          if (sql.includes("INSERT INTO membership_account_record_events")) {
            const [seq, account_id, kind, at, tier, detail_zh, order_ref, expires_at] = call.binds;
            ledger.push({ seq, account_id, kind, at, tier, detail_zh, order_ref, expires_at });
            return { success: true, meta: { changes: 1 } };
          }
          return { success: true, meta: { changes: 0 } };
        },
        async first() {
          if (sql.includes("FROM membership_orders"))
            return orders.find((x) => x.id === call.binds[0]) ?? null;
          if (sql.includes("membership_entitlement_set")) {
            const rows = events.filter((e) => e.event === "membership_entitlement_set" && e.target === call.binds[0]
              && JSON.parse(e.payload).feature === String(call.binds[1]));
            const last = rows[rows.length - 1];
            return last ? { id: "ev", actor_id: "usr-a", target_user_id: last.target, workspace_id: "", event: last.event, payload: last.payload, created_at: Date.now() } : null;
          }
          return null;
        },
        async all() {
          if (sql.includes("membership_account_record_events"))
            return { results: ledger.filter((r) => r.account_id === call.binds[0]) };
          if (sql.includes("FROM membership_orders"))
            return { results: orders.filter((o) => o.user_id === call.binds[0] && o.id !== call.binds[1]) };
          if (sql.includes("admin_events"))
            return { results: events.filter((e) => e.target === call.binds[0]).map((e) => ({ event: e.event, payload: e.payload, created_at: Date.now() })) };
          return { results: [] };
        },
      };
    },
  };
  return { env: { DB } as never, orders, events, ledger };
}
const order = (id: string, sku: string, status = "fulfilled", user = "usr-m"): Order =>
  ({ id, user_id: user, feature_key: sku, sku, status, created_at: Date.now() - 1000 });

describe("refund reclaim full chain (price=null)", () => {
  it("core plan: tier revokes tier switches only, pack/merchant never downgrade", () => {
    expect(planRefundReclaim({ sku: "tier:advanced", feature_key: "tier:advanced" }).revoke_features)
      .toEqual(["iot_connect", "storage_expanded", "data_interface"]);
    expect(planRefundReclaim({ sku: "pack:energy", feature_key: "pack:energy" }))
      .toMatchObject({ revoke_features: ["data_pack:energy"], downgrade_to_free: false, readonly_export: false });
    expect(planRefundReclaim({ sku: "virtual_shop", feature_key: "virtual_shop" }))
      .toMatchObject({ revoke_features: ["virtual_shop"], downgrade_to_free: false });
    expect(planRefundReclaim({ sku: "mystery", feature_key: "mystery" }))
      .toMatchObject({ revoke_features: [], downgrade_to_free: false, reclaim_unknown: true });
  });

  it("prototype tier sku reclaims unknown, never throws; bad sku not echoed", () => {
    for (const sku of ["tier:toString", "tier:constructor", "tier:__proto__", "tier:hasOwnProperty"]) {
      expect(planRefundReclaim({ sku, feature_key: sku }))
        .toMatchObject({ kind: "unknown", revoke_features: [], downgrade_to_free: false, reclaim_unknown: true, sellable: 0 });
    }
    // A covering-order row with a prototype sku must not
    // throw either, and does not cover a real tier refund.
    const plan = planRefundReclaim({ sku: "tier:advanced" });
    expect(refundCoveredByOtherOrder(plan, [
      { sku: "tier:toString", feature_key: "tier:toString", status: "paid" },
    ])).toBe(false);
    expect(refundCoveredByOtherOrder(plan, [
      { sku: "tier:entry", feature_key: "tier:entry", status: "paid" },
    ])).toBe(true);
    // Overlong / lone-surrogate sku is not echoed raw.
    for (const sku of ["x".repeat(5000), "tier:advanced\ud800"]) {
      const p = planRefundReclaim({ sku, feature_key: sku });
      expect(p.sku).toBe("");
      expect(p.reclaim_unknown).toBe(true);
    }
    // Real tier still plans its switches.
    expect(planRefundReclaim({ sku: "tier:entry" }).revoke_features)
      .toEqual(["iot_connect"]);
  });

  it("tier refund: all tier switches off, ledger downgrade, readonly+export, pack kept", async () => {
    const { env, events, ledger } = fakeEnv(
      [order("ord-tier", "tier:advanced"), order("ord-pack", "pack:energy")],
      ["iot_connect", "storage_expanded", "data_interface", "data_pack:energy"],
    );
    const b = buildCockpitBackendsBatch10(env)["membership-switch"]!;
    const r = (await b.payment_event("ord-tier", "refunded", { session: admin })) as any;
    expect(r).toMatchObject({ ok: true, entitlement_revoked: true, downgraded_to_free: true, readonly: true, export_available: true, price: null });
    expect(r.revoked_features).toEqual(["iot_connect", "storage_expanded", "data_interface"]);
    for (const f of ["iot_connect", "storage_expanded", "data_interface"])
      expect(((await b.can_use(f, { session: member })) as any).allowed).toBe(false);
    expect(((await b.can_use("data_pack:energy", { session: member })) as any).allowed).toBe(true);
    expect(ledger.at(-1)).toMatchObject({ kind: "downgrade", tier: "free" });
    expect(events.some((e) => e.event === "membership_order_refunded"
      && JSON.parse(e.payload).readonly_export === true)).toBe(true);
    const exp = (await b.export_my_data({ session: member })) as any;
    expect(exp.ok).toBe(true);
    expect(exp.user_id).toBe("usr-m");
    expect(exp.orders.map((o: any) => o.id)).toContain("ord-tier");
    expect(exp.account_ledger.at(-1).kind).toBe("downgrade");
    expect(exp.data_deleted).toBe(false);
    expect(exp.price).toBeNull();
  });

  it("pack refund revokes pack only, no tier downgrade", async () => {
    const { env, ledger } = fakeEnv([order("ord-pack", "pack:energy")], ["iot_connect", "data_pack:energy"]);
    const b = buildCockpitBackendsBatch10(env)["membership-switch"]!;
    const r = (await b.payment_event("ord-pack", "refunded", { session: admin })) as any;
    expect(r).toMatchObject({ ok: true, downgraded_to_free: false, readonly: false });
    expect(ledger).toHaveLength(2);
    expect(((await b.can_use("iot_connect", { session: member })) as any).allowed).toBe(true);
    expect(((await b.can_use("data_pack:energy", { session: member })) as any).allowed).toBe(false);
  });

  it("covering paid tier order: refund one, switches and tier stay", async () => {
    const { env, ledger } = fakeEnv(
      [order("ord-tier", "tier:advanced"), order("ord-tier2", "tier:advanced")],
      ["iot_connect", "storage_expanded", "data_interface"],
    );
    const b = buildCockpitBackendsBatch10(env)["membership-switch"]!;
    const r = (await b.payment_event("ord-tier", "refunded", { session: admin })) as any;
    expect(r).toMatchObject({ ok: true, covered_by_other_order: true, entitlement_revoked: false, downgraded_to_free: false });
    expect(ledger).toHaveLength(2);
    expect(((await b.can_use("iot_connect", { session: member })) as any).allowed).toBe(true);
  });

  it("export is own-scope only even when another id is passed", async () => {
    const { env } = fakeEnv([order("ord-mine", "tier:entry"), order("ord-theirs", "tier:entry", "fulfilled", "usr-x")]);
    const b = buildCockpitBackendsBatch10(env)["membership-switch"]!;
    const exp = (await b.export_my_data("usr-x", { session: member })) as any;
    expect(exp.orders.map((o: any) => o.id)).toEqual(["ord-mine"]);
  });
});
