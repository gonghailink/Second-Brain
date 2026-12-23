import { describe, expect, it } from "vitest";
import {
  adminSetTierValue,
  defaultTierConfig,
  planPackageFourTierWithConfig,
} from "../../src/lib/membership-tier-config-core";

// The four-tier base plan carries entry data.source_quota=1 as
// a default. The config-derived plan must follow the admin-set
// value (数值不写死) and expose no fake number when invalid.
describe("tier config plan data.source_quota follows config", () => {
  it("admin-set entry source quota replaces the base default", () => {
    const r = adminSetTierValue(defaultTierConfig(), {
      actor_is_admin: true, actor: "owner",
      field: "entry:data_source_quota", value: 3,
      at: "2026-12-23T16:30:00+08:00", reason: "掌舵人令数值可设置",
    });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const plan = planPackageFourTierWithConfig(r.config) as any;
    expect(plan.tiers[1].data_source_quota).toBe(3);
    expect(plan.tiers[1].data.source_quota).toBe(3);
    expect(plan.price).toBeNull();
    expect(plan.sellable).toBe(0);
  });

  it("invalid config leaks no source quota number", () => {
    const bad: any = defaultTierConfig();
    bad.tiers.entry.data_source_quota = 99; // tamper, no audit
    const plan = planPackageFourTierWithConfig(bad) as any;
    expect(plan.config_valid).toBe(false);
    expect(plan.tiers[1].data_source_quota).toBeNull();
    expect(plan.tiers[1].data.source_quota).toBeNull();
  });
});
