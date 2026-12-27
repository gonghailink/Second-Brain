import { describe, expect, it } from "vitest";
import {
  FLEXIBLE_PRICING_ADMIN_PATH,
  handleFlexiblePricingAdminRoute,
  type FlexiblePricingAdminDeps,
} from "../../src/lib/membership-flexible-pricing-admin-core";
import { defaultFlexiblePricing, type FlexiblePricingConfig } from "../../src/lib/flexible-pricing-core";

const admin = { userId: "owner", role: "admin", exp: 9999999999 } as never;
const member = { userId: "u1", role: "member", exp: 9999999999 } as never;
const AT = "2026-12-23T19:10:00+08:00";

function harness(stored: FlexiblePricingConfig | null = null) {
  let row = stored;
  const deps: FlexiblePricingAdminDeps = {
    loadConfig: async () => row,
    saveConfig: async (config, expectedVersion) => {
      if ((row?.version ?? 0) !== expectedVersion) throw new Error("flexible_pricing_version_race");
      row = config;
    },
    now: () => AT,
  };
  return { deps, get row() { return row; } };
}
const req = (body?: unknown, method = body === undefined ? "GET" : "POST") =>
  new Request(`https://mother.example${FLEXIBLE_PRICING_ADMIN_PATH}`, {
    method,
    headers: { "content-type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });

describe("灵活定价后台 (price=null未开售)", () => {
  it("GET 默认面: price=null purchasable=false sellable=0 版本0", async () => {
    const h = harness();
    const r = await handleFlexiblePricingAdminRoute(req(), admin, h.deps);
    expect(r.status).toBe(200);
    const b: any = await r.json();
    expect(b.ok).toBe(true);
    expect(b.source).toBe("default");
    expect(b.config.version).toBe(0);
    expect(b.config.tier_monthly_cents.medium).toBeNull();
    expect(b.price).toBeNull();
    expect(b.purchasable).toBe(false);
    expect(b.sellable).toBe(0);
    expect(b.summary_zh).toContain("价格待定");
  });

  it("POST 改价落盘带审计, 回读已生效, 仍未开售", async () => {
    const h = harness();
    const r = await handleFlexiblePricingAdminRoute(
      req({ field: "tier:medium", value: 2500, reason: "中档定价", expected_version: 0 }), admin, h.deps);
    expect(r.status).toBe(200);
    const b: any = await r.json();
    expect(b.config.version).toBe(1);
    expect(b.config.tier_monthly_cents.medium).toBe(2500);
    expect(b.config.audit[0].actor).toBe("owner");
    expect(b.purchasable).toBe(false);
    expect(b.sellable).toBe(0);
    expect(h.row?.version).toBe(1);
  });

  it("成员403/未登录401/方法405, 不落盘", async () => {
    const h = harness();
    expect((await handleFlexiblePricingAdminRoute(req(), member, h.deps)).status).toBe(403);
    expect((await handleFlexiblePricingAdminRoute(req(), null, h.deps)).status).toBe(401);
    expect((await handleFlexiblePricingAdminRoute(req(undefined, "DELETE"), admin, h.deps)).status).toBe(405);
    expect(h.row).toBeNull();
  });

  it("版本冲突409/损坏行503具名不覆盖/幽灵键400", async () => {
    const h = harness();
    const conflict = await handleFlexiblePricingAdminRoute(
      req({ field: "tier:medium", value: 2500, reason: "x", expected_version: 9 }), admin, h.deps);
    expect(conflict.status).toBe(409);
    expect(h.row).toBeNull();

    const corrupt: FlexiblePricingAdminDeps = {
      loadConfig: async () => { throw new Error("flexible_pricing_stored_invalid"); },
      saveConfig: async () => { throw new Error("must not save"); },
      now: () => AT,
    };
    const r = await handleFlexiblePricingAdminRoute(
      req({ field: "tier:medium", value: 2500, reason: "x" }), admin, corrupt);
    expect(r.status).toBe(503);
    const b: any = await r.json();
    expect(b.reason).toBe("config_invalid");
    expect(b.reason_zh).toContain("损坏");

    const ghost = await handleFlexiblePricingAdminRoute(
      req({ field: "tier:medium", value: 2500, reason: "x", sellable: 1 }), admin, h.deps);
    expect(ghost.status).toBe(400);
    expect(h.row).toBeNull();
  });

  it("坏 UTF-8 理由整单400不落盘, 合法替换字符照常", async () => {
    const h = harness();
    const enc = new TextEncoder();
    const prefix = '{"field":"tier:medium","value":2500,"reason":"';
    const suffix = '","expected_version":0}';
    for (const bad of [0xff, 0xfe, 0xc3]) {
      const bytes = new Uint8Array([...enc.encode(prefix), bad, ...enc.encode(suffix)]);
      const r = await handleFlexiblePricingAdminRoute(new Request(
        `https://mother.example${FLEXIBLE_PRICING_ADMIN_PATH}`,
        { method: "POST", headers: { "content-type": "application/json" }, body: bytes as BodyInit },
      ), admin, h.deps);
      expect(r.status).toBe(400);
      const b: any = await r.json();
      expect(b.reason).toBe("body_invalid");
      expect(b.sellable).toBe(0);
      expect(h.row).toBeNull();
    }
    const ok = await handleFlexiblePricingAdminRoute(
      req({ field: "tier:medium", value: 2500, reason: "�", expected_version: 0 }), admin, h.deps);
    expect(ok.status).toBe(200);
    expect(h.row?.version).toBe(1);
  });

  it("核心拒绝带中文: 免费档改价/数值未变", async () => {
    const h = harness();
    const free = await handleFlexiblePricingAdminRoute(
      req({ field: "tier:free", value: 100, reason: "x" }), admin, h.deps);
    expect(free.status).toBe(400);
    const fb: any = await free.json();
    expect(fb.reason).toBe("free_tier_fixed_zero");
    expect(fb.reason_zh).toContain("免费档");
    expect(defaultFlexiblePricing().sellable).toBe(0);
  });
});
