import { describe, expect, it } from "vitest";
import { buildCockpitBackendsBatch10 } from "../../src/lib/cockpit-ui-backends-batch10";

const now = Date.now();
const future = now + 86_400_000;
const row = (payload: unknown, created_at: number) => ({
  payload: JSON.stringify(payload), created_at,
});
const ledger: Record<string, ReturnType<typeof row>[]> = {
  iot_device_connected: [
    row({ device_id: "dev-1" }, now - 1000),
    row({ device_id: "dev-2" }, future),
    row({ device_id: "dev-\u{1f600}" }, -5),
  ],
  data_source_selected: [
    row({ source_id: "src-1", source_kind: "platform" }, now - 1000),
    row({ source_id: "src-2", source_kind: "platform" }, future),
  ],
  storage_bytes_written: [
    row({ write_key: "k1", bytes: 100 }, now - 1000),
    row({ write_key: "k2", bytes: 9_000_000_000_000_000 }, future),
  ],
  virtual_shop_opened: [
    row({ shop_id: "shop-\u{1f600}" }, now - 1000),
    row({ shop_id: "shop-future" }, future),
  ],
  virtual_ad_placed: [row({ ad_id: "ad-future" }, future)],
};
const grants = ["iot_connect", "data_interface", "storage_expanded",
  "virtual_shop", "virtual_ads"];

function fakeEnv() {
  const calls: { sql: string; binds: unknown[] }[] = [];
  const DB = {
    prepare(sql: string) {
      const call = { sql, binds: [] as unknown[] };
      calls.push(call);
      const stmt: any = {
        bind(...b: unknown[]) { call.binds = b; return stmt; },
        async run() { return { meta: { changes: 1 } }; },
        async first() { return null; },
        async all() {
          if (sql.includes("membership_entitlement_set")) {
            return { results: grants.map((f) => ({
              id: `e-${f}`, actor_id: "admin", target_user_id: "usr-1",
              workspace_id: "", event: "membership_entitlement_set",
              payload: JSON.stringify({ feature: f, action: "grant" }),
              created_at: now - 1000,
            })) };
          }
          if (sql.includes("FROM admin_events") && (call.binds[1] as string) in ledger) {
            return { results: ledger[call.binds[1] as string] };
          }
          return { results: [] };
        },
      };
      return stmt;
    },
  };
  return { env: { DB } as never, calls };
}
const ctx = { session: { userId: "usr-1", role: "member" } };

describe("cockpit batch10 quota ledger future window face", () => {
  it("future planted rows eat no quota, block no duplicate, list nowhere", async () => {
    const { env, calls } = fakeEnv();
    const b = (buildCockpitBackendsBatch10(env) as any)["membership-switch"];

    const dev = await b.connect_device("dev-2", ctx);
    expect(dev).toMatchObject({ ok: true, devices_used: 2, price: null });
    expect(dev.duplicate).toBeUndefined();

    const src = await b.select_data_source("src-2", "platform", ctx);
    expect(src).toMatchObject({ ok: true, sources_used: 2, price: null });
    expect(src.duplicate).toBeUndefined();

    const store = await b.storage_write(50, "k2", ctx);
    expect(store).toMatchObject({ ok: true, bytes_used: 150, price: null });
    expect(store.duplicate).toBeUndefined();

    const shop = await b.open_shop("shop-future", ctx);
    expect(shop.ok).toBe(true);
    expect(shop.duplicate).toBeUndefined();

    const market = await b.cockpit_right_market(ctx);
    expect(market.shop_count).toBe(1);
    expect(market.shops[0].shop_id).toBe("shop-\u{1f600}");
    expect(market.ad_count).toBe(0);
    expect(JSON.stringify(market)).not.toContain("\ufffd");

    const ledgerCalls = calls.filter((c) =>
      c.sql.includes("length(payload) BETWEEN 1 AND 16384"));
    expect(ledgerCalls.length).toBeGreaterThanOrEqual(6);
    for (const c of ledgerCalls) {
      expect(c.sql).toContain("created_at > 0 AND created_at <= ?");
      expect(c.sql).toContain("ORDER BY created_at ASC, rowid ASC LIMIT 5000");
      expect(c.binds[0]).toBe("usr-1");
      expect(c.binds[2] as number).toBeGreaterThanOrEqual(now + 60_000);
      expect(c.binds[2] as number).toBeLessThanOrEqual(Date.now() + 60_000);
    }
  });
});
