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

  it("preview exposes the safe applied order matching audit order", () => {
    const changes = [
      { field: "entry:iot_device_quota", value: 10 },
      { field: "medium:iot_device_quota", value: 12 },
    ];
    const pv = planTierConfigBatchPreview(defaultTierConfig(), { ...base, changes });
    expect(pv.ok).toBe(true);
    if (!pv.ok) return;
    // Input order would transiently break monotonicity; the safe
    // order raises medium first. Preview must show that order,
    // not the input order the admin typed.
    expect(pv.preview.applied_order).toEqual([
      "medium:iot_device_quota",
      "entry:iot_device_quota",
    ]);
    expect(pv.preview.order_adjusted).toBe(true);
    expect(pv.preview.changes.map((c) => c.field)).toEqual(pv.preview.applied_order);
    const applied = adminSetTierValuesBatch(defaultTierConfig(), { ...base, changes });
    expect(applied.ok).toBe(true);
    if (!applied.ok) return;
    expect(applied.config.audit.map((a) => a.field)).toEqual(pv.preview.applied_order);
  });

  it("preview order_adjusted=false when input order already safe", () => {
    const pv = planTierConfigBatchPreview(defaultTierConfig(), base);
    expect(pv.ok).toBe(true);
    if (!pv.ok) return;
    expect(pv.preview.order_adjusted).toBe(false);
    expect(pv.preview.applied_order).toEqual(base.changes.map((c) => c.field));
  });
});

describe("数值配置批量预览方向差值 (preview direction+delta)", () => {
  it("preview derives raise/lower/set delta per change and counts", () => {
    const pv = planTierConfigBatchPreview(defaultTierConfig(), {
      ...base,
      changes: [
        { field: "medium:iot_device_quota", value: 3 },
        { field: "advanced:iot_device_quota", value: 120 },
        { field: "entry:monthly_cents", value: 900 },
      ],
    });
    expect(pv.ok).toBe(true);
    if (!pv.ok) return;
    const by = Object.fromEntries(pv.preview.changes.map((c) => [c.field, c]));
    expect(by["medium:iot_device_quota"]).toMatchObject({ delta: -2, direction: "lower" });
    expect(by["advanced:iot_device_quota"]).toMatchObject({ delta: 20, direction: "raise" });
    expect(by["entry:monthly_cents"]).toMatchObject({ old_value: null, delta: null, direction: "set" });
    expect(pv.preview).toMatchObject({ raise_count: 1, lower_count: 1, set_count: 1, clear_count: 0 });
    expect(pv.preview.summary_zh).toContain("调高1项");
    expect(pv.preview.summary_zh).toContain("调低1项");
    expect(pv.preview.summary_zh).toContain("新设定1项");
  });

  it("preview derives clear when a set value returns to unset", () => {
    const set = adminSetTierValuesBatch(defaultTierConfig(), {
      ...base, changes: [{ field: "entry:monthly_cents", value: 900 }],
    });
    expect(set.ok).toBe(true);
    if (!set.ok) return;
    const pv = planTierConfigBatchPreview(set.config, {
      ...base, expected_version: set.config.version,
      changes: [{ field: "entry:monthly_cents", value: null }],
    });
    expect(pv.ok).toBe(true);
    if (!pv.ok) return;
    expect(pv.preview.changes[0]).toMatchObject({ delta: null, direction: "clear" });
    expect(pv.preview.clear_count).toBe(1);
    expect(pv.preview.summary_zh).toContain("清除为未定1项");
  });
});

describe("数值配置批量预览原始序", () => {
  it("preview keeps typed input_position beside safe order, moved_count", () => {
    const pv = planTierConfigBatchPreview(defaultTierConfig(), {
      ...base,
      changes: [
        { field: "entry:iot_device_quota", value: 10 },
        { field: "medium:iot_device_quota", value: 12 },
        { field: "advanced:group_quota", value: 5 },
      ],
    });
    expect(pv.ok).toBe(true);
    if (!pv.ok) return;
    const by = Object.fromEntries(pv.preview.changes.map((c:any)=>[c.field,c]));
    expect(by["medium:iot_device_quota"].input_position).toBe(2);
    expect(by["entry:iot_device_quota"].input_position).toBe(1);
    expect(by["advanced:group_quota"].input_position).toBe(3);
    expect((pv.preview as any).moved_count).toBe(2);
  });
  it("moved_count zero when typed order already safe", () => {
    const pv = planTierConfigBatchPreview(defaultTierConfig(), base);
    expect(pv.ok).toBe(true);
    if (!pv.ok) return;
    expect((pv.preview as any).moved_count).toBe(0);
    expect(pv.preview.changes.map((c:any)=>c.input_position)).toEqual([1,2]);
  });
});

