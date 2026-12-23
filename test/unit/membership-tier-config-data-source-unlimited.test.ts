import { describe, expect, it } from "vitest";
import { defaultTierConfig } from "../../src/lib/membership-tier-config-core";
import {
  adminSetTierValuesBatch,
  planTierConfigBatchPreview,
} from "../../src/lib/membership-tier-config-batch-core";
import {
  handleTierConfigAdminRoute,
  TIER_CONFIG_ADMIN_PATH,
} from "../../src/lib/membership-tier-config-admin-core";

// data_source_quota null means unlimited (全部数据), unlike
// monthly_cents null = unset. Preview/receipts must not call
// unlimited 未定/清除, and direction must not invert: finite ->
// unlimited is a raise, unlimited -> finite is a lower.
const base = {
  actor_is_admin: true, actor: "owner",
  at: "2026-12-23T18:00:00+08:00", reason: "数据源不限语义",
  expected_version: 0,
};

describe("tier config data-source unlimited semantics", () => {
  it("batch preview: unlimited -> finite is lower, not set", () => {
    const pv = planTierConfigBatchPreview(defaultTierConfig(), {
      ...base, changes: [{ field: "medium:data_source_quota", value: 5 }],
    });
    expect(pv.ok).toBe(true);
    if (!pv.ok) return;
    expect(pv.preview.changes[0]).toMatchObject({
      old_value: null, new_value: 5, direction: "lower",
    });
    expect(pv.preview).toMatchObject({ lower_count: 1, set_count: 0, clear_count: 0 });
    expect(pv.preview.summary_zh).toContain("调低1项");
    expect(pv.preview.summary_zh).not.toContain("新设定");
  });

  it("batch preview: finite -> unlimited is raise, not clear", () => {
    const set = adminSetTierValuesBatch(defaultTierConfig(), {
      ...base, changes: [{ field: "medium:data_source_quota", value: 5 }],
    });
    expect(set.ok).toBe(true);
    if (!set.ok) return;
    const pv = planTierConfigBatchPreview(set.config, {
      ...base, expected_version: set.config.version,
      changes: [{ field: "medium:data_source_quota", value: null }],
    });
    expect(pv.ok).toBe(true);
    if (!pv.ok) return;
    expect(pv.preview.changes[0]).toMatchObject({ direction: "raise" });
    expect(pv.preview).toMatchObject({ raise_count: 1, clear_count: 0 });
    expect(pv.preview.summary_zh).not.toContain("清除为未定");
  });

  it("admin single preview zh reads 不限, never 未定", async () => {
    let stored: any = defaultTierConfig();
    const deps = {
      loadConfig: async () => stored,
      saveConfig: async (c: any) => { stored = c; },
      now: () => "2026-12-23T18:00:00+08:00",
    };
    const admin = { userId: "owner", role: "admin" as const, exp: 9999999999 };
    const req = (body: unknown) => new Request(
      `https://mother.example${TIER_CONFIG_ADMIN_PATH}`,
      { method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify(body) });
    const r = await handleTierConfigAdminRoute(req({
      field: "medium:data_source_quota", value: 5, reason: "限源",
      expected_version: 0, preview: true,
    }), admin, deps);
    expect(r.status).toBe(200);
    const b: any = await r.json();
    expect(b.preview.summary_zh).toContain("不限 改为 5");
    expect(b.preview.summary_zh).not.toContain("未定 改为");
    expect(b.price).toBeNull();
    expect(b.sellable).toBe(0);
  });
});
