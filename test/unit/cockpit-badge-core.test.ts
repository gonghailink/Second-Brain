import { describe, expect, it } from "vitest";
import {
  BADGE_POSITIONS,
  BADGE_SHAPES,
  BADGE_TONES,
  badgeText,
  badgeVisible,
  currentBadgeClaim,
  planCockpitBadge,
  validateBadgeClaim,
} from "../../src/lib/cockpit-badge-core";

const good = () => ({ ...currentBadgeClaim() });

describe("cockpit-badge-core 严格校验", () => {
  it("当前声明过校验, 零计数藏零不可见", () => {
    expect(validateBadgeClaim(good()).ok).toBe(true);
    expect(badgeText(good())).toBe("");
    expect(badgeVisible(good())).toBe(false);
  });

  it("计数显示与 cap 封顶", () => {
    expect(badgeText({ ...good(), count: 3 })).toBe("3");
    expect(badgeText({ ...good(), count: 99 })).toBe("99");
    expect(badgeText({ ...good(), count: 100 })).toBe("99+");
    expect(badgeText({ ...good(), count: 10, display_cap: 9 })).toBe("9+");
    expect(badgeText({ ...good(), count: 0, show_zero: true })).toBe("0");
    expect(badgeVisible({ ...good(), count: 1 })).toBe(true);
  });

  it("六 tone / 五 position / 三 shape 逐一合法, 大小写敏感", () => {
    for (const tone of BADGE_TONES) {
      expect(validateBadgeClaim({ ...good(), tone }).ok).toBe(true);
    }
    for (const position of BADGE_POSITIONS) {
      expect(validateBadgeClaim({ ...good(), position }).ok).toBe(true);
    }
    for (const shape of BADGE_SHAPES) {
      const size_px = shape === "dot" ? 12 : 18;
      expect(validateBadgeClaim({ ...good(), shape, size_px }).ok).toBe(true);
    }
    expect(validateBadgeClaim({ ...good(), tone: "Neutral" }).ok).toBe(false);
    expect(validateBadgeClaim({ ...good(), position: "center" }).ok).toBe(false);
    expect(validateBadgeClaim({ ...good(), shape: "round" }).ok).toBe(false);
  });

  it("边界与越界/非整数/非有限", () => {
    expect(validateBadgeClaim({ ...good(), count: 9999 }).ok).toBe(true);
    expect(validateBadgeClaim({ ...good(), count: 10000 }).ok).toBe(false);
    expect(validateBadgeClaim({ ...good(), count: -1 }).ok).toBe(false);
    expect(validateBadgeClaim({ ...good(), count: 1.5 }).ok).toBe(false);
    expect(validateBadgeClaim({ ...good(), display_cap: 50 }).ok).toBe(false);
    expect(validateBadgeClaim({ ...good(), size_px: 12 }).ok).toBe(true);
    expect(validateBadgeClaim({ ...good(), size_px: 32 }).ok).toBe(true);
    expect(validateBadgeClaim({ ...good(), size_px: 11 }).ok).toBe(false);
    expect(validateBadgeClaim({ ...good(), size_px: Number.NaN }).ok).toBe(false);
    expect(validateBadgeClaim({ ...good(), size_px: Infinity }).ok).toBe(false);
  });

  it("字符串数/boolean 冒充数与非 boolean 拒", () => {
    expect(validateBadgeClaim({ ...good(), count: "3" }).ok).toBe(false);
    expect(validateBadgeClaim({ ...good(), count: true }).ok).toBe(false);
    expect(validateBadgeClaim({ ...good(), size_px: "18" }).ok).toBe(false);
    expect(validateBadgeClaim({ ...good(), enabled: 1 }).ok).toBe(false);
    expect(validateBadgeClaim({ ...good(), show_zero: "true" }).ok).toBe(false);
    expect(validateBadgeClaim({ ...good(), pulse: 0 }).ok).toBe(false);
  });

  it("dot 形与 pulse 联动钉死", () => {
    const dot = { ...good(), shape: "dot", size_px: 12, count: 5 };
    expect(validateBadgeClaim(dot).ok).toBe(true);
    expect(badgeText(dot)).toBe("");
    expect(badgeVisible(dot)).toBe(true);
    expect(badgeVisible({ ...dot, count: 0 })).toBe(false);
    expect(validateBadgeClaim({ ...dot, size_px: 20 }).ok).toBe(false);
    expect(validateBadgeClaim({ ...dot, show_zero: true }).ok).toBe(false);
    expect(validateBadgeClaim({ ...good(), pulse: true }).ok).toBe(false);
    expect(validateBadgeClaim({ ...good(), pulse: true, tone: "locked" }).ok).toBe(false);
    expect(validateBadgeClaim({ ...good(), pulse: true, tone: "danger" }).ok).toBe(true);
    expect(validateBadgeClaim({ ...good(), pulse: true, tone: "warning" }).ok).toBe(true);
  });

  it("facade/accepted/price 冒充拒", () => {
    expect(validateBadgeClaim({ ...good(), facade_ready: true }).ok).toBe(false);
    expect(validateBadgeClaim({ ...good(), accepted: true }).ok).toBe(false);
    expect(validateBadgeClaim({ ...good(), price: 0 }).ok).toBe(false);
    expect(validateBadgeClaim({ ...good(), price: "null" }).ok).toBe(false);
  });

  it("缺失/多余/同形字/零宽/全角键拒", () => {
    const missing: Record<string, unknown> = { ...good() };
    delete missing.count;
    expect(validateBadgeClaim(missing).ok).toBe(false);
    expect(validateBadgeClaim({ ...good(), extra: 1 }).ok).toBe(false);
    expect(validateBadgeClaim({ ...good(), "сount": 1 }).ok).toBe(false);
    expect(validateBadgeClaim({ ...good(), "count​": 1 }).ok).toBe(false);
    expect(validateBadgeClaim({ ...good(), "ｃount": 1 }).ok).toBe(false);
    expect(validateBadgeClaim({ ...good(), "тone": "info" }).ok).toBe(false);
  });

  it("非对象 fail-closed 与 disabled 空文字", () => {
    for (const bad of [null, undefined, 1, "x", [], true]) {
      expect(validateBadgeClaim(bad).ok).toBe(false);
      expect(badgeText(bad)).toBe("");
      expect(badgeVisible(bad)).toBe(false);
    }
    expect(badgeText({ ...good(), enabled: false, count: 9 })).toBe("");
    expect(badgeVisible({ ...good(), enabled: false, count: 9 })).toBe(false);
  });

  it("plan 严格", () => {
    const p = planCockpitBadge({ count: 120, tone: "info" });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.text).toBe("99+");
      expect(p.visible).toBe(true);
      expect(p.price).toBeNull();
      expect(p.purchasable).toBe(false);
    }
    expect(planCockpitBadge().ok).toBe(true);
    expect(planCockpitBadge({ count: -1 }).ok).toBe(false);
    expect(planCockpitBadge({ tone: "INFO" }).ok).toBe(false);
    expect(planCockpitBadge({ bogus: 1 } as never).ok).toBe(false);
  });
});
