import { describe, expect, it } from "vitest";
import {
  currentLightFlowClaim,
  lightFlowCss,
  planCockpitLightFlow,
  validateLightFlowClaim,
} from "../../src/lib/cockpit-light-flow-core";

describe("cockpit light flow own face", () => {
  it("inherited claim/opts do not impersonate; hidden rejected", () => {
    const inheritedClaim: any = Object.create(currentLightFlowClaim());
    const v = validateLightFlowClaim(inheritedClaim);
    expect(v.ok).toBe(false);
    expect(v.defects).toContain("missing:enabled");
    expect(v).toMatchObject({ sellable: 0, purchasable: false });
    expect(lightFlowCss(inheritedClaim)).toBe("");

    const inheritedOpts: any = Object.create({
      enabled: false, streaks: 9, tint: "mono", reducedMotion: true,
    });
    const plan: any = planCockpitLightFlow(inheritedOpts);
    expect(plan.ok).toBe(true);
    expect(plan.claim.enabled).toBe(true);
    expect(plan.claim.streaks).toBe(3);
    expect(plan.claim.tint).toBe("deep-blue");
    expect(plan).toMatchObject({ sellable: 0, price: null, purchasable: false });

    const hidden: any = {};
    Object.defineProperty(hidden, "enabled", { value: false, enumerable: false });
    expect(planCockpitLightFlow(hidden)).toMatchObject({
      ok: false, reason: "invalid_light_flow_input", sellable: 0,
    });
    const hiddenClaim: any = { ...currentLightFlowClaim() };
    Object.defineProperty(hiddenClaim, "opacity", { value: 0.5, enumerable: false });
    expect(validateLightFlowClaim(hiddenClaim).ok).toBe(false);
  });

  it("ghost/symbol/accessor/null/array named refusal, getter never called", () => {
    let calls = 0;
    const accessor: any = {};
    Object.defineProperty(accessor, "enabled", {
      enumerable: true, get() { calls++; return false; },
    });
    for (const bad of [
      { sellable: 1 }, { [Symbol("x")]: 1 }, accessor, null, [],
    ] as never[]) {
      expect(planCockpitLightFlow(bad)).toMatchObject({
        ok: false, price: null, sellable: 0, purchasable: false,
      });
    }
    const accessorClaim: any = { ...currentLightFlowClaim() };
    Object.defineProperty(accessorClaim, "opacity", {
      enumerable: true, get() { calls++; return 0.5; },
    });
    expect(validateLightFlowClaim(accessorClaim).ok).toBe(false);
    expect(lightFlowCss(accessorClaim)).toBe("");
    expect(calls).toBe(0);
    expect(JSON.stringify(planCockpitLightFlow({ "bad\uFFFD": 1 } as never)))
      .not.toContain("\uFFFD");
    expect(JSON.stringify(validateLightFlowClaim(
      { ...currentLightFlowClaim(), "bad\uD800": 1 }))).not.toContain("\uFFFD");
  });

  it("clean shape + present-undefined unchanged; existing reasons kept", () => {
    const plan: any = planCockpitLightFlow({
      enabled: undefined, streaks: undefined, reducedMotion: undefined,
    } as never);
    expect(plan.ok).toBe(true);
    expect(plan.claim.streaks).toBe(3);
    expect(plan.sellable).toBe(0);
    const still: any = planCockpitLightFlow({ reducedMotion: true });
    expect(still.claim.enabled).toBe(false);
    expect(still.css).toBe("");
    expect(planCockpitLightFlow({ enabled: "yes" as never }))
      .toMatchObject({ ok: false, reason: "enabled-must-be-boolean", sellable: 0 });
    expect(planCockpitLightFlow({ streaks: 99 }))
      .toMatchObject({ ok: false, reason: "streaks-out-of-range", sellable: 0 });
    expect(validateLightFlowClaim(currentLightFlowClaim()))
      .toMatchObject({ ok: true, sellable: 0, purchasable: false });
  });
});
