import { describe, expect, it } from "vitest";
import {
  FLEXIBLE_PRICING_ADMIN_PATH,
  handleFlexiblePricingAdminRoute,
  type FlexiblePricingAdminDeps,
} from "../../src/lib/membership-flexible-pricing-admin-core";
import type { FlexiblePricingConfig } from "../../src/lib/flexible-pricing-core";

const admin = { userId: "owner", role: "admin", exp: 9999999999 } as never;
const AT = "2026-12-23T19:30:00+08:00";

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

describe("灵活定价后台预览 (未生效未保存)", () => {
  it("单项预览: 看见将生效面与待定变化, 不落盘不留痕", async () => {
    const h = harness();
    const r = await handleFlexiblePricingAdminRoute(
      req({ field: "tier:medium", value: 2500, reason: "中档定价", preview: true }),
      admin, h.deps);
    expect(r.status).toBe(200);
    const b: any = await r.json();
    expect(b.preview).toBe(true);
    expect(b.saved).toBe(false);
    expect(b.summary_zh).toContain("未生效");
    expect(b.summary_zh).toContain("未保存");
    expect(b.config.tier_monthly_cents.medium).toBe(2500);
    expect(b.priced_tier_count).toBe(1);
    expect(b.pending_zh).not.toContain("中级档价格待定");
    expect(b.price).toBeNull();
    expect(b.purchasable).toBe(false);
    expect(b.sellable).toBe(0);
    expect(h.saves).toBe(0);
    expect(h.row).toBeNull();
  });

  it("批量预览: 整套调价先看最终态, 不落盘; 预览后真提交才落盘", async () => {
    const h = harness();
    const changes = [
      { field: "tier:entry", value: 1200 },
      { field: "tier:medium", value: 2500 },
      { field: "tier:advanced", value: 5500 },
    ];
    const r = await handleFlexiblePricingAdminRoute(
      req({ changes, reason: "整套定价", preview: true }), admin, h.deps);
    expect(r.status).toBe(200);
    const b: any = await r.json();
    expect(b.preview).toBe(true);
    expect(b.saved).toBe(false);
    expect(b.priced_tier_count).toBe(3);
    expect(b.pending_tier_count).toBe(0);
    expect(h.saves).toBe(0);
    expect(h.row).toBeNull();

    const applied = await handleFlexiblePricingAdminRoute(
      req({ changes, reason: "整套定价" }), admin, h.deps);
    expect(applied.status).toBe(200);
    const ab: any = await applied.json();
    expect(ab.preview).toBeUndefined();
    expect(h.saves).toBe(1);
    expect(h.row?.tier_monthly_cents.advanced).toBe(5500);
  });

  it("预览同样 fail-closed: 倒挂拒绝具名不落盘, preview 非布尔整拒", async () => {
    const h = harness();
    const inverted = await handleFlexiblePricingAdminRoute(
      req({
        changes: [
          { field: "tier:entry", value: 9000 },
          { field: "tier:medium", value: 2500 },
        ],
        reason: "倒挂",
        preview: true,
      }), admin, h.deps);
    expect(inverted.status).toBe(400);
    const ib: any = await inverted.json();
    expect(ib.reason).toBe("tier_price_monotonicity_broken");
    expect(h.saves).toBe(0);

    const ghost = await handleFlexiblePricingAdminRoute(
      req({ field: "tier:medium", value: 2500, reason: "x", preview: "yes" }),
      admin, h.deps);
    expect(ghost.status).toBe(400);
    expect(h.saves).toBe(0);
    expect(h.row).toBeNull();
  });
});
