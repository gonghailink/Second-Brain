import { describe, expect, it } from "vitest";
import {
  adminSetTierValue,
  defaultTierConfig,
} from "../../src/lib/membership-tier-config-core";

const base = {
  actor_is_admin: true,
  actor: "owner",
  field: "medium:iot_device_quota",
  value: 8,
  at: "2026-12-23T16:30:00+08:00",
  reason: "掌舵人令数值可设置",
};

describe("tier config single-value input exact shape", () => {
  it("ghost keys refuse fail-closed, never silently ignored", () => {
    const c = defaultTierConfig();
    for (const extra of [
      { sellable: 1 },
      { price: 2500 },
      { purchasable: true },
      { actor_is_admin2: true },
    ]) {
      const r: any = adminSetTierValue(c, { ...base, ...extra } as any);
      expect(r.ok).toBe(false);
      expect(r.reason).toBe("input_invalid");
    }
    // Missing a required key refuses too (undefined value key
    // present is not a shape pass either).
    const { reason: _drop, ...missing } = base;
    expect(adminSetTierValue(c, missing as any).ok).toBe(false);
    expect(
      adminSetTierValue(c, { ...base, now: undefined } as any).ok,
    ).toBe(false);
  });

  it("exact shape still passes, with and without injected clock", () => {
    const c = defaultTierConfig();
    const r = adminSetTierValue(c, { ...base });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.config.tiers.medium.iot_device_quota).toBe(8);
    const r2 = adminSetTierValue(c, {
      ...base,
      now: "2026-12-23T16:31:00+08:00",
    });
    expect(r2.ok).toBe(true);
    // Values stay admin-settable, never hardcoded; no sale opens.
    if (r2.ok) expect(r2.config.sellable).toBe(0);
  });
});
