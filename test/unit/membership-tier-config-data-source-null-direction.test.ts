import { describe, expect, it } from "vitest";
import { adminSetTierValuesBatch, planTierConfigBatchPreview } from "../../src/lib/membership-tier-config-batch-core";
import {
  handleTierConfigAdminRoute,
  TIER_CONFIG_ADMIN_PATH,
} from "../../src/lib/membership-tier-config-admin-core";
import { defaultTierConfig } from "../../src/lib/membership-tier-config-core";

// data_source_quota null = unlimited (all categories), NOT
// unset: medium/advanced default to null. Capping unlimited
// at a finite count is a restriction (lower), and clearing a
// finite cap back to null loosens to unlimited (raise).
// Labelling either 新设定/清除为未定 tells the admin the
// opposite of what the change does to user entitlement.
const base = {
  actor_is_admin: true,
  actor: "owner",
  at: "2026-12-23T16:45:00+08:00",
  reason: "运营调数值",
  expected_version: 0,
};

describe("tier-config data-source null direction", () => {
  it("capping unlimited medium data sources previews as lower, not set", () => {
    const r = planTierConfigBatchPreview(defaultTierConfig(), {
      ...base,
      changes: [{ field: "medium:data_source_quota", value: 3 }],
    });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.preview.changes[0]).toMatchObject({
      old_value: null, new_value: 3, direction: "lower",
      delta: null, delta_relative: null,
    });
    expect(r.preview.lower_count).toBe(1);
    expect(r.preview.set_count).toBe(0);
    expect(r.preview.summary_zh).toContain("调低1项");
    expect(r.preview.summary_zh).not.toContain("新设定");
    expect(r.preview.price).toBeNull();
    expect(r.preview.sellable).toBe(0);
  });

  it("clearing medium data-source cap to unlimited previews as raise, not clear", () => {
    // Entry is finite-only by tier identity; medium may be
    // capped finite then loosened back to unlimited.
    const capped = adminSetTierValuesBatch(defaultTierConfig(), {
      ...base,
      changes: [{ field: "medium:data_source_quota", value: 3 }],
    });
    expect(capped.ok).toBe(true);
    if (!capped.ok) return;
    const r = planTierConfigBatchPreview(capped.config, {
      ...base, expected_version: 1,
      changes: [{ field: "medium:data_source_quota", value: null }],
    });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.preview.changes[0]).toMatchObject({
      old_value: 3, new_value: null, direction: "raise",
      delta: null, delta_relative: null,
    });
    expect(r.preview.raise_count).toBe(1);
    expect(r.preview.clear_count).toBe(0);
    expect(r.preview.summary_zh).toContain("调高1项");
    expect(r.preview.summary_zh).not.toContain("清除为未定");
  });

  it("price null keeps set/clear semantics (unset, not unlimited)", () => {
    const r = planTierConfigBatchPreview(defaultTierConfig(), {
      ...base,
      changes: [{ field: "entry:monthly_cents", value: 1500 }],
    });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.preview.changes[0].direction).toBe("set");
    expect(r.preview.set_count).toBe(1);
  });

  it("admin preview/applied/audit zh say 不限 and 收紧/放开, never 未定", async () => {
    let stored: any = defaultTierConfig();
    const deps = {
      loadConfig: async () => stored,
      saveConfig: async (c: any) => { stored = c; },
      now: () => "2026-12-23T16:50:00+08:00",
    };
    const admin = { userId: "owner", role: "admin" as const, exp: 9999999999 };
    const req = (body: unknown) => new Request(
      `https://mother.example${TIER_CONFIG_ADMIN_PATH}`,
      { method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify(body) });
    const body = {
      changes: [{ field: "medium:data_source_quota", value: 3 }],
      reason: "运营调数值", expected_version: 0,
    };
    const p: any = await (await handleTierConfigAdminRoute(
      req({ ...body, preview: true }), admin, deps)).json();
    expect(p.preview.summary_zh).toContain("不限");
    expect(p.preview.summary_zh).toContain("收紧");
    expect(p.preview.summary_zh).not.toContain("未定改为");
    expect(p.preview.summary_zh).not.toContain("新设定");
    expect(stored.version).toBe(0);

    const a: any = await (await handleTierConfigAdminRoute(
      req(body), admin, deps)).json();
    expect(a.applied.summary_zh).toContain("不限");
    expect(a.applied.summary_zh).toContain("收紧");
    expect(a.audit_latest.summary_zh).toContain("不限 改为 3");
    expect(a.audit_latest.summary_zh).not.toContain("未定");
    expect(a.price).toBeNull();
    expect(a.sellable).toBe(0);
  });
});
