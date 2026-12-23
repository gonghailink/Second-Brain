import { describe, expect, it } from "vitest";
import { planAdminAuditFace } from "../../src/lib/membership-admin-audit-face-core";
import { adminSetTierValue, defaultTierConfig } from "../../src/lib/membership-tier-config-core";
import { adminSetPrice, defaultFlexiblePricing } from "../../src/lib/flexible-pricing-core";

const tierCfg = () => {
  const r: any = adminSetTierValue(defaultTierConfig(), {
    actor_is_admin: true, actor: "owner", field: "medium:iot_device_quota",
    value: 8, at: "2026-12-23T16:45:00+08:00", reason: "数值可设置",
  });
  expect(r.ok).toBe(true);
  return r.config;
};
const priceCfg = () => {
  const r: any = adminSetPrice(defaultFlexiblePricing(), {
    actor_is_admin: true, actor: "owner", field: "tier:entry",
    price_cents: 1000, at: "2026-12-23T20:00:00+08:00", reason: "定价试行",
  });
  expect(r.ok).toBe(true);
  return r.config;
};
const switches = [
  { actor_id: "owner", target_user_id: "u1", event: "membership_entitlement_set",
    payload: JSON.stringify({ feature: "iot", action: "grant" }),
    created_at: Date.parse("2026-12-23T21:00:00+08:00") },
  { actor_id: "owner", target_user_id: "dev1", event: "developer_switch_opened",
    payload: JSON.stringify({ feature: "data_interface" }),
    created_at: Date.parse("2026-12-23T15:00:00+08:00") },
  { actor_id: "owner", target_user_id: "u2", event: "membership_entitlement_set",
    payload: "not-json", created_at: Date.parse("2026-12-23T22:00:00+08:00") },
];
const dbOf = (tier: any, price: any) => ({
  prepare: (sql: string) => ({
    bind: () => ({
      all: async () => ({ results: switches }),
      first: async () => sql.includes("membership_tier_config")
        ? (tier ? { config_json: JSON.stringify(tier), version: tier.version, updated_at: Date.parse(tier.audit.at(-1)?.at ?? '2026-12-23T00:00:00Z') } : null)
        : (price ? { config_json: JSON.stringify(price), version: price.version, updated_at: Date.parse(price.audit.at(-1)?.at ?? '2026-12-23T00:00:00Z') } : null),
      run: async () => ({ meta: { changes: 1 } }),
    }),
    first: async () => sql.includes("membership_tier_config")
      ? (tier ? { config_json: JSON.stringify(tier), version: tier.version, updated_at: Date.parse(tier.audit.at(-1)?.at ?? '2026-12-23T00:00:00Z') } : null)
      : (price ? { config_json: JSON.stringify(price), version: price.version, updated_at: Date.parse(price.audit.at(-1)?.at ?? '2026-12-23T00:00:00Z') } : null),
  }),
});
const admin = { userId: "owner", role: "admin" };

describe("admin audit face", () => {
  it("one timeline: switch + price + numeric, newest first, bad payload skipped", async () => {
    const f: any = await planAdminAuditFace(dbOf(tierCfg(), priceCfg()) as never, admin);
    expect(f.ok).toBe(true);
    expect(f.counts).toEqual({ switch: 2, price: 1, numeric: 1 });
    expect(f.timeline.map((r: any) => r.kind)).toEqual(["switch", "price", "numeric", "switch"]);
    expect(f.timeline[1].summary_zh).toContain("定价试行");
    expect(f.timeline[2].old_value).toBe(5);
    expect(f.timeline[2].new_value).toBe(8);
    expect(f.corrupt_sections).toEqual([]);
    expect(f.price).toBeNull();
  });
  it("member refused by name", async () => {
    const f: any = await planAdminAuditFace(dbOf(null, null) as never, { userId: "u1", role: "member" });
    expect(f).toEqual({ ok: false, reason: "admin_only", price: null });
  });
  it("corrupt price config fails its section closed, others serve", async () => {
    const bad = { ...priceCfg(), version: 99 };
    const f: any = await planAdminAuditFace(dbOf(tierCfg(), bad) as never, admin);
    expect(f.ok).toBe(true);
    expect(f.corrupt_sections).toEqual(["price"]);
    expect(f.counts.price).toBe(0);
    expect(f.counts.numeric).toBe(1);
    expect(f.sources.price).toBe("invalid");
  });
  it("never-set configs: honest empty price/numeric, switches still listed", async () => {
    const f: any = await planAdminAuditFace(dbOf(null, null) as never, admin);
    expect(f.counts).toEqual({ switch: 2, price: 0, numeric: 0 });
    expect(f.sources).toEqual({ switch: "admin_events", price: "default", numeric: "default" });
  });
});
