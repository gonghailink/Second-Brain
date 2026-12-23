import { describe, expect, it } from "vitest";
import { defaultTierConfig } from "../../src/lib/membership-tier-config-core";
import {
  adminSetTierValuesBatch,
  planTierConfigBatchPreview,
} from "../../src/lib/membership-tier-config-batch-core";

const base = {
  actor_is_admin: true,
  actor: "owner",
  at: "2026-12-23T16:45:00+08:00",
  reason: "运营调数值",
  expected_version: 0,
  changes: [
    { field: "medium:iot_device_quota", value: 8 },
    { field: "entry:storage_quota_bytes", value: 400 * 1024 * 1024 },
  ],
};

describe("membership tier config batch admin", () => {
  it("previews diff without mutating config", () => {
    const cfg = defaultTierConfig();
    const r = planTierConfigBatchPreview(cfg, base);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.preview.change_count).toBe(2);
    expect(r.preview.changes[0]).toMatchObject({
      field: "medium:iot_device_quota", old_value: 5, new_value: 8,
    });
    expect(r.preview.summary_zh).toContain("2项");
    expect(r.preview.price).toBeNull();
    expect(r.preview.purchasable).toBe(false);
    expect(cfg.version).toBe(0);
    expect(cfg.tiers.medium.iot_device_quota).toBe(5);
  });

  it("applies batch atomically with audit per change", () => {
    const r = adminSetTierValuesBatch(defaultTierConfig(), base);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.config.version).toBe(2);
    expect(r.config.audit).toHaveLength(2);
    expect(r.config.tiers.medium.iot_device_quota).toBe(8);
    expect(r.config.sellable).toBe(0);
  });

  it("refuses whole batch when any change invalid (atomic)", () => {
    const cfg = defaultTierConfig();
    const r = adminSetTierValuesBatch(cfg, {
      ...base,
      changes: [
        { field: "medium:iot_device_quota", value: 8 },
        { field: "free:monthly_cents", value: 100 },
      ],
    });
    expect(r.ok).toBe(false);
    expect(cfg.version).toBe(0);
    expect(cfg.tiers.medium.iot_device_quota).toBe(5);
  });

  it("refuses stale expected_version, duplicates, empty, non-admin, ghost keys", () => {
    const cfg = defaultTierConfig();
    expect(adminSetTierValuesBatch(cfg, { ...base, expected_version: 9 }).ok).toBe(false);
    expect(adminSetTierValuesBatch(cfg, {
      ...base,
      changes: [base.changes[0], base.changes[0]],
    }).ok).toBe(false);
    expect(adminSetTierValuesBatch(cfg, { ...base, changes: [] }).ok).toBe(false);
    expect(adminSetTierValuesBatch(cfg, { ...base, actor_is_admin: false }).ok).toBe(false);
    expect(adminSetTierValuesBatch(cfg, { ...base, extra: 1 } as never).ok).toBe(false);
    expect(planTierConfigBatchPreview(cfg, { ...base, actor_is_admin: false }).ok).toBe(false);
  });

  it("applies final-valid batch regardless of input order (raise lower+upper)", () => {
    const r = adminSetTierValuesBatch(defaultTierConfig(), {
      ...base,
      changes: [
        { field: "entry:iot_device_quota", value: 10 },
        { field: "medium:iot_device_quota", value: 12 },
      ],
    });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.config.tiers.entry.iot_device_quota).toBe(10);
    expect(r.config.tiers.medium.iot_device_quota).toBe(12);
    expect(r.config.audit).toHaveLength(2);
  });

  it("applies final-valid batch regardless of input order (lower upper+lower)", () => {
    const up = adminSetTierValuesBatch(defaultTierConfig(), {
      ...base,
      changes: [
        { field: "entry:iot_device_quota", value: 10 },
        { field: "medium:iot_device_quota", value: 12 },
      ],
    });
    expect(up.ok).toBe(true);
    if (!up.ok) return;
    const r = adminSetTierValuesBatch(up.config, {
      ...base, expected_version: up.config.version,
      changes: [
        { field: "medium:iot_device_quota", value: 5 },
        { field: "entry:iot_device_quota", value: 2 },
      ],
    });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.config.tiers.entry.iot_device_quota).toBe(2);
    expect(r.config.tiers.medium.iot_device_quota).toBe(5);
  });
});
