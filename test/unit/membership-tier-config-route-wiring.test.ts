import { describe, expect, it } from "vitest";
import { handleCockpitRoutes } from "../../src/routes/cockpit-auth";
import { TIER_CONFIG_ADMIN_PATH } from "../../src/lib/membership-tier-config-admin-core";

// 数值配置后台接线: the admin core existed but no cockpit route
// dispatched to it — POST fell to the asset face (405) and GET
// served static. Values must be admin-settable with no release
// (掌舵人 2026-12-23 16:29/16:30), price=null, sellable=0.
const SID = "a".repeat(64);
const exp = Math.floor(Date.now() / 1000) + 3600;

function harness(role: "admin" | "member" = "admin") {
  let row: { config_json: string; version: number; updated_at: number } | null = null;
  const db = {
    prepare(sql: string) {
      const stmt = (args: unknown[]) => ({
        bind(...a: unknown[]) { return stmt(a); },
            async first() {
              if (sql.includes("FROM users")) {
                return { role, suspended: 0, removed_at: null };
              }
              if (sql.includes("membership_tier_config")) return row;
              return null;
            },
            async run() {
              if (sql.includes("membership_tier_config")) {
                const [json, version, updated_at, expected] = args as [string, number, number, number];
                if (row && row.version !== expected) {
                  return { meta: { changes: 0 } };
                }
                row = { config_json: json, version, updated_at };
                return { meta: { changes: 1 } };
              }
              return { meta: { changes: 0 } };
            },
      });
      return stmt([]);
    },
  };
  const kv = {
    async get(key: string) {
      return key === `cockpit-session:${SID}`
        ? JSON.stringify({ userId: "owner", role, exp })
        : null;
    },
    async put() {},
    async delete() {},
  };
  const env: any = {
    DB: db,
    OAUTH_KV: kv,
    ASSETS: { fetch: async () => new Response("asset", { status: 200 }) },
  };
  return { env, get row() { return row; } };
}

const req = (method: string, body?: unknown, origin = "https://mother.example") =>
  new Request(`https://mother.example${TIER_CONFIG_ADMIN_PATH}`, {
    method,
    headers: {
      cookie: `sb_cockpit=${SID}`,
      origin,
      "content-type": "application/json",
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
const call = (h: ReturnType<typeof harness>, r: Request) =>
  handleCockpitRoutes(r, new URL(r.url), h.env);

describe("tier-config admin route wiring", () => {
  it("admin GET returns defaults, price=null sellable=0", async () => {
    const h = harness();
    const r = await call(h, req("GET"));
    expect(r?.status).toBe(200);
    const b: any = await r!.json();
    expect(b.config.tiers.medium.iot_device_quota).toBe(5);
    expect(b.config_source).toBe("default");
    expect(b.price).toBeNull();
    expect(b.sellable).toBe(0);
  });

  it("admin POST sets value, persists, GET reads it back", async () => {
    const h = harness();
    const r = await call(h, req("POST", {
      field: "medium:iot_device_quota", value: 8,
      reason: "生态扩容", expected_version: 0,
    }));
    expect(r?.status).toBe(200);
    const b: any = await r!.json();
    expect(b.config.tiers.medium.iot_device_quota).toBe(8);
    expect(b.config.version).toBe(1);
    expect(h.row?.version).toBe(1);
    const g = await call(h, req("GET"));
    const gb: any = await g!.json();
    expect(gb.config.tiers.medium.iot_device_quota).toBe(8);
    expect(gb.config_source).toBe("stored");
  });

  it("member refused by gate, cross-origin POST refused, nothing saved", async () => {
    const m = harness("member");
    expect((await call(m, req("GET")))?.status).toBe(403);
    const h = harness();
    const r = await call(h, req("POST",
      { field: "medium:iot_device_quota", value: 8, reason: "x" },
      "https://evil.example"));
    expect(r?.status).toBe(403);
    expect(h.row).toBeNull();
  });
});
