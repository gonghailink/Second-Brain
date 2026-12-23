import { describe, expect, it } from "vitest";
import { buildCockpitBackendsBatch10 } from "../../src/lib/cockpit-ui-backends-batch10";
import { planDataPackGrant, dataPackGrantVerdict } from "../../src/lib/membership-data-pack-grant-core";
import { adminSetPrice, defaultFlexiblePricing } from "../../src/lib/flexible-pricing-core";

const member = { userId: "usr-m", role: "member" as const, exp: 1_900_000_000 };
const admin = { userId: "usr-a", role: "admin" as const, exp: 1_900_000_000 };
const AT = "2026-12-23T20:07:00+08:00";

function pricingRow(packs: [string, number | null][]) {
  let c = defaultFlexiblePricing();
  for (const [k, v] of packs) {
    const r = adminSetPrice(c, { actor_is_admin: true, actor: "owner", field: `pack:${k}`, price_cents: v, at: AT, reason: "数据包定价" });
    if (!r.ok) throw new Error(r.reason);
    c = r.config;
  }
  return { config_json: JSON.stringify(c), version: c.version, updated_at: Date.now() };
}

function fakeEnv(packs: [string, number | null][], seedEvents: any[] = []) {
  const orders = [{ id: "ord-p", user_id: "usr-m", feature_key: "pack:energy", sku: "pack:energy", status: "pending", created_at: Date.now() - 1000 }];
  const events = [...seedEvents];
  const row = pricingRow(packs);
  const DB = {
    prepare(sql: string) {
      const call = { binds: [] as unknown[] };
      return {
        bind(...b: unknown[]) { call.binds = b; return this; },
        async run() {
          const m = sql.match(/UPDATE membership_orders SET status = '(\w+)'/);
          if (m) {
            const o = orders.find((x) => x.id === call.binds[0] && (sql.includes("'pending'") ? x.status === "pending" : ["paid", "fulfilled"].includes(x.status)));
            if (o) o.status = m[1];
            return { success: true, meta: { changes: o ? 1 : 0 } };
          }
          if (sql.includes("INSERT INTO admin_events")) {
            events.push({ target: String(call.binds[2]), event: String(call.binds[4]), payload: String(call.binds[5]) });
            return { success: true, meta: { changes: 1 } };
          }
          return { success: true, meta: { changes: 0 } };
        },
        async first() {
          if (sql.includes("membership_flexible_pricing")) return row;
          if (sql.includes("FROM membership_orders")) return orders.find((x) => x.id === call.binds[0]) ?? null;
          if (sql.includes("membership_entitlement_set")) {
            const rows = events.filter((e) => e.event === "membership_entitlement_set" && e.target === call.binds[0] && JSON.parse(e.payload).feature === call.binds[1]);
            const last = rows[rows.length - 1];
            return last ? { id: "ev", actor_id: "usr-a", target_user_id: last.target, workspace_id: "", event: last.event, payload: last.payload, created_at: Date.now() } : null;
          }
          return null;
        },
        async all() { return { results: [] }; },
      };
    },
  };
  return { env: { DB } as never, orders, events };
}

describe("data pack grant core", () => {
  it("price gate, term validation, renewal extends live expiry", () => {
    const now = Date.UTC(2026, 11, 23);
    expect(planDataPackGrant({ sku: "pack:energy", configuredMonthlyCents: null, nowMs: now }))
      .toEqual({ ok: false, reason: "price_pending_no_grant" });
    expect(planDataPackGrant({ sku: "pack:energy", configuredMonthlyCents: 500, termMonths: 13, nowMs: now }).ok).toBe(false);
    const fresh: any = planDataPackGrant({ sku: "pack:energy", configuredMonthlyCents: 500, termMonths: 3, nowMs: now });
    expect(fresh.expires_at).toBe(Date.UTC(2027, 2, 23));
    const live = Date.UTC(2027, 0, 23);
    const ext: any = planDataPackGrant({ sku: "pack:energy", configuredMonthlyCents: 500, nowMs: now, existingExpiresAt: live });
    expect(ext.extends_existing).toBe(true);
    expect(ext.expires_at).toBe(Date.UTC(2027, 1, 23));
    expect(dataPackGrantVerdict({ action: "grant", expires_at: now - 1 }, now).state).toBe("expired");
    expect(dataPackGrantVerdict({ action: "revoke" }, now).state).toBe("revoked");
  });
});

describe("data pack paid fulfilment (price gate, sellable=0)", () => {
  it("unset price refuses, no grant, order stays pending", async () => {
    const { env, orders, events } = fakeEnv([["energy", 500], ["energy", null]]);
    const b = buildCockpitBackendsBatch10(env)["membership-switch"]!;
    const r: any = await b.payment_event("ord-p", "paid", undefined, { session: admin });
    expect(r.ok).toBe(false);
    expect(r.code).toBe("ORDER_PRICE_PENDING");
    expect(orders[0].status).toBe("pending");
    expect(events).toEqual([]);
  });
  it("priced pack grants, can_use active, repeat duplicate, refund revokes", async () => {
    const { env, orders, events } = fakeEnv([["energy", 500]]);
    const b = buildCockpitBackendsBatch10(env)["membership-switch"]!;
    const r: any = await b.payment_event("ord-p", "paid", 3, { session: admin });
    expect(r.ok).toBe(true);
    expect(r.status).toBe("fulfilled");
    expect(r.grant.feature).toBe("data_pack:energy");
    expect(r.grant.term_months).toBe(3);
    expect(r.grant.expires_at).toBeGreaterThan(Date.now());
    expect(orders[0].status).toBe("fulfilled");
    const use: any = await b.can_use("data_pack:energy", { session: member });
    expect(use.allowed).toBe(true);
    expect(use.state).toBe("active");
    const dup: any = await b.payment_event("ord-p", "paid", 3, { session: admin });
    expect(dup.duplicate).toBe(true);
    expect(events.filter((e) => e.event === "membership_entitlement_set")).toHaveLength(1);
    const refund: any = await b.payment_event("ord-p", "refunded", undefined, { session: admin });
    expect(refund.entitlement_revoked).toBe(true);
    const after: any = await b.can_use("data_pack:energy", { session: member });
    expect(after.allowed).toBe(false);
    expect(after.state).toBe("revoked");
  });
  it("expired grant reclaims: can_use denied entitlement_expired", async () => {
    const seed = [{ target: "usr-m", event: "membership_entitlement_set", payload: JSON.stringify({ feature: "data_pack:energy", action: "grant", expires_at: Date.now() - 1000 }) }];
    const { env } = fakeEnv([["energy", 500]], seed);
    const b = buildCockpitBackendsBatch10(env)["membership-switch"]!;
    const use: any = await b.can_use("data_pack:energy", { session: member });
    expect(use.allowed).toBe(false);
    expect(use.reason).toBe("entitlement_expired");
  });
});