describe("数值配置批量预览相对变化", () => {
  it("preview derives delta_relative; zero/unset old honest null", () => {
    const pv = planTierConfigBatchPreview(defaultTierConfig(), {
      ...base,
      changes: [
        { field: "medium:iot_device_quota", value: 8 },
        { field: "entry:group_quota", value: 1 },
        { field: "advanced:monthly_cents", value: 5000 },
      ],
    });
    expect(pv.ok).toBe(true);
    if (!pv.ok) return;
    const by = Object.fromEntries(pv.preview.changes.map((c:any)=>[c.field,c]));
    expect(by["medium:iot_device_quota"].delta_relative).toBeCloseTo(0.6);
    expect(by["entry:group_quota"].delta_relative).toBeNull();
    expect(by["advanced:monthly_cents"].delta_relative).toBeNull();
  });
  it("lowering derives negative delta_relative", () => {
    const pv = planTierConfigBatchPreview(defaultTierConfig(), {
      ...base,
      changes: [{ field: "advanced:group_quota", value: 5 }],
    });
    expect(pv.ok).toBe(true);
    if (!pv.ok) return;
    expect((pv.preview.changes[0] as any).delta_relative).toBeCloseTo(-0.5);
  });
});

describe("数值配置批量预览涉及档位", () => {
  it("preview names touched/untouched tiers in tier order with counts", () => {
    const pv = planTierConfigBatchPreview(defaultTierConfig(), {
      ...base,
      changes: [
        { field: "advanced:iot_device_quota", value: 120 },
        { field: "medium:iot_device_quota", value: 8 },
        { field: "medium:group_quota", value: 2 },
      ],
    });
    expect(pv.ok).toBe(true);
    if (!pv.ok) return;
    const p: any = pv.preview;
    expect(p.touched_tiers).toEqual(["medium", "advanced"]);
    expect(p.touched_tier_count).toBe(2);
    expect(p.untouched_tiers).toEqual(["free", "entry"]);
    expect(p.tier_change_counts).toEqual({ medium: 2, advanced: 1 });
    expect(p.summary_zh).toContain("涉及2档");
  });
});

describe("数值配置批量预览月价触碰", () => {
  it("preview names price vs quota changes, summary never claims 价格未定 when setting prices", () => {
    const pv = planTierConfigBatchPreview(defaultTierConfig(), {
      ...base,
      changes: [
        { field: "entry:monthly_cents", value: 1200 },
        { field: "medium:iot_device_quota", value: 8 },
        { field: "advanced:monthly_cents", value: 6000 },
      ],
    });
    expect(pv.ok).toBe(true);
    if (!pv.ok) return;
    const p: any = pv.preview;
    expect(p.price_change_count).toBe(2);
    expect(p.quota_change_count).toBe(1);
    expect(p.touches_price).toBe(true);
    expect(p.price_fields).toEqual(["entry:monthly_cents", "advanced:monthly_cents"]);
    expect(p.summary_zh).toContain("含月价2项");
    expect(p.summary_zh).not.toContain("价格未定");
    expect(p.price).toBeNull();
    expect(p.sellable).toBe(0);
  });
  it("quota-only preview says no price change", () => {
    const pv = planTierConfigBatchPreview(defaultTierConfig(), base);
    expect(pv.ok).toBe(true);
    if (!pv.ok) return;
    const p: any = pv.preview;
    expect(p.price_change_count).toBe(0);
    expect(p.quota_change_count).toBe(2);
    expect(p.touches_price).toBe(false);
    expect(p.price_fields).toEqual([]);
    expect(p.summary_zh).toContain("不含月价变动");
  });
});
