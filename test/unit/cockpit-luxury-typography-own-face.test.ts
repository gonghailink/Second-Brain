import { describe, expect, it } from "vitest";
import { planCockpitLuxuryTypography } from "../../src/lib/cockpit-luxury-typography-core";

describe("luxury typography own face", () => {
  it("inherited density/strokeWidth read absent, hidden field rejects", () => {
    const inherited: any = Object.create(
      { density: "basic", strokeWidth: 2 });
    const r: any = planCockpitLuxuryTypography(inherited);
    expect(r.ok).toBe(true);
    expect(r.density).toBe("luxury"); // not inherited basic
    expect(r.stroke_width).toBe(1.15); // not inherited 2
    expect(r.sellable).toBe(0);
    const hidden: any = { density: "luxury" };
    Object.defineProperty(hidden, "strokeWidth",
      { value: 2, enumerable: false });
    const h: any = planCockpitLuxuryTypography(hidden);
    expect(h.ok).toBe(false);
    expect(h.error).toBe("invalid_luxury_typography_input");
    expect(h.sellable).toBe(0);
  });
  it("ghost/symbol/accessor/null/array reject whole, getter never called", () => {
    let calls = 0;
    const accessor: any = {};
    Object.defineProperty(accessor, "density", {
      enumerable: true,
      get() { calls++; return "basic"; },
    });
    for (const bad of [
      { density: "luxury", sellable: 1 },
      { [Symbol("x")]: 1 },
      accessor, null, [],
    ]) {
      const r: any = planCockpitLuxuryTypography(bad as never);
      expect(r.ok).toBe(false);
      expect(r.error).toBe("invalid_luxury_typography_input");
      expect(r.sellable).toBe(0);
      expect(r.price).toBeNull();
      expect(r.purchasable).toBe(false);
      expect(JSON.stringify(r)).not.toContain("\uFFFD");
    }
    expect(calls).toBe(0);
  });
  it("clean shape + present-undefined keep caller contract, reasons kept", () => {
    const r: any = planCockpitLuxuryTypography(
      { density: "basic", strokeWidth: undefined });
    expect(r.ok).toBe(true);
    expect(r.density).toBe("basic");
    expect(r.stroke_width).toBe(1.5);
    expect(r.sellable).toBe(0);
    const dflt: any = planCockpitLuxuryTypography();
    expect(dflt.ok).toBe(true); expect(dflt.density).toBe("luxury");
    const badDensity: any =
      planCockpitLuxuryTypography({ density: "ultra" as never });
    expect(badDensity.error).toBe("unknown_density");
    expect(badDensity.sellable).toBe(0);
    const badStroke: any =
      planCockpitLuxuryTypography({ strokeWidth: 3 });
    expect(badStroke.error).toBe("stroke_out_of_thin_band");
    expect(badStroke.sellable).toBe(0);
  });
});
