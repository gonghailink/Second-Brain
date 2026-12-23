import { describe, expect, it } from "vitest";
// @ts-expect-error plain JS client, CommonJS export
import vanityClient from "../../public/js/membership-vanity-prestige.js";
import { buildCockpitBackendsBatch10 } from "../../src/lib/cockpit-ui-backends-batch10";
import {
  adminSetTierValue,
  defaultTierConfig,
  type TierConfig,
} from "../../src/lib/membership-tier-config-core";
import { planVanityPrestige } from "../../src/lib/vanity-prestige-core";

// 数值配置 vanity 消费面来源: member 路径曾引用未定义 source
// 必抛 ReferenceError (group-consumer 2 红根源), 且核心不露
// config_source/config_version — 管理员改过的数值与默认数值
// 在体面面无从分辨。照 group_quota 同路: 路由传 resolve 来源,
// 核心具名来源+版本, 前端钉形状 fail-closed。price=null。
const member = { userId: "usr-m", role: "member" as const, exp: 1_900_000_000 };
const admin = { userId: "usr-a", role: "admin" as const, exp: 1_900_000_000 };
const iot = [{ feature: "iot_connect", action: "grant", expires_at: null }];

function storedJson(): string {
  const r = adminSetTierValue(defaultTierConfig(), {
    actor_is_admin: true,
    actor: "usr-a",
    field: "medium:group_quota",
    value: 3,
    at: new Date().toISOString(),
    reason: "群数扩容",
  });
  if (!r.ok) throw new Error(r.reason);
  return JSON.stringify(r.config as TierConfig);
}

function fakeEnv(configJson: string | null) {
  const DB = {
    prepare(sql: string) {
      const call = { binds: [] as unknown[] };
      return {
        bind(...b: unknown[]) { call.binds = b; return this; },
        async run() { return { success: true, meta: { changes: 0 } }; },
        async first() {
          if (sql.includes("membership_tier_config")) {
            if (configJson === null) return null;
            return {
              config_json: configJson,
              version: JSON.parse(configJson).version,
              updated_at: Date.now(),
            };
          }
          return null;
        },
        async all() {
          if (sql.includes("admin_events")) {
            return {
              results: iot.map((payload, i) => ({
                id: `ev-${i}`, actor_id: "usr-a", target_user_id: call.binds[0],
                workspace_id: "ws", event: "membership_entitlement_set",
                payload: JSON.stringify(payload), created_at: Date.now() - i,
              })),
            };
          }
          return { results: [] };
        },
      };
    },
  };
  return { DB } as never;
}

const backend = (configJson: string | null) =>
  buildCockpitBackendsBatch10(fakeEnv(configJson))["membership-switch"]!;

describe("tier-config vanity config source", () => {
  it("member stored config names source and version, no throw", async () => {
    const r: any = await backend(storedJson()).vanity_prestige({ session: member });
    expect(r).toMatchObject({
      ok: true, config_source: "stored", config_version: 1, price: null,
    });
    expect(r.current.group_quota).toBe(3);
    expect(vanityClient.validateVanityPrestige(r).config_source).toBe("stored");
  });

  it("absent row and admin branch name default source version 0", async () => {
    const m: any = await backend(null).vanity_prestige({ session: member });
    expect(m).toMatchObject({ config_source: "default", config_version: 0 });
    const a: any = await backend(storedJson()).vanity_prestige({ session: admin });
    expect(a).toMatchObject({ config_source: "stored", config_version: 1 });
    const d: any = planVanityPrestige();
    expect(d).toMatchObject({ config_source: "default", config_version: 0 });
  });

  it("frontend rejects forged source/version fail-closed", async () => {
    const r: any = await backend(storedJson()).vanity_prestige({ session: member });
    for (const bad of [
      { ...r, config_source: "hardcoded" },
      { ...r, config_source: null },
      { ...r, config_version: -1 },
      { ...r, config_version: 1.5 },
      { ...r, config_source: "default" },
    ]) {
      expect(() => vanityClient.validateVanityPrestige(bad))
        .toThrow("bad_vanity_prestige_response");
    }
    expect(() => planVanityPrestige({ config_source: "x" as never })).toThrow();
  });
});
