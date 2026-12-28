import { describe, expect, it } from "vitest";
import {
  currentThemeClaim, planCockpitTheme, themeCssVars, validateThemeClaim,
} from "../../src/lib/cockpit-theme-core";

describe("cockpit theme own face", () => {
  it("inherited claim/opts fields do not impersonate declared settings", () => {
    const inheritedClaim = Object.create(currentThemeClaim());
    const v = validateThemeClaim(inheritedClaim);
    expect(v.ok).toBe(false);
    expect(v.defects).toContain("missing:mode");
    expect(v.sellable).toBe(0);
    expect(themeCssVars(inheritedClaim)).toBe("");
    const p: any = planCockpitTheme(
      Object.create({ mode: "light", lightness: 88, reducedMotion: true }));
    expect(p.ok).toBe(true);
    expect(p.claim.mode).toBe("dark"); // default, not inherited light
    expect(p.sellable).toBe(0);
    const hidden = { ...currentThemeClaim() };
    Object.defineProperty(hidden, "hue", { value: 222, enumerable: false });
    expect(validateThemeClaim(hidden).ok).toBe(false);
  });
  it("ghost/symbol/accessor/null/array rejected, getter never called, dirty key not echoed", () => {
    let calls = 0;
    const evil: any = { mode: "dark" };
    Object.defineProperty(evil, "hue", {
      enumerable: true, get() { calls++; return 10; },
    });
    expect(planCockpitTheme(evil).ok).toBe(false);
    expect(calls).toBe(0);
    const claimEvil: any = { ...currentThemeClaim() };
    Object.defineProperty(claimEvil, "enabled", {
      enumerable: true, get() { calls++; return true; },
    });
    expect(validateThemeClaim(claimEvil).ok).toBe(false);
    expect(calls).toBe(0);
    expect(planCockpitTheme({ sellable: 1 } as never).ok).toBe(false);
    expect(planCockpitTheme({ [Symbol("x")]: 1 } as never).ok).toBe(false);
    expect(planCockpitTheme(null as never).ok).toBe(false);
    expect(planCockpitTheme([] as never).ok).toBe(false);
    const dirty: any = planCockpitTheme({ ["\uD800"]: 1 } as never);
    expect(dirty.ok).toBe(false);
    expect(JSON.stringify(dirty)).not.toContain("\uFFFD");
    expect(dirty.sellable).toBe(0);
  });
  it("clean shape and present-undefined keep working, prior reasons preserved", () => {
    const p: any = planCockpitTheme({
      mode: "light", lightness: 88, hue: undefined, reducedMotion: undefined,
    });
    expect(p.ok).toBe(true);
    expect(p.claim.hue).toBe(222);
    expect(p.price).toBeNull();
    expect(p.purchasable).toBe(false);
    expect(validateThemeClaim(currentThemeClaim()).ok).toBe(true);
    expect(themeCssVars(currentThemeClaim())).toContain("--cockpit-bg");
    expect((planCockpitTheme({ mode: "Dark" }) as any).reason)
      .toBe("mode-not-allowed");
    expect((planCockpitTheme({ reducedMotion: 1 } as never) as any).reason)
      .toBe("reducedMotion-must-be-boolean");
  });
});
