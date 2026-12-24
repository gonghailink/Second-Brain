import { describe, expect, it } from "vitest";
import {
  currentDesignTemplateClaim,
  designTemplateCssVars,
  planCockpitDesignTemplate,
  validateDesignTemplateClaim,
} from "../../src/lib/cockpit-design-template-core";

const good = () => structuredClone(currentDesignTemplateClaim()) as any;

describe("cockpit-design-template-core strict validation", () => {
  it("current claim passes: crystal / concentration 100 / dark", () => {
    const c = good();
    expect(c.template).toBe("crystal");
    expect(c.concentration).toBe(100);
    expect(validateDesignTemplateClaim(c).ok).toBe(true);
    const plan = planCockpitDesignTemplate({ claim: good() });
    expect(plan.ok).toBe(true);
    expect(plan.template).toBe("crystal");
    expect(plan.facade_ready).toBe(false);
    expect(plan.css_vars).toContain("--cockpit-template:crystal");
  });

  it("boundary values pass, six templates whitelisted", () => {
    for (const template of
      ["crystal", "clear", "glass", "nebula", "aurora"]) {
      const c = good();
      c.template = template;
      expect(validateDesignTemplateClaim(c).ok).toBe(true);
    }
    const solid = good();
    solid.template = "solid";
    solid.glass_opacity = 1;
    solid.blur_px = 0;
    expect(validateDesignTemplateClaim(solid).ok).toBe(true);
    const edge = good();
    edge.concentration = 0;
    edge.glass_opacity = 0;
    edge.blur_px = 48;
    edge.border_glow = 1;
    edge.light_flow = 0;
    edge.dark_mode = false;
    expect(validateDesignTemplateClaim(edge).ok).toBe(true);
  });

  it("out-of-range / non-integer / non-finite rejected", () => {
    for (const [k, v] of [
      ["concentration", -1], ["concentration", 101],
      ["concentration", 50.5], ["glass_opacity", -0.1],
      ["glass_opacity", 1.1], ["blur_px", -1], ["blur_px", 49],
      ["border_glow", 2], ["light_flow", -0.5],
      ["concentration", NaN], ["blur_px", Infinity],
    ] as const) {
      const c = good();
      c[k] = v;
      expect(validateDesignTemplateClaim(c).ok).toBe(false);
    }
  });

  it("string numbers / boolean impostors rejected, no coercion", () => {
    for (const [k, v] of [
      ["concentration", "100"], ["glass_opacity", "0.72"],
      ["blur_px", true], ["border_glow", false],
      ["light_flow", null], ["enabled", 1], ["dark_mode", "true"],
    ] as const) {
      const c = good();
      c[k] = v;
      expect(validateDesignTemplateClaim(c).ok).toBe(false);
    }
  });

  it("template whitelist is case-sensitive, unknown rejected", () => {
    for (const t of ["Crystal", "CRYSTAL", "hologram", "", 1, null]) {
      const c = good();
      c.template = t;
      expect(validateDesignTemplateClaim(c).ok).toBe(false);
    }
  });

  it("solid template cannot impersonate glass", () => {
    const c = good();
    c.template = "solid";
    const v = validateDesignTemplateClaim(c);
    expect(v.ok).toBe(false);
    expect(v.defects).toContain("solid-glass-opacity-not-one");
    expect(v.defects).toContain("solid-blur-not-zero");
  });

  it("facade_ready / accepted / price impersonation rejected", () => {
    for (const [k, v] of [
      ["facade_ready", true], ["facade_ready", 0],
      ["accepted", true], ["accepted", "false"],
      ["price", 0], ["price", "null"], ["price", undefined],
    ] as const) {
      const c = good();
      c[k] = v;
      expect(validateDesignTemplateClaim(c).ok).toBe(false);
    }
  });

  it("missing / extra / homoglyph / zero-width / fullwidth keys rejected", () => {
    const missing = good();
    delete missing.blur_px;
    expect(validateDesignTemplateClaim(missing).ok).toBe(false);
    const extra = good();
    extra.purchasable = true;
    expect(validateDesignTemplateClaim(extra).ok).toBe(false);
    const homoglyph = good();
    homoglyph["тemplate"] = homoglyph.template;
    delete homoglyph.template;
    expect(validateDesignTemplateClaim(homoglyph).ok).toBe(false);
    const zw = good();
    zw["concen​tration"] = zw.concentration;
    delete zw.concentration;
    expect(validateDesignTemplateClaim(zw).ok).toBe(false);
    const fw = good();
    fw["ｅｎａｂｌｅｄ"] = fw.enabled;
    delete fw.enabled;
    expect(validateDesignTemplateClaim(fw).ok).toBe(false);
  });

  it("non-object fail-closed, css vars empty when invalid/disabled", () => {
    for (const bad of [null, undefined, 42, "crystal", [], true]) {
      const v = validateDesignTemplateClaim(bad);
      expect(v.ok).toBe(false);
      expect(v.facade_ready).toBe(false);
      expect(designTemplateCssVars(bad)).toBe("");
    }
    const off = good();
    off.enabled = false;
    expect(validateDesignTemplateClaim(off).ok).toBe(true);
    expect(designTemplateCssVars(off)).toBe("");
    const half = good();
    half.concentration = 50;
    expect(designTemplateCssVars(half))
      .toContain("--cockpit-glass-opacity:0.36");
  });

  it("plan strict: exact opts keys, reducedMotion kills light flow", () => {
    expect(planCockpitDesignTemplate({ claim: good(), extra: 1 }).ok)
      .toBe(false);
    expect(planCockpitDesignTemplate({}).ok).toBe(false);
    expect(planCockpitDesignTemplate(
      { claim: good(), reducedMotion: "yes" }).ok).toBe(false);
    const reduced = planCockpitDesignTemplate(
      { claim: good(), reducedMotion: true });
    expect(reduced.ok).toBe(true);
    expect(reduced.css_vars).toContain("--cockpit-light-flow:0");
    const bad = good();
    bad.price = 99;
    const plan = planCockpitDesignTemplate({ claim: bad });
    expect(plan.ok).toBe(false);
    expect(plan.template).toBeNull();
  });
});
