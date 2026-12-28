import { describe, expect, it } from "vitest";
import { defaultTierConfig } from "../../src/lib/membership-tier-config-core";
import {
  adminSetTierValuesBatch,
  planTierConfigBatchPreview,
} from "../../src/lib/membership-tier-config-batch-core";

const base = {
  actor_is_admin: true,
  actor: "owner",
  at: "2026-12-28T10:30:00+08:00",
  reason: "运营调数值",
  expected_version: 0,
  changes: [{ field: "medium:iot_device_quota", value: 8 }],
};

describe("membership tier config batch own face", () => {
  it("inherited admin/changes do not impersonate, clean shape lands", () => {
    const cfg = defaultTierConfig();
    // Inherited actor_is_admin + ghost own key to fill the count.
    const forged: Record<string, unknown> = Object.create({ actor_is_admin: true });
    Object.assign(forged, {
      actor: "mallory", at: base.at, reason: "x", expected_version: 0,
      changes: base.changes, sellable: 1,
    });
    expect(adminSetTierValuesBatch(cfg, forged as never).ok).toBe(false);
    expect(cfg.version).toBe(0);
    // Inherited changes list does not count either.
    const forged2: Record<string, unknown> = Object.create({ changes: base.changes });
    Object.assign(forged2, {
      actor_is_admin: true, actor: "mallory", at: base.at,
      reason: "x", expected_version: 0, price: 1,
    });
    expect(planTierConfigBatchPreview(cfg, forged2 as never).ok).toBe(false);
    const r = adminSetTierValuesBatch(cfg, base);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.config.tiers.medium.iot_device_quota).toBe(8);
    expect(r.config.sellable).toBe(0);
    expect(JSON.stringify(r)).not.toContain("�");
  });

  it("ghost/hidden/symbol/null/array/accessor/hole all refuse, getter never called", () => {
    const cfg = defaultTierConfig();
    let calls = 0;
    const accessor = { ...base };
    Object.defineProperty(accessor, "actor_is_admin", {
      enumerable: true, get() { calls++; return true; },
    });
    const hidden = { ...base };
    Object.defineProperty(hidden, "actor", { enumerable: false, value: "owner" });
    const cases: unknown[] = [
      { ...base, sellable: 1 },
      hidden,
      { ...base, [Symbol("s")]: 1 },
      null, [], "x",
      accessor,
      { ...base, changes: [{ field: "medium:iot_device_quota", value: 8, sellable: 1 }] },
      { ...base, changes: [Object.create({ field: "medium:iot_device_quota" }, {
          value: { enumerable: true, value: 8 }, ghost: { enumerable: true, value: 1 },
        })] },
      { ...base, changes: new Array(2) },
      { ...base, changes: Object.assign([...base.changes], { ghost: 1 }) },
      { ...base, changes: Array.from({ length: 257 }, () => base.changes[0]) },
    ];
    for (const c of cases) {
      expect(adminSetTierValuesBatch(cfg, c as never).ok).toBe(false);
      expect(planTierConfigBatchPreview(cfg, c as never).ok).toBe(false);
    }
    expect(calls).toBe(0);
    expect(cfg.version).toBe(0);
  });

  it("flipping changes getter read zero times; preview and apply judge same snapshot", () => {
    const cfg = defaultTierConfig();
    let calls = 0;
    const flip = { ...base };
    Object.defineProperty(flip, "changes", {
      enumerable: true,
      get() { calls++; return calls === 1 ? base.changes : [{ field: "free:monthly_cents", value: 100 }]; },
    });
    expect(adminSetTierValuesBatch(cfg, flip as never).ok).toBe(false);
    expect(calls).toBe(0);
    const p = planTierConfigBatchPreview(cfg, base);
    expect(p.ok).toBe(true);
    if (!p.ok) return;
    expect(p.preview.sellable).toBe(0);
    expect(p.preview.price).toBeNull();
    expect(p.preview.changes[0].new_value).toBe(8);
  });
});
