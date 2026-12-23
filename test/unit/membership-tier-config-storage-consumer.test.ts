import { describe, expect, it } from "vitest";
// @ts-expect-error plain JS client, CommonJS export
import storageClient from "../../public/js/membership-storage.js";
import { buildCockpitBackendsBatch10 } from "../../src/lib/cockpit-ui-backends-batch10";
import {
  adminSetTierValue,
  defaultTierConfig,
  type TierConfig,
} from "../../src/lib/membership-tier-config-core";

// 数值配置消费面接线 (storage faces): tier_config/package_page
// already read the admin-persisted config, but storage_quota /
// storage_stickiness / repo_provision still used hardcoded
// STORAGE_* constants — an admin capacity retune never took
// effect there (改数值还要发版, 掌舵人 2026-12-23 16:29-16:30).
// Absent row = defaults (unchanged numbers); corrupt row fails
// closed with no invented quota. price=null throughout.
const member = { userId: "usr-m", role: "member" as const, exp: 1_900_000_000 };
const MiB = 1024 * 1024;
const GiB = 1024 * MiB;

function storedJson(): string {
  let config: TierConfig = defaultTierConfig();
  for (const [field, value] of [
    ["free:storage_quota_bytes", 8 * MiB],
    ["medium:storage_quota_bytes", 2 * GiB],
    ["advanced:storage_quota_bytes", 20 * GiB],
  ] as const) {
    const r = adminSetTierValue(config, {
      actor_is_admin: true,
      actor: "usr-a",
      field,
      value,
      at: new Date().toISOString(),
      reason: "容量扩容",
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

describe("tier-config storage consumer wiring", () => {
  it("storage_quota follows stored capacity values", async () => {
    const free: any = await backend(storedJson()).storage_quota(0, { session: member });
    expect(free).toMatchObject({ ok: true, tier: "free", quota_bytes: 8 * MiB, price: null });
    const ent = [{ feature: "storage_expanded", action: "grant", expires_at: null }];
    const paid: any = await backend(storedJson(), ent).storage_quota(0, { session: member });
    expect(paid).toMatchObject({
      ok: true, tier: "expanded", quota_bytes: 2 * GiB,
      next_tier_quota_bytes: 20 * GiB, price: null, purchasable: false,
    });
  });

  it("storage_stickiness and repo_provision follow stored values", async () => {
    const ent = [{ feature: "storage_expanded", action: "grant", expires_at: null }];
    const sticky: any = await backend(storedJson(), ent).storage_stickiness(0, 0, { session: member });
    expect(sticky.quota_bytes).toBe(2 * GiB);
    const repo: any = await backend(storedJson()).repo_provision({ session: member });
    expect(repo.quota_bytes).toBe(8 * MiB);
    const repoPaid: any = await backend(storedJson(), ent).repo_provision({ session: member });
    expect(repoPaid.quota_bytes).toBe(2 * GiB);
  });

  it("absent row keeps default quotas", async () => {
    const free: any = await backend(null).storage_quota(0, { session: member });
    expect(free).toMatchObject({ ok: true, quota_bytes: 4 * MiB });
  });

  it("frontend accepts retuned quotas, rejects broken relations", async () => {
    const ent = [{ feature: "storage_expanded", action: "grant", expires_at: null }];
    const paid: any = await backend(storedJson(), ent).storage_quota(0, { session: member });
    expect(storageClient.validateQuota(paid).quota_bytes).toBe(2 * GiB);
    expect(() =>
      storageClient.validateQuota({ ...paid, next_tier_quota_bytes: paid.quota_bytes }),
    ).toThrow("bad_storage_quota_response");
  });

  it("corrupt stored config fails closed, no invented quota", async () => {
    const r: any = await backend("{not json").storage_quota(0, { session: member });
    expect(r).toMatchObject({ ok: false, reason: "tier_config_invalid", price: null });
    expect(r.quota_bytes ?? null).toBeNull();
  });
});
