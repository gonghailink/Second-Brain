import { describe, expect, it } from "vitest";
import { buildCockpitBackendsBatch10 } from "../../src/lib/cockpit-ui-backends-batch10";
import { planTrialConversion } from "../../src/lib/membership-trial-conversion-core";
import { adminSetTierValue, defaultTierConfig } from "../../src/lib/membership-tier-config-core";

// 试用转付费执法: trial-held advanced switches read as
// already_owned and refused the converting order, and tier
// orders had no paid fulfilment. Conversion supersedes trial
// rows once per feature, skips paid-held, never shrinks
// expiry, ledger records once. price=null, sellable=0.
const member = { userId: "usr-m", role: "member" as const, exp: 1_900_000_000 };
const admin = { userId: "usr-a", role: "admin" as const, exp: 1_900_000_000 };
const DAY = 86400000;

function tierRow(cents: number | null) {
  let c = defaultTierConfig();
  if (cents !== null) {
    const r = adminSetTierValue(c, {
      actor_is_admin: true, actor: "owner",
      field: "advanced:monthly_cents", value: cents,
      at: "2026-12-23T20:53:00+08:00", reason: "高级档定价",
    } as never);
    if (!r.ok) throw new Error(JSON.stringify(r));
    c = r.config;
  }
  return { config_json: JSON.stringify(c), version: c.version, updated_at: Date.now() };
}

function fakeEnv(cents: number | null, trial = true) {
  const now = Date.now();
  const orders: any[] = [{
    id: "ord-t", user_id: "usr-m", feature_key: "tier:advanced",
    sku: "tier:advanced", status: "pending", created_at: now - 1000,
  }];
  const events: any[] = [];
  const ledger: any[] = [];
  if (trial) {
    for (const feature of ["iot_connect", "storage_expanded", "data_interface"])
      events.push({ target: "usr-m", event: "membership_entitlement_set",
        payload: JSON.stringify({ feature, action: "grant", source: "advanced_trial", expires_at: now + 5 * DAY }) });
    events.push({ target: "usr-m", event: "membership_trial_grant",
      payload: JSON.stringify({ tier: "advanced", trial_days: 7, prior_tier: "free",
        granted_features: ["iot_connect", "storage_expanded", "data_interface"],
        expires_at: now + 5 * DAY }) });
  }
  const row = tierRow(cents);
  const DB = {
    prepare(sql: string) {
      const call = { binds: [] as unknown[] };
      return {
        bind(...b: unknown[]) { call.binds = b; return this; },
        async run() {
          const m = sql.match(/UPDATE membership_orders SET status = '(\w+)'/);
          if (m) {
            const o = orders.find((x) => x.id === call.binds[0] && x.status === "pending");
            if (o) o.status = m[1];
            return { success: true, meta: { changes: o ? 1 : 0 } };
          }
          if (sql.includes("INSERT INTO membership_orders")) {
            const exists = orders.some((x) => x.user_id === call.binds[9] && x.sku === call.binds[10] && x.status === "pending");
            if (!exists) orders.push({ id: call.binds[0], user_id: call.binds[1],
              feature_key: call.binds[2], sku: call.binds[5], status: "pending", created_at: call.binds[7] });
            return { success: true, meta: { changes: exists ? 0 : 1 } };
          }
          if (sql.includes("INSERT INTO admin_events")) {
            events.push({ target: String(call.binds[2]), event: String(call.binds[4]), payload: String(call.binds[5]) });
            return { success: true, meta: { changes: 1 } };
          }
          if (sql.includes("INSERT INTO membership_account_record_events")) {
            const [seq, account_id, kind, at, tier, detail_zh, order_ref, expires_at] = call.binds as any[];
            ledger.push({ seq, account_id, kind, at, tier, detail_zh, order_ref, expires_at });
            return { success: true, meta: { changes: 1 } };
          }
          return { success: true, meta: { changes: 0 } };
        },
        async first() {
          if (sql.includes("membership_tier_config")) return row;
          if (sql.includes("FROM membership_orders"))
            return orders.find((x) => x.id === call.binds[0]) ?? null;
          if (sql.includes("membership_entitlement_set")) {
            const rows = events.filter((e) => e.event === "membership_entitlement_set"
              && e.target === call.binds[0] && JSON.parse(e.payload).feature === call.binds[1]);
            const last = rows[rows.length - 1];
            return last ? { id: "ev", actor_id: "usr-a", target_user_id: last.target,
              workspace_id: "", event: last.event, payload: last.payload, created_at: Date.now() } : null;
          }
          return null;
        },
        async all() {
          if (sql.includes("membership_trial_grant"))
            return { results: events.filter((e) => e.event === "membership_trial_grant" && e.target === call.binds[0])
              .map((e) => ({ id: "ev", payload: e.payload, created_at: Date.now() })) };
          if (sql.includes("membership_account_record_events"))
            return { results: ledger.filter((r) => r.account_id === call.binds[0]) };
          if (sql.includes("FROM membership_orders"))
            return { results: orders.filter((x) => x.user_id === call.binds[0] && x.status === "pending") };
          if (sql.includes("membership_entitlement_set")) {
            const feats = call.binds.slice(1);
            const latest = new Map();
            for (const e of events.filter((x) => x.event === "membership_entitlement_set" && x.target === call.binds[0])) {
              const f = JSON.parse(e.payload).feature;
              if (feats.includes(f)) latest.set(f, e);
            }
            return { results: [...latest.values()].map((e) => ({ id: "ev", actor_id: "usr-a",
              target_user_id: e.target, workspace_id: "", event: e.event, payload: e.payload, created_at: Date.now() })) };
          }
          return { results: [] };
        },
      };
    },
  };
  return { env: { DB } as never, orders, events, ledger };
}

