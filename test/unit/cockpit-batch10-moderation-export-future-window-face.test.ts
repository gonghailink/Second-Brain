import { describe, expect, it } from "vitest";
import { buildCockpitBackendsBatch10 } from "../../src/lib/cockpit-ui-backends-batch10";

// Batch10 moderation (status/sanction/appeal/review) and
// export_my_data reads had no SQL time window: future/text-time
// polluted rows topped ORDER BY created_at DESC, ate the whole
// LIMIT 500/200/100 window and hid the true sanction, appeal,
// orders and entitlements; export also echoed raw polluted
// order rows. SQL now carries created_at > 0 AND <= now+60s,
// moderation uses the closed event set, JS re-checks producer
// time and export orders go through the stored-order rebuild.
const member = { userId: "usr-m", role: "member" as const, exp: 1_900_000_000 };
const admin = { userId: "usr-a", role: "admin" as const, exp: 1_900_000_000 };
const FUTURE = Date.now() + 86_400_000;
const NOW = Date.now();

type Call = { sql: string; binds: unknown[] };

function fakeEnv(opts: {
  moderation?: unknown[];
  orders?: unknown[];
  entitlements?: unknown[];
}) {
  const calls: Call[] = [];
  const DB = {
    prepare(sql: string) {
      const call: Call = { sql, binds: [] };
      calls.push(call);
      const stmt: any = {
        bind(...b: unknown[]) { call.binds = b; return stmt; },
        async first() { return null; },
        async all() {
          if (sql.includes("moderation_sanction")) {
            return { results: opts.moderation ?? [] };
          }
          if (sql.includes("membership_orders")) {
            return { results: opts.orders ?? [] };
          }
          if (sql.includes("membership_entitlement_set")) {
            return { results: opts.entitlements ?? [] };
          }
          return { results: [] };
        },
        async run() { return { success: true, meta: { changes: 1 } }; },
      };
      return stmt;
    },
  };
  return { env: { DB } as never, calls };
}

function expectWindow(calls: Call[], marker: string) {
  const hit = calls.filter((c) => c.sql.includes(marker));
  expect(hit.length).toBeGreaterThan(0);
  for (const c of hit) {
    expect(c.sql).toContain("created_at > 0 AND created_at <= ?");
    const ceiling = c.binds[c.binds.length - 1];
    expect(typeof ceiling).toBe("number");
    expect(ceiling as number).toBeGreaterThan(NOW);
    expect(ceiling as number).toBeLessThanOrEqual(Date.now() + 60_000);
  }
}

const sanction = (level: number, created_at: unknown) => ({
  event: "moderation_sanction",
  payload: JSON.stringify({ level, sanction_reason: "真处罚😀" }),
  created_at,
});

describe("cockpit batch10 moderation/export future window face", () => {
  it("future ban/review rows never decide today's moderation state", async () => {
    const f = fakeEnv({
      moderation: [
        sanction(4, FUTURE),
        {
          event: "moderation_appeal_review",
          payload: JSON.stringify({ decision: "overturn", level_after: 0 }),
          created_at: FUTURE,
        },
        sanction(1, NOW - 1000),
      ],
    });
    const b: any = buildCockpitBackendsBatch10(f.env)["membership-switch"];
    const status = await b.moderation_status(undefined, { session: member });
    expect(status).toMatchObject({
      ok: true, level: 1, level_key: "warning", sellable: 0,
    });
    expect(status.last_reason).toContain("😀");
    expect(JSON.stringify(status)).not.toContain("�");
    // Closed event set, no LIKE window-eater.
    for (const c of f.calls.filter((x) => x.sql.includes("moderation_"))) {
      expect(c.sql).not.toContain("LIKE 'moderation_%'");
    }
    expectWindow(f.calls, "moderation_sanction");

    // Sanction ladder continues from the true level 1, not the
    // future ban: stepwise to 2 is allowed.
    const f2 = fakeEnv({ moderation: [sanction(4, FUTURE), sanction(1, NOW - 1000)] });
    const b2: any = buildCockpitBackendsBatch10(f2.env)["membership-switch"];
    const next = await b2.moderation_sanction("usr-m", 2, "再犯", false,
      { session: admin });
    expect(next).toMatchObject({ ok: true, level_before: 1, level: 2 });
  });

  it("export drops future/polluted orders and entitlements, true rows intact", async () => {
    const f = fakeEnv({
      orders: [
        { id: "o-future", user_id: "usr-m", sku: "sku-a", feature_key: "iot_connect", status: "fulfilled", created_at: FUTURE },
        { id: "o-bad-status", user_id: "usr-m", sku: "sku-a", feature_key: "iot_connect", status: "hacked", created_at: NOW - 500 },
        { id: "o-other", user_id: "usr-x", sku: "sku-a", feature_key: "iot_connect", status: "fulfilled", created_at: NOW - 400 },
        { id: "o-real😀", user_id: "usr-m", sku: "sku-a", feature_key: "iot_connect", status: "fulfilled", created_at: NOW - 1000 },
      ],
      entitlements: [
        { event: "membership_entitlement_set", payload: JSON.stringify({ feature: "iot_connect", action: "grant" }), created_at: FUTURE },
        { event: "membership_entitlement_set", payload: JSON.stringify({ feature: "iot_connect", action: "grant" }), created_at: NOW - 1000 },
      ],
    });
    const b: any = buildCockpitBackendsBatch10(f.env)["membership-switch"];
    const out = await b.export_my_data({ session: member });
    expect(out.ok).toBe(true);
    expect(out.orders).toEqual([{
      id: "o-real😀", sku: "sku-a", feature_key: "iot_connect",
      status: "fulfilled", created_at: NOW - 1000,
    }]);
    expect(out.entitlements).toHaveLength(1);
    expect(out.entitlements[0].created_at).toBe(NOW - 1000);
    expect(JSON.stringify(out)).not.toContain("�");
    expectWindow(f.calls, "membership_orders");
    expectWindow(f.calls, "membership_entitlement_set");
  });
});
