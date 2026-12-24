import { describe, expect, it } from "vitest";
import {
  currentMarketClaim,
  marketCategoryLayout,
  planCockpitMarket,
  validateMarketClaim,
} from "../../src/lib/cockpit-market-core";

describe("cockpit-market-core", () => {
  it("当前声明过校验/分类布局含锁定", () => {
    const claim = currentMarketClaim();
    expect(validateMarketClaim(claim)).toEqual({
      ok: true, facade_ready: false, defects: [],
    });
    expect(marketCategoryLayout(claim)).toEqual([
      "data", "skills", "extensions", "tools",
    ]);
    const hideLocked = { ...claim, show_locked: false };
    expect(marketCategoryLayout(hideLocked)).toEqual(["data", "skills"]);
    expect(marketCategoryLayout({ ...claim, enabled: false })).toEqual([]);
  });

  it("边界值: 列/上架/卖家/分成上下限", () => {
    const claim = currentMarketClaim();
    for (const patch of [
      { columns: 1 }, { columns: 4 },
      { listing_count: 99999, seller_count: 9999 },
      { listing_count: 1, seller_count: 1 },
      { platform_share_pct: 60 }, { platform_share_pct: 70 },
      { sort_mode: "newest" }, { sort_mode: "popular" },
      { active_category: "skills" },
    ]) {
      expect(validateMarketClaim({ ...claim, ...patch }).ok).toBe(true);
    }
  });

  it("越界/非整数/非有限/冒充数拒", () => {
    const claim = currentMarketClaim();
    for (const patch of [
      { columns: 0 }, { columns: 5 }, { columns: 2.5 },
      { listing_count: -1 }, { listing_count: 100000 },
      { seller_count: -1 }, { seller_count: 10000 },
      { platform_share_pct: 59 }, { platform_share_pct: 71 },
      { platform_share_pct: 65.5 },
      { columns: "2" }, { listing_count: Number.NaN },
      { seller_count: Number.POSITIVE_INFINITY },
      { platform_share_pct: true },
    ]) {
      expect(validateMarketClaim({ ...claim, ...patch }).ok).toBe(false);
    }
  });

  it("上架卖家对版: 有上架无卖家/卖家超上架拒", () => {
    const claim = currentMarketClaim();
    expect(validateMarketClaim({
      ...claim, listing_count: 3, seller_count: 0,
    }).defects).toContain("listing-without-seller");
    expect(validateMarketClaim({
      ...claim, listing_count: 2, seller_count: 3,
    }).defects).toContain("seller-exceeds-listing");
  });

  it("非 boolean 与未知分类/排序拒, 锁定分类不冒充在逛", () => {
    const claim = currentMarketClaim();
    for (const patch of [
      { enabled: 1 }, { show_locked: "true" },
      { active_category: "games" }, { active_category: "DATA" },
      { sort_mode: "price-asc" }, { sort_mode: "Featured" },
      { active_category: "extensions" },
      { active_category: "tools" },
    ]) {
      expect(validateMarketClaim({ ...claim, ...patch }).ok).toBe(false);
    }
  });

  it("resale/purchasable/facade/accepted/price 冒充拒", () => {
    const claim = currentMarketClaim();
    for (const patch of [
      { resale_open: true }, { purchasable: true },
      { facade_ready: true }, { accepted: true },
      { price: 0 }, { price: 99 }, { price: "null" },
      { facade_ready: "false" }, { accepted: 0 },
    ]) {
      expect(validateMarketClaim({ ...claim, ...patch }).ok).toBe(false);
    }
  });

  it("缺失/多余/同形字/零宽/全角键拒", () => {
    const claim = currentMarketClaim();
    const { columns: _drop, ...missing } = claim;
    expect(validateMarketClaim(missing).ok).toBe(false);
    expect(validateMarketClaim({ ...claim, extra: 1 }).ok).toBe(false);
    // 西里尔 т (U+0442) 伪装 sort_mode 的 t
    expect(validateMarketClaim({
      ...claim, "sorт_mode": "featured",
    }).ok).toBe(false);
    // 西里尔 ԁ (U+0501) 伪装 enabled 的 d
    expect(validateMarketClaim({ ...claim, "enableԁ": true }).ok)
      .toBe(false);
    expect(validateMarketClaim({ ...claim, "columns​": 2 }).ok)
      .toBe(false);
    expect(validateMarketClaim({ ...claim, "ｃolumns": 2 }).ok)
      .toBe(false);
  });

  it("分类顺序/标签/条数钉死, 条目级键集同严", () => {
    const claim = currentMarketClaim();
    const swapped = [...claim.categories];
    [swapped[0], swapped[1]] = [swapped[1], swapped[0]];
    expect(validateMarketClaim({ ...claim, categories: swapped }).ok)
      .toBe(false);
    const relabeled = claim.categories.map((c, i) =>
      i === 0 ? { ...c, label_zh: "资料" } : c);
    expect(validateMarketClaim({ ...claim, categories: relabeled }).ok)
      .toBe(false);
    expect(validateMarketClaim({
      ...claim, categories: claim.categories.slice(0, 3),
    }).ok).toBe(false);
    const badBadge = claim.categories.map((c, i) =>
      i === 0 ? { ...c, badge_count: 1000 } : c);
    expect(validateMarketClaim({ ...claim, categories: badBadge }).ok)
      .toBe(false);
    const badLocked = claim.categories.map((c, i) =>
      i === 0 ? { ...c, locked: 0 } : c);
    expect(validateMarketClaim({
      ...claim, categories: badLocked as never,
    }).ok).toBe(false);
    const extraKey = claim.categories.map((c, i) =>
      i === 0 ? { ...c, price: 1 } : c);
    expect(validateMarketClaim({
      ...claim, categories: extraKey as never,
    }).ok).toBe(false);
  });

  it("非对象 fail-closed 不抛错", () => {
    for (const bad of [null, undefined, 42, "market", [], true]) {
      const verdict = validateMarketClaim(bad);
      expect(verdict.ok).toBe(false);
      expect(verdict.facade_ready).toBe(false);
    }
    expect(marketCategoryLayout(null)).toEqual([]);
  });

  it("plan 严格与 reducedMotion", () => {
    const plan = planCockpitMarket({ activeCategory: "skills", columns: 3 });
    expect(plan.ok).toBe(true);
    if (plan.ok) {
      expect(plan.price).toBeNull();
      expect(plan.purchasable).toBe(false);
      expect(plan.resale_open).toBe(false);
      expect(plan.summary_zh).toContain("未开卖");
    }
    const quiet = planCockpitMarket({ reducedMotion: true });
    expect(quiet.ok).toBe(true);
    if (quiet.ok) expect(quiet.layout).toEqual([]);
    expect(planCockpitMarket({ activeCategory: "tools" }).ok).toBe(false);
    expect(planCockpitMarket({ columns: 9 }).ok).toBe(false);
    expect(planCockpitMarket({ columns: "2" as never }).ok).toBe(false);
    expect(planCockpitMarket({ reducedMotion: 1 as never }).ok).toBe(false);
    expect(planCockpitMarket({ extra: 1 } as never).ok).toBe(false);
    expect(planCockpitMarket(null as never).ok).toBe(false);
  });
});
