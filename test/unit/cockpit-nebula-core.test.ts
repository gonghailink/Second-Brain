import { describe, expect, it } from "vitest";
import {
  currentNebulaClaim, nebulaCss,
  planCockpitNebula, validateNebulaClaim,
} from "../../src/lib/cockpit-nebula-core";

const good = () => ({ ...currentNebulaClaim() });

describe("cockpit-nebula-core", () => {
  it("current claim passes, deep-blue 4 layers", () => {
    expect(validateNebulaClaim(good()).ok).toBe(true);
    expect(good().palette).toBe("deep-blue");
    expect(good().layers).toBe(4);
  });
  it("boundaries pass", () => {
    expect(validateNebulaClaim({ ...good(), layers: 1, hue_start: 0, hue_span: 0, opacity: 0, drift_period_ms: 0 }).ok).toBe(true);
    expect(validateNebulaClaim({ ...good(), layers: 6, hue_start: 360, hue_span: 180, opacity: 1, saturation: 100, lightness: 0, drift_period_ms: 120000 }).ok).toBe(true);
    expect(validateNebulaClaim({ ...good(), palette: "mono", saturation: 0 }).ok).toBe(true);
  });
  it("out of range / non-integer / non-finite rejected", () => {
    for (const bad of [
      { layers: 0 }, { layers: 7 }, { layers: 2.5 }, { layers: "4" },
      { hue_start: 361 }, { hue_span: 181 }, { opacity: 1.1 },
      { opacity: NaN }, { saturation: Infinity }, { lightness: true },
      { drift_period_ms: -1 }, { drift_period_ms: 1000.5 },
    ]) expect(validateNebulaClaim({ ...good(), ...bad }).ok).toBe(false);
  });
  it("non-boolean enabled / unknown palette or blend rejected", () => {
    expect(validateNebulaClaim({ ...good(), enabled: 1 }).ok).toBe(false);
    expect(validateNebulaClaim({ ...good(), palette: "Deep-Blue" }).ok).toBe(false);
    expect(validateNebulaClaim({ ...good(), palette: "rainbow" }).ok).toBe(false);
    expect(validateNebulaClaim({ ...good(), blend: "multiply" }).ok).toBe(false);
  });
  it("mono impersonating colour rejected", () => {
    expect(validateNebulaClaim({ ...good(), palette: "mono", saturation: 40 }).ok).toBe(false);
  });
  it("facade/accepted/price impersonation rejected", () => {
    expect(validateNebulaClaim({ ...good(), facade_ready: true }).ok).toBe(false);
    expect(validateNebulaClaim({ ...good(), accepted: true }).ok).toBe(false);
    expect(validateNebulaClaim({ ...good(), price: 0 }).ok).toBe(false);
    expect(validateNebulaClaim({ ...good(), price: "null" }).ok).toBe(false);
  });
  it("missing/extra/homoglyph/zero-width/fullwidth keys rejected", () => {
    const { price, ...missing } = good();
    expect(validateNebulaClaim(missing).ok).toBe(false);
    expect(validateNebulaClaim({ ...good(), purchasable: true }).ok).toBe(false);
    expect(validateNebulaClaim({ ...good(), "рalette": "violet" }).ok).toBe(false);
    expect(validateNebulaClaim({ ...good(), "pri​ce": null }).ok).toBe(false);
    expect(validateNebulaClaim({ ...good(), "ｐrice": null }).ok).toBe(false);
  });
  it("non-object fail-closed", () => {
    for (const bad of [null, [], "x", 42, undefined]) {
      expect(validateNebulaClaim(bad).ok).toBe(false);
      expect(nebulaCss(bad)).toBe("");
    }
  });
  it("css stacks layers with hue wrap and alpha decay, empty when disabled", () => {
    const css = nebulaCss(good());
    expect(css.match(/radial-gradient/g)).toHaveLength(4);
    expect(css).toContain("mix-blend-mode:screen");
    expect(css).toContain("hsla(222,82%,46%,0.5500)");
    // hue 350 + span 40 wraps past 360
    expect(nebulaCss({ ...good(), layers: 2, hue_start: 350, hue_span: 40 }))
      .toContain("hsla(30,");
    expect(nebulaCss({ ...good(), enabled: false })).toBe("");
    expect(nebulaCss({ ...good(), opacity: 0 })).toBe("");
  });
  it("plan strict opts, reducedMotion stops drift", () => {
    expect(planCockpitNebula({ palette: "violet", layers: 6 }).ok).toBe(true);
    expect(planCockpitNebula({ palette: "nope" }).ok).toBe(false);
    expect(planCockpitNebula({ layers: 9 }).ok).toBe(false);
    const still = planCockpitNebula({ reducedMotion: true });
    expect(still.ok && still.claim.drift_period_ms).toBe(0);
    // @ts-expect-error homoglyph key
    expect(planCockpitNebula({ "рalette": "violet" }).ok).toBe(false);
  });
});
