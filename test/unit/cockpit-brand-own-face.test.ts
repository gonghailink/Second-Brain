import { describe, expect, it } from "vitest";
import {
  currentFacadeClaim, planCockpitBrand, validateFacadeClaim,
} from "../../src/lib/cockpit-brand-core";

describe("cockpit brand own face", () => {
  it("inherited brand settings and facade claim do not impersonate", () => {
    const opts = Object.create({
      wordmark: "Second Brain", openSourceIcon: true,
      externalAssets: ["x.png"],
    });
    const r = planCockpitBrand(opts);
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.wordmark).toBe("Nexus Prime");
      expect(r.sellable).toBe(0);
    }
    const claim = Object.create(currentFacadeClaim());
    const v = validateFacadeClaim(claim);
    expect(v.ok).toBe(false);
    expect(v.defects).toContain("missing:facade_ready");
    expect(v.sellable).toBe(0);
    expect(v.purchasable).toBe(false);
    const hidden = { ...currentFacadeClaim() };
    Object.defineProperty(hidden, "extra", { value: 1, enumerable: false });
    expect(validateFacadeClaim(hidden).ok).toBe(false);
  });

  it("ghost/symbol/accessor/null/array rejected, getter never called", () => {
    let calls = 0;
    const acc: Record<string, unknown> = {};
    Object.defineProperty(acc, "wordmark", {
      enumerable: true,
      get() { calls++; return "Nexus Prime"; },
    });
    for (const bad of [
      { sellable: 1 }, { [Symbol("x")]: 1 }, acc, null, [],
    ]) {
      const r = planCockpitBrand(bad as never);
      expect(r.ok).toBe(false);
      if (!r.ok) {
        expect(r.reason).toBe("invalid_brand_input");
        expect(r.sellable).toBe(0);
        expect(r.purchasable).toBe(false);
      }
    }
    const claimAcc: Record<string, unknown> = { ...currentFacadeClaim() };
    Object.defineProperty(claimAcc, "facade_ready", {
      enumerable: true,
      get() { calls++; return false; },
    });
    const v = validateFacadeClaim(claimAcc);
    expect(v.ok).toBe(false);
    expect(v.defects).toContain("invalid-claim-input");
    const dirty = validateFacadeClaim({
      ...currentFacadeClaim(), ["bad�key"]: 1,
    });
    expect(dirty.ok).toBe(false);
    expect(JSON.stringify(dirty)).not.toContain("�");
    expect(calls).toBe(0);
  });

  it("clean shape and present-undefined keep existing reasons", () => {
    const r = planCockpitBrand({
      wordmark: undefined, openSourceIcon: undefined,
    });
    expect(r.ok).toBe(true);
    const bad = planCockpitBrand({ openSourceIcon: true });
    expect(bad.ok).toBe(false);
    if (!bad.ok) {
      expect(bad.reason).toBe("open_source_icon_banned");
      expect(bad.sellable).toBe(0);
    }
    const v = validateFacadeClaim(currentFacadeClaim());
    expect(v.ok).toBe(true);
    expect(v.facade_ready).toBe(false);
    expect(v.sellable).toBe(0);
  });
});
