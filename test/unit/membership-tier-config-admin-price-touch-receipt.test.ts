import { describe, expect, it } from "vitest";
import {
  handleTierConfigAdminRoute,
  TIER_CONFIG_ADMIN_PATH,
} from "../../src/lib/membership-tier-config-admin-core";
import { defaultTierConfig } from "../../src/lib/membership-tier-config-core";

const admin = { userId: "owner", role: "admin" as const, exp: 9999999999 };
function harness() {
  let stored: any = defaultTierConfig();
  const deps = {
    loadConfig: async () => stored,
    saveConfig: async (c: any) => { stored = c; },
    now: () => "2026-12-23T16:50:00+08:00",
  };
  return { deps };
}
const req = (body: unknown) =>
  new Request(`https://mother.example${TIER_CONFIG_ADMIN_PATH}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });

describe("数值配置后台月价触碰回执", () => {
  it("batch apply setting monthly_cents names price, never 价格未定", async () => {
    const h = harness();
    const b: any = await (await handleTierConfigAdminRoute(req({
      changes: [
        { field: "entry:monthly_cents", value: 1200 },
        { field: "medium:iot_device_quota", value: 8 },
      ],
      reason: "运营设定月价数值",
      expected_version: 0,
    }), admin, h.deps)).json();
    expect(b.applied.price_change_count).toBe(1);
    expect(b.applied.quota_change_count).toBe(1);
    expect(b.applied.touches_price).toBe(true);
    expect(b.applied.summary_zh).toContain("含月价1项");
    expect(b.applied.summary_zh).toContain("仍未开售");
    expect(b.applied.summary_zh).not.toContain("价格未定");
    expect(b.price).toBeNull();
    expect(b.sellable).toBe(0);
  });
  it("single preview+apply setting monthly_cents names price", async () => {
    const h = harness();
    const pv: any = await (await handleTierConfigAdminRoute(req({
      field: "entry:monthly_cents", value: 1200,
      reason: "运营设定月价数值", preview: true,
    }), admin, h.deps)).json();
    expect(pv.preview.touches_price).toBe(true);
    expect(pv.preview.summary_zh).toContain("含月价1项");
    expect(pv.preview.summary_zh).not.toContain("价格未定");
    const b: any = await (await handleTierConfigAdminRoute(req({
      field: "entry:monthly_cents", value: 1200,
      reason: "运营设定月价数值",
    }), admin, h.deps)).json();
    expect(b.applied.touches_price).toBe(true);
    expect(b.applied.summary_zh).toContain("含月价1项");
    expect(b.applied.summary_zh).not.toContain("价格未定");
    expect(b.price).toBeNull();
    expect(b.sellable).toBe(0);
  });
  it("quota-only receipts keep 价格未定 naming", async () => {
    const h = harness();
    const b: any = await (await handleTierConfigAdminRoute(req({
      field: "medium:iot_device_quota", value: 8,
      reason: "运营调设备台数",
    }), admin, h.deps)).json();
    expect(b.applied.touches_price).toBe(false);
    expect(b.applied.summary_zh).toContain("不含月价变动");
  });
});
