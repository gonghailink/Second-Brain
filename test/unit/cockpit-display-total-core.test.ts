import { describe, expect, it } from "vitest";
import {
  currentDisplayTotalClaim,
  displayTotalSummary,
  planCockpitDisplayTotal,
  validateDisplayTotalClaim,
} from "../../src/lib/cockpit-display-total-core";

const good = () => currentDisplayTotalClaim();

describe("cockpit-display-total-core 严格校验", () => {
  it("当前声明过校验且摘要出总入口串", () => {
    expect(validateDisplayTotalClaim(good()).ok).toBe(true);
    expect(displayTotalSummary(good())).toContain("显示设置");
    expect(displayTotalSummary(good())).toContain("可见 4/4");
  });

  it("边界: 全隐藏未启用/徽章上限过, 越界拒", () => {
    expect(validateDisplayTotalClaim({
      ...good(), enabled: false, visible_items: 0, hidden_items: 4,
    }).ok).toBe(true);
    expect(validateDisplayTotalClaim({
      ...good(), badge_count: 999, show_badge: true,
    }).ok).toBe(true);
    for (const bad of [
      { total_items: -1 }, { total_items: 1000 },
      { visible_items: 1.5 }, { hidden_items: "0" },
      { badge_count: Number.NaN }, { badge_count: Infinity },
      { total_items: true },
    ]) {
      expect(validateDisplayTotalClaim({ ...good(), ...bad }).ok)
        .toBe(false);
    }
  });

  it("总数对不上/启用全藏拒", () => {
    expect(validateDisplayTotalClaim({ ...good(), total_items: 5 }).ok)
      .toBe(false);
    expect(validateDisplayTotalClaim({
      ...good(), visible_items: 0, hidden_items: 4,
    }).ok).toBe(false);
  });

  it("徽章藏/空徽章冒充拒", () => {
    expect(validateDisplayTotalClaim({ ...good(), badge_count: 3 }).ok)
      .toBe(false);
    expect(validateDisplayTotalClaim({ ...good(), show_badge: true }).ok)
      .toBe(false);
  });

  it("标签/位置/四节钉死, 非 boolean 拒", () => {
    for (const bad of [
      { entry_label_zh: "设置" }, { entry_label_zh: "显示设置 " },
      { entry_position: "left-nav" }, { entry_position: "right-charts" },
      { entry_position: "CENTER-PANEL" }, { entry_position: "top" },
      { sections: ["theme", "nebula", "light-flow"] },
      { sections: ["nebula", "theme", "light-flow", "control"] },
      { enabled: 1 }, { show_badge: "false" },
      { self_setting_enabled: null },
    ]) {
      expect(validateDisplayTotalClaim({ ...good(), ...bad }).ok)
        .toBe(false);
    }
  });

  it("facade/accepted/price 冒充拒", () => {
    for (const bad of [
      { facade_ready: true }, { facade_ready: "false" },
      { accepted: true }, { accepted: 0 },
      { price: 0 }, { price: "null" }, { price: undefined },
    ]) {
      expect(validateDisplayTotalClaim({ ...good(), ...bad }).ok)
        .toBe(false);
    }
  });

  it("缺失/多余/同形字/零宽/全角键拒", () => {
    const missing: Record<string, unknown> = { ...good() };
    delete missing.total_items;
    expect(validateDisplayTotalClaim(missing).ok).toBe(false);
    expect(validateDisplayTotalClaim({ ...good(), extra: 1 }).ok)
      .toBe(false);
    // 西里尔 т (U+0442) 伪装 total_items
    expect(validateDisplayTotalClaim({
      ...good(), ["тotal_items"]: 4,
    }).ok).toBe(false);
    // 零宽伪装
    expect(validateDisplayTotalClaim({
      ...good(), ["total​_items"]: 4,
    }).ok).toBe(false);
    // 全角伪装
    expect(validateDisplayTotalClaim({
      ...good(), ["ｔotal_items"]: 4,
    }).ok).toBe(false);
  });

  it("非对象 fail-closed 且 disabled 摘要空串", () => {
    for (const bad of [null, undefined, 42, "x", [], true]) {
      const v = validateDisplayTotalClaim(bad);
      expect(v.ok).toBe(false);
      expect(v.facade_ready).toBe(false);
    }
    expect(displayTotalSummary({ ...good(), enabled: false })).toBe("");
    expect(displayTotalSummary({ ...good(), total_items: 9 })).toBe("");
  });

  it("plan 严格: 默认/条目徽章对版, 非法拒", () => {
    const p = planCockpitDisplayTotal();
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.claim.total_items).toBe(4);
      expect(p.price).toBeNull();
      expect(p.purchasable).toBe(false);
    }
    const p2 = planCockpitDisplayTotal({
      visibleItems: 3, hiddenItems: 1, badgeCount: 2,
    });
    expect(p2.ok).toBe(true);
    if (p2.ok) {
      expect(p2.claim.total_items).toBe(4);
      expect(p2.claim.show_badge).toBe(true);
    }
    expect(planCockpitDisplayTotal({ visibleItems: 0 }).ok).toBe(false);
    expect(planCockpitDisplayTotal({ badgeCount: -1 }).ok).toBe(false);
    expect(planCockpitDisplayTotal({
      visibleItems: "3" as never,
    }).ok).toBe(false);
    expect(planCockpitDisplayTotal({ extra: 1 } as never).ok).toBe(false);
  });
});
