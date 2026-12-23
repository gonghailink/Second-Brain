import { describe, expect, it } from "vitest";
import {
  handleTierConfigAdminRoute,
  TIER_CONFIG_ADMIN_PATH,
} from "../../src/lib/membership-tier-config-admin-core";
import {
  adminSetTierValue,
  defaultTierConfig,
} from "../../src/lib/membership-tier-config-core";
import { saveStoredTierConfig } from "../../src/lib/membership-tier-config-store";

// 数值配置批量保存版本: a batch bumps version once per change,
// so the storage race guard must condition on the version the
// admin read (expected_version), not new_version - 1 — otherwise
// every multi-change batch on an existing row fails to save.
const admin = { userId: "owner", role: "admin" as const, exp: 9999999999 };
const req = (body: unknown) =>
  new Request(`https://mother.example${TIER_CONFIG_ADMIN_PATH}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });

describe("tier-config batch save version guard", () => {
  it("batch apply passes the read version to saveConfig", async () => {
    let stored: any = defaultTierConfig();
    const saves: Array<[any, unknown]> = [];
    const deps = {
      loadConfig: async () => stored,
      saveConfig: async (c: any, expected?: unknown) => {
        saves.push([c, expected]);
        stored = c;
      },
      now: () => "2026-12-23T16:50:00+08:00",
    };
    const r = await handleTierConfigAdminRoute(req({
      changes: [
        { field: "medium:iot_device_quota", value: 8 },
        { field: "entry:group_quota", value: 1 },
      ],
      reason: "运营批量调数值",
      expected_version: 0,
    }), admin, deps);
    expect(r.status).toBe(200);
    expect(saves).toHaveLength(1);
    expect(saves[0][0].version).toBe(2);
    expect(saves[0][1]).toBe(0);
  });

  it("store conditions the update on the expected version, not version-1", async () => {
    let sql = "";
    let binds: unknown[] = [];
    const db: any = {
      prepare(s: string) {
        sql = s;
        return {
          bind(...a: unknown[]) {
            binds = a;
            return { run: async () => ({ meta: { changes: 1 } }) };
          },
        };
      },
    };
    // Real version-4 config (four audited changes): a bare
    // version bump with empty audit is invalid and the store
    // rightly refuses to persist it.
    let config: any = defaultTierConfig();
    for (const value of [6, 7, 8, 9]) {
      const r = adminSetTierValue(config, {
        actor_is_admin: true, actor: "owner",
        field: "medium:iot_device_quota", value,
        at: new Date().toISOString(), reason: "生态扩容",
      });
      if (!r.ok) throw new Error(r.reason);
      config = r.config;
    }
    expect(config.version).toBe(4);
    await saveStoredTierConfig(db, config, 2);
    expect(sql).not.toContain("excluded.version - 1");
    expect(binds).toContain(2);
    expect(binds).toContain(4);
  });
});
