import { describe, expect, it } from "vitest";
import { planCockpitResponsiveAcceptance } from "../../src/lib/cockpit-responsive-acceptance-core";

describe("cockpit responsive acceptance own face", () => {
  it("clean input passes with sellable 0", () => {
    const r: any = planCockpitResponsiveAcceptance({ width: 390 });
    expect(r.ok).toBe(true); expect(r.verdict).toBe("pass");
    expect(r.sellable).toBe(0); expect(r.price).toBeNull();
  });
  it("inherited/hidden opts read absent, never impersonate", () => {
    const inherited = Object.create({ width: 1440, hoverOnly: true });
    const r: any = planCockpitResponsiveAcceptance(inherited);
    expect(r.ok).toBe(true); expect(r.width).toBe(390);
    expect(r.breakpoint).toBe("mobile"); expect(r.verdict).toBe("pass");
    const hidden: any = {};
    Object.defineProperty(hidden, "width", { value: 1440, enumerable: false });
    const h: any = planCockpitResponsiveAcceptance(hidden);
    expect(h.width).toBe(390);
  });
  it("accessor/ghost/symbol opts rejected, getter never called", () => {
    let calls = 0;
    const acc: any = {};
    Object.defineProperty(acc, "width", { enumerable: true, get() { calls++; return 390; } });
    const r: any = planCockpitResponsiveAcceptance(acc);
    expect(r.ok).toBe(false); expect(r.reason).toBe("invalid_responsive_acceptance_input");
    expect(r.sellable).toBe(0); expect(calls).toBe(0);
    expect((planCockpitResponsiveAcceptance({ width: 390, ghost: 1 } as never) as any).ok).toBe(false);
    expect((planCockpitResponsiveAcceptance({ [Symbol("x")]: 1 } as never) as any).ok).toBe(false);
    expect((planCockpitResponsiveAcceptance(null as never) as any).ok).toBe(false);
  });
  it("feature items own-face: inherited/accessor/ghost rejected", () => {
    const inherited = Object.create({ key: "a", mobile: true, desktop: true });
    expect((planCockpitResponsiveAcceptance({ features: [inherited] }) as any).ok).toBe(false);
    let calls = 0;
    const acc: any = { key: "a", desktop: true };
    Object.defineProperty(acc, "mobile", { enumerable: true, get() { calls++; return true; } });
    expect((planCockpitResponsiveAcceptance({ features: [acc] }) as any).ok).toBe(false);
    expect(calls).toBe(0);
    expect((planCockpitResponsiveAcceptance({ features: [
      { key: "a", mobile: true, desktop: true, ghost: 1 } as never] }) as any).ok).toBe(false);
  });
  it("dirty/oversize feature keys and feature flood rejected", () => {
    for (const key of ["a\uFFFD", "a\uD800", "a\nb", "x".repeat(129)]) {
      const r: any = planCockpitResponsiveAcceptance({ features: [
        { key, mobile: true, desktop: true }] });
      expect(r.ok).toBe(false); expect(r.sellable).toBe(0);
    }
    const flood = Array.from({ length: 257 }, (_, i) => (
      { key: `f${i}`, mobile: true, desktop: true }));
    expect((planCockpitResponsiveAcceptance({ features: flood }) as any).ok).toBe(false);
    const star: any = planCockpitResponsiveAcceptance({ features: [
      { key: "star\u{1F600}", mobile: true, desktop: true }] });
    expect(star.ok).toBe(true); expect(star.parity[0].key).toContain("\u{1F600}");
  });
});
