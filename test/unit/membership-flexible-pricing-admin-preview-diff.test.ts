import { describe, expect, it } from "vitest";
import {
  FLEXIBLE_PRICING_ADMIN_PATH,
  handleFlexiblePricingAdminRoute,
  type FlexiblePricingAdminDeps,
} from "../../src/lib/membership-flexible-pricing-admin-core";
import type { FlexiblePricingConfig } from "../../src/lib/flexible-pricing-core";

const admin = { userId: "owner", role: "admin", exp: 9999999999 } as never;
const AT = "2026-12-23T19:40:00+08:00";

function harness() {
  let row: FlexiblePricingConfig | null = null;
  let saves = 0;
  const deps: FlexiblePricingAdminDeps = {
    loadConfig: async () => row,
    saveConfig: async (config) => { saves += 1; row = config; },
    now: () => AT,
  };
  return { deps, get row() { return row; }, get saves() { return saves; } };
}
const req = (body: unknown) =>
  new Request(`https://mother.example${FLEXIBLE_PRICING_ADMIN_PATH}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
const post = async (h: ReturnType<typeof harness>, body: unknown) => {
  const r = await handleFlexiblePricingAdminRoute(req(body), admin, h.deps);
  return { status: r.status, b: (await r.json()) as any };
};

describe("灵活定价后台预览逐项差异 (旧→新/方向)", () => {
  it("批量预览具名每项旧新值与方向计数, 不落盘", async () => {
    const h = harness();
    // 先真提交一套价, 再预览整套调整: 涨/降/新设定/清除四方向齐
    const seed = await post(h, {
      changes: [
        { field: "tier:entry", value: 1200 },
        { field: "tier:medium", value: 2500 },
        { field: "tier:advanced", value: 5500 },
        { field: "pack:trade", value: 800 },
      ],
      reason: "首套定价",
    });
    expect(seed.status).toBe(200);
    const savesBefore = h.saves;

    const { status, b } = await post(h, {
      changes: [
        { field: "tier:entry", value: 1000 },
        { field: "tier:medium", value: 2800 },
        { field: "term:quarterly_months_paid", value: 2.85 },
        { field: "pack:trade", value: null },
      ],
      reason: "整套调整预览",
      preview: true,
    });
    expect(status).toBe(200);
    expect(b.preview).toBe(true);
    expect(b.saved).toBe(false);
    expect(b.preview_change_count).toBe(4);
    expect(b.preview_raise_count).toBe(1);
    expect(b.preview_lower_count).toBe(1);
    expect(b.preview_set_count).toBe(1);
    expect(b.preview_clear_count).toBe(1);
    expect(b.preview_changes.map((c: any) => [c.field, c.old_value, c.new_value, c.direction]))
      .toEqual([
        ["tier:entry", 1200, 1000, "lower"],
        ["tier:medium", 2500, 2800, "raise"],
        ["term:quarterly_months_paid", null, 2.85, "set"],
        ["pack:trade", 800, null, "clear"],
      ]);
    expect(b.preview_changes[0].summary_zh).toContain("入门档月价");
    expect(b.preview_changes[0].summary_zh).toContain("1200美分");
    expect(b.preview_changes[0].summary_zh).toContain("1000美分");
    expect(b.preview_changes[3].summary_zh).toContain("待定");
    expect(b.summary_zh).toContain("未生效");
    expect(b.summary_zh).toContain("入门档月价");
    expect(b.price).toBeNull();
    expect(b.sellable).toBe(0);
    expect(h.saves).toBe(savesBefore);
    expect(h.row?.tier_monthly_cents.entry).toBe(1200);
  });

  it("单项预览同样带差异; 真提交不带 preview 差异字段冒充预览", async () => {
    const h = harness();
    const { status, b } = await post(h, {
      field: "region:low", value: 0.3, reason: "低收入系数", preview: true,
    });
    expect(status).toBe(200);
    expect(b.preview_change_count).toBe(1);
    expect(b.preview_changes[0].direction).toBe(
      b.preview_changes[0].new_value > b.preview_changes[0].old_value ? "raise" : "lower");
    expect(b.preview_changes[0].summary_zh).toContain("系数");
    expect(h.saves).toBe(0);

    const applied = await post(h, {
      field: "tier:entry", value: 1200, reason: "入门定价",
    });
    expect(applied.status).toBe(200);
    expect(applied.b.preview).toBeUndefined();
    expect(applied.b.preview_changes).toBeUndefined();
    expect(h.saves).toBe(1);
  });
});
