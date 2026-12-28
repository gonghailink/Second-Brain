import { describe, expect, it } from "vitest";
import { planPackagePage } from "../../src/lib/package-page-core";

// Package page input was bare-read all through the plan:
// inherited admin/config/pricing impersonated declared caller
// state, flipping getters judged one tier and rendered
// another, hidden/symbol ghost keys were swallowed.
describe("membership package page own face (sellable=0)", () => {
  it("inherited admin/config/pricing/trial do not impersonate", () => {
    const inherited = Object.create({
      admin: true, iot_connect: true, data_interface: true,
      config: null, pricing: null, trial_used: true,
      sellable: 1, price: 100,
    });
    const p: any = planPackagePage(inherited);
    expect(p.current_tier).toBe("free");
    expect(p.config_valid).toBe(true);
    expect(p.price).toBeNull();
    expect(p.purchasable).toBe(false);
    expect(p.sellable).toBe(0);
  });

  it("ghost/hidden/symbol/null/array/throwing getter named-refused", () => {
    expect(() => planPackagePage({ sellable: 1 } as never))
      .toThrow(/unexpected_input_keys:sellable/);
    const hidden: any = {};
    Object.defineProperty(hidden, "admin", { value: true, enumerable: false });
    expect(() => planPackagePage(hidden)).toThrow(/bad_input/);
    expect(() => planPackagePage({ [Symbol("x")]: 1 } as never))
      .toThrow(/bad_input/);
    for (const bad of [null, [], "advanced", 42])
      expect(() => planPackagePage(bad as never)).toThrow(/bad_input/);
    const throwing: any = {};
    Object.defineProperty(throwing, "admin", {
      enumerable: true, get() { throw new Error("boom"); },
    });
    expect(() => planPackagePage(throwing)).toThrow(/bad_input/);
    // Unbounded/lone-surrogate ghost key names are not echoed raw.
    let msg = "";
    try {
      planPackagePage({ ["x".repeat(5000) + "\uD800"]: 1 } as never);
    } catch (e) { msg = String((e as Error).message); }
    expect(msg).toBe("unexpected_input_keys:?");
    expect(msg).not.toContain("\uFFFD");
  });

  it("flipping getters read once; clean shape still plans", () => {
    let adminReads = 0;
    const flipping: any = {};
    Object.defineProperty(flipping, "admin", {
      enumerable: true,
      get() { adminReads++; return adminReads === 1; },
    });
    const p: any = planPackagePage(flipping);
    expect(adminReads).toBe(1);
    expect(p.current_tier).toBe("advanced");
    expect(p.price).toBeNull();
    expect(p.sellable).toBe(0);

    let countryReads = 0;
    const flippingCountry: any = {};
    Object.defineProperty(flippingCountry, "billing_country", {
      enumerable: true,
      get() { countryReads++; return countryReads === 1 ? "US" : "CN"; },
    });
    planPackagePage(flippingCountry);
    expect(countryReads).toBe(1);

    const clean: any = planPackagePage({
      iot_connect: true, storage_expanded: true, admin: undefined,
    });
    expect(clean.current_tier).toBe("medium");
    expect(clean.price).toBeNull();
    expect(clean.purchasable).toBe(false);
    expect(clean.sellable).toBe(0);
  });
});
