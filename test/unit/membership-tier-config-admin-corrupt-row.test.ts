import { describe, expect, it } from "vitest";
import {
  handleTierConfigAdminRoute,
  TIER_CONFIG_ADMIN_PATH,
} from "../../src/lib/membership-tier-config-admin-core";
import { loadStoredTierConfig } from "../../src/lib/membership-tier-config-store";

// 数值配置损坏行后台具名: a corrupt stored row throws
// tier_config_stored_invalid in the store, but the admin route
// flattened every load failure into config_unavailable
// (暂时读不到) — the admin retries a damaged row forever
// instead of核查. A syntactically broken config_json also
// leaked a raw SyntaxError instead of the uniform stored-
// invalid error. Corrupt = config_invalid 503, never
// overwritten; a genuine read outage stays config_unavailable.
// Values stay admin-settable; price=null, sellable=0.
const admin = { userId: "owner", role: "admin" as const, exp: 9999999999 };
const req = (method: string, body?: unknown) =>
  new Request(`https://mother.example${TIER_CONFIG_ADMIN_PATH}`, {
    method,
    headers: { "content-type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });

function dbWith(row: unknown) {
  return {
    prepare() {
      const stmt = (): any => ({
        bind: () => stmt(),
        first: async () => row,
        run: async () => ({ meta: { changes: 1 } }),
      });
      return stmt();
    },
  } as any;
}

describe("tier-config corrupt stored row naming", () => {
  it("broken JSON syntax rejects with the uniform stored-invalid error", async () => {
    await expect(
      loadStoredTierConfig(dbWith({
        config_json: "{oops", version: 0, updated_at: Date.UTC(2026, 0, 1),
      })),
    ).rejects.toThrow("tier_config_stored_invalid");
  });

  it("admin route names a corrupt row config_invalid, saves nothing", async () => {
    let saves = 0;
    const deps = {
      loadConfig: async () => { throw new Error("tier_config_stored_invalid"); },
      saveConfig: async () => { saves++; },
      now: () => "2026-12-23T16:45:00+08:00",
    };
    for (const r of [
      await handleTierConfigAdminRoute(req("GET"), admin, deps),
      await handleTierConfigAdminRoute(
        req("POST", { field: "medium:iot_device_quota", value: 8, reason: "x" }),
        admin, deps),
    ]) {
      expect(r.status).toBe(503);
      const b: any = await r.json();
      expect(b.ok).toBe(false);
      expect(b.reason).toBe("config_invalid");
      expect(b.reason_zh).toContain("损坏");
    }
    expect(saves).toBe(0);
  });

  it("a genuine read outage stays config_unavailable", async () => {
    const deps = {
      loadConfig: async () => { throw new Error("d1_down"); },
      saveConfig: async () => {},
      now: () => "2026-12-23T16:45:00+08:00",
    };
    const r = await handleTierConfigAdminRoute(req("GET"), admin, deps);
    expect(r.status).toBe(503);
    const b: any = await r.json();
    expect(b.reason).toBe("config_unavailable");
  });
});
