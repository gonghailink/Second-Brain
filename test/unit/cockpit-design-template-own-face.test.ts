import { describe, expect, it } from "vitest";
import {
  currentDesignTemplateClaim,
  designTemplateCssVars,
  planCockpitDesignTemplate,
  validateDesignTemplateClaim,
} from "../../src/lib/cockpit-design-template-core";

const good = () => ({ ...currentDesignTemplateClaim() });

describe("cockpit-design-template own face", () => {
  it("clean claim and plan pass with sellable 0", () => {
    const verdict = validateDesignTemplateClaim(good());
    expect(verdict.ok).toBe(true);
    expect(verdict.sellable).toBe(0);
    expect(verdict.facade_ready).toBe(false);

    const plan = planCockpitDesignTemplate({ claim: good() });
    expect(plan.ok).toBe(true);
    expect(plan.sellable).toBe(0);
    expect(plan.template).toBe("crystal");
    expect(plan.css_vars).toContain("--cockpit-template:crystal");
  });

  it("inherited claim fields read absent, not declared", () => {
    const inherited = Object.create(good());
    const verdict = validateDesignTemplateClaim(inherited);
    expect(verdict.ok).toBe(false);
    expect(verdict.defects).toContain("missing-key:enabled");
    expect(verdict.sellable).toBe(0);
    expect(designTemplateCssVars(inherited)).toBe("");

    const partial = Object.assign(
      Object.create({ concentration: 100 }), good());
    delete (partial as Record<string, unknown>).concentration;
    expect(validateDesignTemplateClaim(partial).defects)
      .toContain("missing-key:concentration");
    expect(designTemplateCssVars(partial)).toBe("");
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
    const verdict = validateDesignTemplateClaim(claim);
    expect(verdict.ok).toBe(false);
    expect(verdict.defects).toContain("accessor:concentration");
    expect(designTemplateCssVars(claim)).toBe("");
    expect(planCockpitDesignTemplate({ claim }).ok).toBe(false);
    expect(calls).toBe(0);
  });

  it("hidden, symbol and ghost keys reject the whole claim", () => {
    const hidden: Record<string, unknown> = { ...good() };
    Object.defineProperty(hidden, "extra", {
      enumerable: false,
      value: true,
    });
    expect(validateDesignTemplateClaim(hidden).defects)
      .toContain("bad-key:extra");

    const hiddenField: Record<string, unknown> = { ...good() };
    Object.defineProperty(hiddenField, "concentration", {
      enumerable: false,
      value: 100,
    });
    expect(validateDesignTemplateClaim(hiddenField).ok).toBe(false);
    expect(designTemplateCssVars(hiddenField)).toBe("");

    const symbol: Record<PropertyKey, unknown> = { ...good() };
    symbol[Symbol("extra")] = true;
    expect(validateDesignTemplateClaim(symbol).ok).toBe(false);
    expect(validateDesignTemplateClaim({ ...good(), sellable: 0 }).ok)
      .toBe(false);
  });

  it("plan opts inherited absent; accessor/hidden/ghost reject", () => {
    const inheritedOpts = Object.create({
      claim: good(),
      reducedMotion: true,
    });
    const inheritedPlan = planCockpitDesignTemplate(inheritedOpts);
    expect(inheritedPlan.ok).toBe(false);
    expect(inheritedPlan.reason).toBe("missing-key:claim");
    expect(inheritedPlan.sellable).toBe(0);

    const inheritedMotion = Object.assign(
      Object.create({ reducedMotion: true }), { claim: good() });
    const motionPlan = planCockpitDesignTemplate(inheritedMotion);
    expect(motionPlan.ok).toBe(true);
    expect(motionPlan.css_vars).toContain("--cockpit-light-flow:0.6");

    let calls = 0;
    const accessorOpts: Record<string, unknown> = { claim: good() };
    Object.defineProperty(accessorOpts, "reducedMotion", {
      enumerable: true,
      get() {
        calls++;
        return true;
      },
    });
    const accessorPlan = planCockpitDesignTemplate(accessorOpts);
    expect(accessorPlan.ok).toBe(false);
    expect(accessorPlan.reason).toBe("accessor:reducedMotion");
    expect(accessorPlan.sellable).toBe(0);
    expect(calls).toBe(0);

    const hiddenOpts: Record<string, unknown> = { claim: good() };
    Object.defineProperty(hiddenOpts, "reducedMotion", {
      enumerable: false,
      value: true,
    });
    expect(planCockpitDesignTemplate(hiddenOpts).ok).toBe(false);
    expect(planCockpitDesignTemplate({
      claim: good(),
      sellable: 0,
    }).ok).toBe(false);
  });
});
