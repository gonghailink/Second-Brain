import { describe, expect, it } from "vitest";
import {
  bodyOpeningCss, currentBodyOpeningClaim, planCockpitBodyOpening,
  planCockpitBodyOpeningStrict, validateBodyOpeningClaim,
} from "../../src/lib/cockpit-body-opening-core";

describe("cockpit body opening own face", () => {
  it("inherited/hidden fields do not impersonate declared settings", () => {
    const inherited = Object.create(
      { tier: "high", admin: true, firstLogin: true, reducedMotion: true });
    const r = planCockpitBodyOpening(inherited);
    if (!r.ok) throw new Error("expected ok");
    expect(r.greeting_en).toBe("Welcome back");
    expect(r.motion_enabled).toBe(true);
    const hidden: Record<string, unknown> = {};
    Object.defineProperty(hidden, "reducedMotion",
      { value: true, enumerable: false });
    expect(planCockpitBodyOpening(hidden as never).ok).toBe(false);
    const strictInherited = Object.create({ reducedMotion: true, aperturePct: 10 });
    const s = planCockpitBodyOpeningStrict(strictInherited);
    if (!s.ok) throw new Error("expected ok");
    expect(s.claim.enabled).toBe(true);
    expect(s.claim.aperture_pct).toBe(72);
  });
  it("ghost/symbol/accessor/null/array rejected, getter never called", () => {
    let calls = 0;
    const acc: Record<string, unknown> = {};
    Object.defineProperty(acc, "admin",
      { enumerable: true, get: () => { calls++; return true; } });
    for (const bad of [{ sellable: 1 }, { [Symbol("x")]: 1 }, acc,
      null, []] as never[]) {
      expect(planCockpitBodyOpening(bad).ok).toBe(false);
      expect(planCockpitBodyOpeningStrict(bad).ok).toBe(false);
    }
    expect(calls).toBe(0);
    expect(JSON.stringify(planCockpitBodyOpening({ seed: "\uD800" })))
      .not.toContain("\uFFFD");
    expect(planCockpitBodyOpening({ seed: "\uD800" }).ok).toBe(false);
    expect(planCockpitBodyOpening({ seed: "x".repeat(129) }).ok).toBe(false);
  });
  it("inherited claim/accessor facade_ready/hidden price rejected; clean shape ok", () => {
    const claim = currentBodyOpeningClaim();
    expect(validateBodyOpeningClaim(claim).ok).toBe(true);
    expect(bodyOpeningCss(claim)).toContain("clip-path:circle(72%");
    const inheritedClaim = Object.create(claim);
    expect(validateBodyOpeningClaim(inheritedClaim).ok).toBe(false);
    expect(bodyOpeningCss(inheritedClaim)).toBe("");
    let calls = 0;
    const accClaim: Record<string, unknown> = { ...claim };
    delete accClaim.facade_ready;
    Object.defineProperty(accClaim, "facade_ready",
      { enumerable: true, get: () => { calls++; return false; } });
    expect(validateBodyOpeningClaim(accClaim).ok).toBe(false);
    expect(calls).toBe(0);
    const hiddenPrice: Record<string, unknown> = { ...claim };
    delete hiddenPrice.price;
    Object.defineProperty(hiddenPrice, "price",
      { value: null, enumerable: false });
    expect(validateBodyOpeningClaim(hiddenPrice).ok).toBe(false);
    // present-undefined caller contract + astral seed preserved
    const r = planCockpitBodyOpening(
      { tier: "free", admin: undefined, seed: "seed-\u{1F600}" } as never);
    expect(r.ok).toBe(true);
    expect(JSON.stringify(r)).not.toContain("\uFFFD");
  });
});
