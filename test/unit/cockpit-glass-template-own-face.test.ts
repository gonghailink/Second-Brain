import { describe, expect, it } from "vitest";
import {
  currentGlassTemplateClaim,
  glassTemplateCss,
  planCockpitGlassTemplate,
  validateGlassTemplateClaim,
} from "../../src/lib/cockpit-glass-template-core";

const good = () => ({ ...currentGlassTemplateClaim() });

describe("cockpit-glass-template own face", () => {
  it("clean claim and plan pass with sellable 0", () => {
    const verdict = validateGlassTemplateClaim(good());
    expect(verdict.ok).toBe(true);
    expect(verdict.sellable).toBe(0);
    expect(verdict.facade_ready).toBe(false);

    const plan = planCockpitGlassTemplate({ template: "nebula" });
    expect(plan.ok).toBe(true);
    expect(plan.sellable).toBe(0);
    if (plan.ok) {
      expect(plan.claim.template).toBe("nebula");
      expect(plan.css).toContain("backdrop-filter:blur(18px)");
      expect(plan.price).toBeNull();
      expect(plan.purchasable).toBe(false);
    }
  });

  it("inherited claim fields read absent, not declared", () => {
    const inherited = Object.create(good());
    const verdict = validateGlassTemplateClaim(inherited);
    expect(verdict.ok).toBe(false);
    expect(verdict.defects).toContain("missing:enabled");
    expect(verdict.sellable).toBe(0);
    expect(glassTemplateCss(inherited)).toBe("");

    const partial = Object.assign(
      Object.create({ concentration: 100 }), good());
    delete (partial as Record<string, unknown>).concentration;
    expect(validateGlassTemplateClaim(partial).defects)
      .toContain("missing:concentration");
    expect(glassTemplateCss(partial)).toBe("");
  });

  it("accessor claim fields reject without invoking getter", () => {
    let calls = 0;
    const claim: Record<string, unknown> = { ...good() };
    Object.defineProperty(claim, "concentration", {
      enumerable: true,
      get() {
        calls++;
        return 100;
      },
    });
    const verdict = validateGlassTemplateClaim(claim);
    expect(verdict.ok).toBe(false);
    expect(verdict.defects).toContain("accessor:concentration");
    expect(glassTemplateCss(claim)).toBe("");
    expect(calls).toBe(0);
  });

  it("hidden, symbol and ghost keys reject the whole claim", () => {
    const hidden: Record<string, unknown> = { ...good() };
    Object.defineProperty(hidden, "extra", {
      enumerable: false,
      value: true,
    });
    expect(validateGlassTemplateClaim(hidden).defects)
      .toContain("bad-key:extra");

    const hiddenField: Record<string, unknown> = { ...good() };
    Object.defineProperty(hiddenField, "concentration", {
      enumerable: false,
      value: 100,
    });
    expect(validateGlassTemplateClaim(hiddenField).ok).toBe(false);
    expect(glassTemplateCss(hiddenField)).toBe("");

    const symbol: Record<PropertyKey, unknown> = { ...good() };
    symbol[Symbol("extra")] = true;
    expect(validateGlassTemplateClaim(symbol).ok).toBe(false);
    expect(validateGlassTemplateClaim({ ...good(), sellable: 0 }).ok)
      .toBe(false);
  });

  it("plan opts inherited absent; accessor/hidden/ghost reject", () => {
    const inheritedOpts = Object.create({
      template: "nebula",
      concentration: 50,
      blurPx: 48,
    });
    const inheritedPlan = planCockpitGlassTemplate(inheritedOpts);
    expect(inheritedPlan.ok).toBe(true);
    if (inheritedPlan.ok) {
      expect(inheritedPlan.claim.template).toBe("crystal");
      expect(inheritedPlan.claim.concentration).toBe(100);
      expect(inheritedPlan.claim.blur_px).toBe(18);
      expect(inheritedPlan.sellable).toBe(0);
    }

    let calls = 0;
    const accessorOpts: Record<string, unknown> = {};
    Object.defineProperty(accessorOpts, "concentration", {
      enumerable: true,
      get() {
        calls++;
        return 50;
      },
    });
    const accessorPlan = planCockpitGlassTemplate(accessorOpts as never);
    expect(accessorPlan.ok).toBe(false);
    if (!accessorPlan.ok) {
      expect(accessorPlan.reason).toBe("accessor:concentration");
      expect(accessorPlan.sellable).toBe(0);
    }
    expect(calls).toBe(0);

    const hiddenOpts: Record<string, unknown> = {};
    Object.defineProperty(hiddenOpts, "concentration", {
      enumerable: false,
      value: 50,
    });
    expect(planCockpitGlassTemplate(hiddenOpts as never).ok).toBe(false);
    expect(planCockpitGlassTemplate({
      concentration: 50,
      sellable: 0,
    } as never).ok).toBe(false);
  });
});
