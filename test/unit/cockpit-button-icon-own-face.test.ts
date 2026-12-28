import { describe, expect, it } from "vitest";
import {
  buttonIconCss,
  currentButtonIconClaim,
  planCockpitButtonIcon,
  validateButtonIconClaim,
} from "../../src/lib/cockpit-button-icon-core";

describe("cockpit-button-icon own face", () => {
  it("clean claim passes with sellable=0 everywhere", () => {
    const c = { ...currentButtonIconClaim(), icon_count: 6 };
    const v = validateButtonIconClaim(c);
    expect(v.ok).toBe(true);
    expect(v.sellable).toBe(0);
    expect(buttonIconCss(c)).toContain("width:24px");
    const p = planCockpitButtonIcon({ iconCount: 12 });
    expect(p.ok).toBe(true);
    expect(p.sellable).toBe(0);
    expect(p.purchasable).toBe(false);
  });

  it("inherited fields read absent, cannot impersonate claim", () => {
    const c = currentButtonIconClaim();
    const { style: _drop, ...rest } = c;
    const claim = Object.create({ style: "line" });
    Object.assign(claim, rest);
    const v = validateButtonIconClaim(claim);
    expect(v.ok).toBe(false);
    expect(v.defects).toContain("missing-key:style");
    expect(buttonIconCss(claim)).toBe("");
  });

  it("accessor rejected named and never called", () => {
    let calls = 0;
    const claim: Record<string, unknown> = {
      ...currentButtonIconClaim(), icon_count: 6,
    };
    Object.defineProperty(claim, "size_px", {
      enumerable: true,
      get() { calls++; return 24; },
    });
    const v = validateButtonIconClaim(claim);
    expect(v.ok).toBe(false);
    expect(v.defects).toContain("accessor-key:size_px");
    expect(buttonIconCss(claim)).toBe("");
    expect(calls).toBe(0);
  });

  it("hidden/symbol/ghost keys and groups accessor rejected", () => {
    const c = currentButtonIconClaim();
    const hidden: Record<string, unknown> = { ...c };
    Object.defineProperty(hidden, "extra", { value: 1 });
    expect(validateButtonIconClaim(hidden).defects)
      .toContain("hidden-key:extra");
    const sym: Record<string | symbol, unknown> = { ...c };
    sym[Symbol("x")] = 1;
    expect(validateButtonIconClaim(sym).defects).toContain("symbol-key");
    let calls = 0;
    const groups: unknown[] = ["browse"];
    Object.defineProperty(groups, "0", {
      enumerable: true,
      get() { calls++; return "browse"; },
    });
    const v = validateButtonIconClaim({ ...c, groups });
    expect(v.ok).toBe(false);
    expect(v.defects).toContain("accessor-key:groups.0");
    expect(calls).toBe(0);
    const ghost: unknown[] = ["browse"];
    (ghost as unknown as Record<string, unknown>).extra = 1;
    expect(validateButtonIconClaim({ ...c, groups: ghost }).ok).toBe(false);
  });

  it("opts inherited absent, accessor/hidden/ghost rejected", () => {
    const inherited = Object.create({ iconCount: 12 });
    const p = planCockpitButtonIcon(inherited);
    expect(p.ok).toBe(true);
    expect(p.claim?.icon_count).toBe(0);
    let calls = 0;
    const opts: Record<string, unknown> = {};
    Object.defineProperty(opts, "iconCount", {
      enumerable: true,
      get() { calls++; return 12; },
    });
    const bad = planCockpitButtonIcon(opts);
    expect(bad.ok).toBe(false);
    expect(bad.defects).toContain("accessor-key:iconCount");
    expect(bad.sellable).toBe(0);
    expect(calls).toBe(0);
    const hidden: Record<string, unknown> = { iconCount: 12 };
    Object.defineProperty(hidden, "extra", { value: 1 });
    expect(planCockpitButtonIcon(hidden).ok).toBe(false);
    expect(planCockpitButtonIcon({ iconCount: 12, ghost: 1 }).ok)
      .toBe(false);
  });
});