describe("trial conversion core", () => {
  it("price gate, supersede once, paid-held skipped, no shrink", () => {
    const now = Date.UTC(2026, 11, 23);
    expect(planTrialConversion({ tier: "advanced", configuredMonthlyCents: null, nowMs: now }))
      .toEqual({ ok: false, reason: "price_pending_no_grant" });
    const trial = { expires_at: now + 5 * DAY, granted_features: ["iot_connect", "storage_expanded", "data_interface"] };
    const r: any = planTrialConversion({ tier: "advanced", configuredMonthlyCents: 5000, nowMs: now, trial,
      existing: { iot_connect: { action: "grant", source: "advanced_trial", expires_at: now + 5 * DAY },
        storage_expanded: { action: "grant", source: "tier_paid", expires_at: now + 400 * DAY },
        data_interface: { action: "grant", source: "advanced_trial", expires_at: now + 5 * DAY } } });
    expect(r.ok).toBe(true);
    expect(r.converted_from_trial).toBe(true);
    // renewal extends the live paid expiry, so that feature
    // gets its one extending grant too — not skipped, not doubled
    expect(r.skipped_paid_held).toEqual([]);
    expect(r.grants).toHaveLength(3);
    const perm: any = planTrialConversion({ tier: "entry", configuredMonthlyCents: 100, nowMs: now,
      existing: { iot_connect: { action: "grant", source: "tier_paid", expires_at: null } } });
    expect(perm.skipped_paid_held).toEqual(["iot_connect"]);
    expect(perm.grants).toHaveLength(0);
    expect(r.expires_at).toBeGreaterThan(now + 400 * DAY); // renewal extends live paid
    expect(r.price).toBeNull();
  });
});

describe("trial conversion wiring", () => {
  it("trial member can place converting order, not already_owned", async () => {
    const { env } = fakeEnv(5000);
    const b = buildCockpitBackendsBatch10(env)["membership-switch"]!;
    const r: any = await b.place_order("tier:advanced", { session: member });
    expect(r.reason).not.toBe("already_owned");
    expect(r.ok).toBe(true);
  });
  it("paid callback supersedes trial once, ledger once, repeat duplicate", async () => {
    const { env, orders, events, ledger } = fakeEnv(5000);
    const b = buildCockpitBackendsBatch10(env)["membership-switch"]!;
    const r: any = await b.payment_event("ord-t", "paid", 1, { session: admin });
    expect(r.ok).toBe(true);
    expect(r.grant.converted_from_trial).toBe(true);
    expect(r.grant.features).toHaveLength(3);
    expect(r.grant.expires_at).toBeGreaterThan(Date.now() + 20 * DAY);
    expect(orders[0].status).toBe("fulfilled");
    const grants = events.filter((e) => e.event === "membership_entitlement_set"
      && JSON.parse(e.payload).source === "trial_converted_paid");
    expect(grants).toHaveLength(3);
    expect(events.filter((e) => e.event === "membership_trial_converted")).toHaveLength(1);
    expect(ledger.filter((x) => x.kind === "payment")).toHaveLength(1);
    expect(ledger.filter((x) => x.tier === "advanced")).toHaveLength(1);
    const dup: any = await b.payment_event("ord-t", "paid", 1, { session: admin });
    expect(dup.duplicate).toBe(true);
    expect(events.filter((e) => e.event === "membership_trial_converted")).toHaveLength(1);
    expect(ledger.filter((x) => x.kind === "payment")).toHaveLength(1);
    const use: any = await b.can_use("data_interface", { session: member });
    expect(use.allowed).toBe(true);
  });
  it("unset price refuses conversion, trial untouched, order pending", async () => {
    const { env, orders, events, ledger } = fakeEnv(null);
    const b = buildCockpitBackendsBatch10(env)["membership-switch"]!;
    const r: any = await b.payment_event("ord-t", "paid", 1, { session: admin });
    expect(r.ok).toBe(false);
    expect(r.code).toBe("ORDER_PRICE_PENDING");
    expect(orders[0].status).toBe("pending");
    expect(events.filter((e) => e.event === "membership_trial_converted")).toHaveLength(0);
    expect(ledger).toHaveLength(0);
  });
});
