import { describe, expect, it } from "vitest";
// @ts-expect-error plain JS clients, CommonJS export
import matrixClient from "../../public/js/membership-matrix-group-chat.js";
// @ts-expect-error plain JS clients, CommonJS export
import vanityClient from "../../public/js/membership-vanity-prestige.js";
import { buildCockpitBackendsBatch10 } from "../../src/lib/cockpit-ui-backends-batch10";
import {
  adminSetTierValue,
  defaultTierConfig,
  type TierConfig,
} from "../../src/lib/membership-tier-config-core";

// 数值配置储存消费 (group/vanity faces): storage faces already
// read the admin-persisted config, but group_quota /
// matrix_group_chat / vanity_prestige still hardcoded group
// counts (0/1/10) and capacities (4MB/1GB/10GB) — an admin
// retune never took effect there (改数值还要发版, 掌舵人
// 2026-12-23 16:29-16:30 所有数值不要写死). Absent row =
// defaults; corrupt row fails closed, no invented numbers.
// price=null throughout.
const member = { userId: "usr-m", role: "member" as const, exp: 1_900_000_000 };
const GiB = 1024 * 1024 * 1024;

function storedJson(): string {
  let config: TierConfig = defaultTierConfig();
  for (const [field, value] of [
    ["medium:group_quota", 3],
    ["advanced:group_quota", 20],
    ["medium:storage_quota_bytes", 2 * GiB],
    ["advanced:storage_quota_bytes", 20 * GiB],
  ] as const) {
    const r = adminSetTierValue(config, {
      actor_is_admin: true,
      actor: "usr-a",
      field,
      value,
      at: new Date().toISOString(),
      reason: "群数容量扩容",
    });
    if (!r.ok) throw new Error(r.reason);
    config = r.config;
  }
  return JSON.stringify(config);
}

function fakeEnv(configJson: string | null, entitlements: Record<string, unknown>[] = []) {
  const DB = {
    prepare(sql: string) {
      const call = { binds: [] as unknown[] };
      return {
        bind(...b: unknown[]) { call.binds = b; return this; },
        async run() { return { success: true, meta: { changes: 0 } }; },
        async first() {
          if (sql.includes("membership_tier_config")) {
            if (configJson === null) return null;
            let version: unknown = null;
            try { version = JSON.parse(configJson).version; } catch { /* corrupt row */ }
            return { config_json: configJson, version, updated_at: Date.now() };
          }
          return null;
        },
        async all() {
          if (sql.includes("admin_events")) {
            return {
              results: entitlements.map((payload, i) => ({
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

const backend = (configJson: string | null, ent: Record<string, unknown>[] = []) =>
  buildCockpitBackendsBatch10(fakeEnv(configJson, ent))["membership-switch"]!;
const iot = [{ feature: "iot_connect", action: "grant", expires_at: null }];

describe("tier-config group/vanity consumer wiring", () => {
  it("group_quota follows stored group values", async () => {
    const r: any = await backend(storedJson(), iot).group_quota({ session: member });
    expect(r).toMatchObject({ ok: true, current_tier: "medium", quota: 3, price: null });
    expect(r.tiers.map((t: any) => t.group_quota)).toEqual([0, 3, 20]);
  });

  it("matrix_group_chat follows stored group values", async () => {
    const r: any = await backend(storedJson(), iot).matrix_group_chat({ session: member });
    expect(r.tiers.map((t: any) => t.max_groups)).toEqual([0, 3, 20]);
    expect(r.group.max_groups).toBe(3);
    expect(matrixClient.validateMatrixGroupChat(r).group.max_groups).toBe(3);
    const broken = { ...r, tiers: r.tiers.map((t: any, i: number) => i === 2 ? { ...t, max_groups: 1 } : t) };
    expect(() => matrixClient.validateMatrixGroupChat(broken)).toThrow("bad_matrix_group_chat_response");
  });

  it("vanity_prestige follows stored capacity and group values", async () => {
    const r: any = await backend(storedJson(), iot).vanity_prestige({ session: member });
    expect(r.tiers.map((t: any) => t.capacity_label)).toEqual(["4 MB", "2 GB", "20 GB"]);
    expect(r.tiers.map((t: any) => t.group_quota)).toEqual([0, 3, 20]);
    expect(vanityClient.validateVanityPrestige(r).current.group_quota).toBe(3);
    const broken = { ...r, tiers: r.tiers.map((t: any, i: number) => i === 1 ? { ...t, capacity_label: "999 GB" } : t) };
    expect(() => vanityClient.validateVanityPrestige(broken)).toThrow("bad_vanity_prestige_response");
  });

  it("absent row keeps default numbers", async () => {
    const g: any = await backend(null, iot).group_quota({ session: member });
    expect(g.quota).toBe(1);
    const v: any = await backend(null).vanity_prestige({ session: member });
    expect(v.tiers.map((t: any) => t.capacity_label)).toEqual(["4 MB", "1 GB", "10 GB"]);
    expect(v.tiers.map((t: any) => t.group_quota)).toEqual([0, 1, 10]);
  });

  it("corrupt stored config fails closed on all three faces", async () => {
    for (const method of ["group_quota", "matrix_group_chat", "vanity_prestige"] as const) {
      const r: any = await backend("{not json", iot)[method]({ session: member });
      expect(r).toMatchObject({ ok: false, reason: "tier_config_invalid", price: null });
    }
  });
});
