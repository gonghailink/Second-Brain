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

describe("数值配置后台批量生效中文顺序回执", () => {
  it("apply echoes zh order + moved count matching preview", async () => {
    const h = harness();
    const unordered = {
      changes: [
        { field: "entry:iot_device_quota", value: 10 },
        { field: "medium:iot_device_quota", value: 12 },
      ],
      reason: "运营批量调数值",
      expected_version: 0,
    };
    const pv: any = await (await handleTierConfigAdminRoute(
      req({ ...unordered, preview: true }), admin, h.deps)).json();
    const b: any = await (await handleTierConfigAdminRoute(
      req(unordered), admin, h.deps)).json();
    expect(b.applied_order_zh).toBe(pv.preview.applied_order_zh);
    expect(b.applied.applied_order_zh).toBe(pv.preview.applied_order_zh);
    expect(b.moved_count).toBe(2);
    expect(b.applied.moved_count).toBe(2);
    expect(b.applied.summary_zh).toContain("顺序已自动调整为安全顺序");
    expect(b.applied.summary_zh).toContain("2项位置变化");
    expect(b.price).toBeNull();
    expect(b.sellable).toBe(0);
  });
  it("already-safe order: moved_count 0, no adjustment note", async () => {
    const h = harness();
    const b: any = await (await handleTierConfigAdminRoute(req({
      changes: [
        { field: "medium:iot_device_quota", value: 8 },
        { field: "entry:group_quota", value: 1 },
      ],
      reason: "运营批量调数值",
      expected_version: 0,
    }), admin, h.deps)).json();
    expect(b.order_adjusted).toBe(false);
    expect(b.moved_count).toBe(0);
    expect(b.applied_order_zh).toContain("第1项中级档");
    expect(b.applied.summary_zh).not.toContain("顺序已自动调整");
  });
});
