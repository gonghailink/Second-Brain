import { describe, expect, it } from "vitest";
import {
  currentGlassTemplateClaim, glassTemplateCss,
  planCockpitGlassTemplate, validateGlassTemplateClaim,
} from "../../src/lib/cockpit-glass-template-core";

const good = () => ({ ...currentGlassTemplateClaim() });

describe("cockpit-glass-template-core", () => {
  it("current claim passes, crystal default concentration 100", () => {
    expect(validateGlassTemplateClaim(good()).ok).toBe(true);
    expect(good().template).toBe("crystal");
    expect(good().concentration).toBe(100);
  });
  it("boundaries pass", () => {
    expect(validateGlassTemplateClaim({ ...good(), concentration: 0, blur_px: 0, opacity: 0, border_opacity: 1 }).ok).toBe(true);
    expect(validateGlassTemplateClaim({ ...good(), template: "solid", blur_px: 48, opacity: 1 }).ok).toBe(true);
  });
  it("out of range / non-integer / non-finite rejected", () => {
    for (const bad of [
      { concentration: 101 }, { concentration: 50.5 }, { concentration: "100" },
      { blur_px: 49 }, { opacity: 1.1 }, { opacity: NaN },
      { border_opacity: Infinity }, { opacity: true },
    ]) expect(validateGlassTemplateClaim({ ...good(), ...bad }).ok).toBe(false);
  });
  it("non-boolean enabled / unknown template rejected", () => {
    expect(validateGlassTemplateClaim({ ...good(), enabled: 1 }).ok).toBe(false);
    expect(validateGlassTemplateClaim({ ...good(), template: "Crystal" }).ok).toBe(false);
    expect(validateGlassTemplateClaim({ ...good(), template: "diamond" }).ok).toBe(false);
  });
  it("facade/accepted/price impersonation rejected", () => {
    expect(validateGlassTemplateClaim({ ...good(), facade_ready: true }).ok).toBe(false);
    expect(validateGlassTemplateClaim({ ...good(), accepted: true }).ok).toBe(false);
    expect(validateGlassTemplateClaim({ ...good(), price: 0 }).ok).toBe(false);
    expect(validateGlassTemplateClaim({ ...good(), price: "null" }).ok).toBe(false);
  });
  it("missing/extra/homoglyph/zero-width/fullwidth keys rejected", () => {
    const { price, ...missing } = good();
    expect(validateGlassTemplateClaim(missing).ok).toBe(false);
    expect(validateGlassTemplateClaim({ ...good(), purchasable: true }).ok).toBe(false);
    expect(validateGlassTemplateClaim({ ...good(), "тemplate": "crystal" }).ok).toBe(false);
    expect(validateGlassTemplateClaim({ ...good(), "pri​ce": null }).ok).toBe(false);
    expect(validateGlassTemplateClaim({ ...good(), "ｐrice": null }).ok).toBe(false);
  });
  it("non-object fail-closed", () => {
    for (const bad of [null, [], "x", 42, undefined]) {
      expect(validateGlassTemplateClaim(bad).ok).toBe(false);
      expect(glassTemplateCss(bad)).toBe("");
    }
  });
  it("css scales with concentration, empty when disabled", () => {
    expect(glassTemplateCss(good())).toContain("backdrop-filter:blur(18px)");
    expect(glassTemplateCss({ ...good(), concentration: 50 })).toContain("0.3600");
    expect(glassTemplateCss({ ...good(), enabled: false })).toBe("");
    expect(glassTemplateCss({ ...good(), concentration: 0 })).toBe("");
  });
  it("plan strict opts", () => {
    expect(planCockpitGlassTemplate({ template: "nebula", concentration: 80 }).ok).toBe(true);
    expect(planCockpitGlassTemplate({ template: "nope" }).ok).toBe(false);
    expect(planCockpitGlassTemplate({ concentration: 101 }).ok).toBe(false);
    // @ts-expect-error homoglyph key
    expect(planCockpitGlassTemplate({ "тemplate": "crystal" }).ok).toBe(false);
  });
});
