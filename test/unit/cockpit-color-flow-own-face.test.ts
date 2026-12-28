import { describe, expect, it } from "vitest";
import {
  colorFlowGradient,
  currentColorFlowClaim,
  planCockpitColorFlow,
  validateColorFlowClaim,
} from "../../src/lib/cockpit-color-flow-core";

describe("cockpit color flow own face", () => {
  it("inherited claim/opts do not impersonate; hidden rejected", () => {
    const inheritedClaim: any = Object.create(currentColorFlowClaim());
    const v = validateColorFlowClaim(inheritedClaim);
    expect(v.ok).toBe(false);
    expect(v.defects).toContain("missing:enabled");
    expect(v).toMatchObject({ sellable: 0, purchasable: false });
    expect(colorFlowGradient(inheritedClaim)).toBe("");

    const inheritedOpts: any = Object.create({
      enabled: false, hueStart: 0, direction: "linear-y",
      reducedMotion: true,
    });
    const plan: any = planCockpitColorFlow(inheritedOpts);
    expect(plan.ok).toBe(true);
    expect(plan.claim.enabled).toBe(true);
    expect(plan.claim.hue_start).toBe(230);
    expect(plan.claim.direction).toBe("cw");
    expect(plan).toMatchObject({ sellable: 0, price: null, purchasable: false });

    const hidden: any = {};
    Object.defineProperty(hidden, "enabled", { value: false, enumerable: false });
    expect(planCockpitColorFlow(hidden)).toMatchObject({
      ok: false, reason: "invalid_color_flow_input", sellable: 0,
    });
    const hiddenClaim: any = { ...currentColorFlowClaim() };
    Object.defineProperty(hiddenClaim, "opacity", { value: 0.5, enumerable: false });
    expect(validateColorFlowClaim(hiddenClaim).ok).toBe(false);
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
      expect(planCockpitColorFlow(bad)).toMatchObject({
        ok: false, price: null, sellable: 0, purchasable: false,
      });
    }
    const accessorClaim: any = { ...currentColorFlowClaim() };
    Object.defineProperty(accessorClaim, "opacity", {
      enumerable: true, get() { calls++; return 0.5; },
    });
    expect(validateColorFlowClaim(accessorClaim).ok).toBe(false);
    expect(colorFlowGradient(accessorClaim)).toBe("");
    expect(calls).toBe(0);
    expect(JSON.stringify(planCockpitColorFlow({ "bad\uFFFD": 1 } as never)))
      .not.toContain("\uFFFD");
    expect(JSON.stringify(validateColorFlowClaim(
      { ...currentColorFlowClaim(), "bad\uD800": 1 }))).not.toContain("\uFFFD");
  });

  it("clean shape + present-undefined unchanged; existing reasons kept", () => {
    const plan: any = planCockpitColorFlow({
      enabled: undefined, hueStart: undefined, reducedMotion: undefined,
    } as never);
    expect(plan.ok).toBe(true);
    expect(plan.claim.hue_start).toBe(230);
    expect(plan.sellable).toBe(0);
    const still: any = planCockpitColorFlow({ reducedMotion: true });
    expect(still.claim.enabled).toBe(false);
    expect(still.gradient).toBe("");
    expect(planCockpitColorFlow({ enabled: "yes" as never }))
      .toMatchObject({ ok: false, reason: "enabled-must-be-boolean", sellable: 0 });
    expect(planCockpitColorFlow({ hueStart: 361 }))
      .toMatchObject({ ok: false, reason: "hue_start-out-of-range", sellable: 0 });
    expect(validateColorFlowClaim(currentColorFlowClaim()))
      .toMatchObject({ ok: true, sellable: 0, purchasable: false });
  });
});
