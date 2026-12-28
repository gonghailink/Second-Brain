import { describe, expect, it } from "vitest";
import {
  currentDisplayTotalClaim,
  displayTotalSummary,
  planCockpitDisplayTotal,
  validateDisplayTotalClaim,
} from "../../src/lib/cockpit-display-total-core";

const good = () => currentDisplayTotalClaim();

describe("cockpit-display-total own-face", () => {
  it("干净声明 verdict/plan 带 sellable=0 facade_ready=false", () => {
    const v = validateDisplayTotalClaim(good());
    expect(v.ok).toBe(true);
    expect(v.sellable).toBe(0);
    expect(v.facade_ready).toBe(false);
    const p = planCockpitDisplayTotal({ visibleItems: 3, hiddenItems: 1 });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.sellable).toBe(0);
      expect(p.facade_ready).toBe(false);
    }
    expect(displayTotalSummary(good())).toContain("可见 4/4");
  });

  it("继承字段读缺席, 不能冒充声明", () => {
    const c = Object.create(good());
    const v = validateDisplayTotalClaim(c);
    expect(v.ok).toBe(false);
    expect(v.defects).toContain("not-plain-object");
    const partial: Record<string, unknown> = { ...good() };
    delete partial.total_items;
    Object.setPrototypeOf(partial, { total_items: 4 });
    expect(validateDisplayTotalClaim(partial).ok).toBe(false);
    expect(displayTotalSummary(c)).toBe("");
  });

  it("accessor 具名拒且 getter 零调用", () => {
    let calls = 0;
    const c: Record<string, unknown> = { ...good() };
    Object.defineProperty(c, "total_items", {
      enumerable: true,
      get() { calls++; return 4; },
    });
    const v = validateDisplayTotalClaim(c);
    expect(v.ok).toBe(false);
    expect(v.defects).toContain("accessor-key:total_items");
    expect(calls).toBe(0);
    expect(displayTotalSummary(c)).toBe("");
    expect(calls).toBe(0);
  });

  it("hidden/symbol/ghost 键整单拒", () => {
    const hidden: Record<string, unknown> = { ...good() };
    Object.defineProperty(hidden, "extra", { value: 1 });
    expect(validateDisplayTotalClaim(hidden).defects)
      .toContain("hidden-key:extra");
    const sym = { ...good(), [Symbol("x")]: 1 };
    expect(validateDisplayTotalClaim(sym).defects).toContain("symbol-key");
    expect(validateDisplayTotalClaim({ ...good(), ghost: 1 }).ok)
      .toBe(false);
  });

  it("sections 隐藏/accessor/稀疏/ghost 元素拒 getter 零调用", () => {
    let calls = 0;
    const acc = ["theme", "nebula", "light-flow", "control"];
    Object.defineProperty(acc, "0", {
      enumerable: true,
      get() { calls++; return "theme"; },
    });
    expect(validateDisplayTotalClaim({ ...good(), sections: acc }).ok)
      .toBe(false);
    expect(calls).toBe(0);
    const hid = ["theme", "nebula", "light-flow", "control"];
    Object.defineProperty(hid, "1", { value: "nebula", enumerable: false });
    expect(validateDisplayTotalClaim({ ...good(), sections: hid }).ok)
      .toBe(false);
    const sparse = ["theme", , "light-flow", "control"];
    expect(validateDisplayTotalClaim({ ...good(), sections: sparse }).ok)
      .toBe(false);
    const ghost = ["theme", "nebula", "light-flow", "control"] as
      string[] & Record<string, unknown>;
    ghost.extra = 1;
    expect(validateDisplayTotalClaim({ ...good(), sections: ghost }).ok)
      .toBe(false);
  });

  it("opts accessor/hidden/symbol 拒 getter 零调用 sellable=0", () => {
    let calls = 0;
    const opts: Record<string, unknown> = {};
    Object.defineProperty(opts, "visibleItems", {
      enumerable: true,
      get() { calls++; return 3; },
    });
    const p = planCockpitDisplayTotal(opts as never);
    expect(p.ok).toBe(false);
    expect(p.sellable).toBe(0);
    expect(p.facade_ready).toBe(false);
    expect(calls).toBe(0);
    const hidden: Record<string, unknown> = { visibleItems: 3 };
    Object.defineProperty(hidden, "badgeCount", { value: 1 });
    expect(planCockpitDisplayTotal(hidden as never).ok).toBe(false);
    expect(planCockpitDisplayTotal(
      { [Symbol("x")]: 1 } as never).ok).toBe(false);
  });
});
