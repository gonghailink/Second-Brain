import { describe, expect, it } from "vitest";
import {
  browsePageCount,
  currentBrowseClaim,
  planCockpitBrowse,
  validateBrowseClaim,
} from "../../src/lib/cockpit-browse-core";

const good = () => structuredClone(currentBrowseClaim());

describe("cockpit-browse own face", () => {
  it("clean claim passes with sellable=0", () => {
    const v = validateBrowseClaim(good());
    expect(v.ok).toBe(true);
    expect(v.sellable).toBe(0);
    const p = planCockpitBrowse({ itemCount: 50 });
    expect(p.ok).toBe(true);
    expect(p.sellable).toBe(0);
  });

  it("inherited fields read absent, cannot impersonate claim", () => {
    const inherited = Object.create(good());
    const v = validateBrowseClaim(inherited);
    expect(v.ok).toBe(false);
    expect(v.defects).toContain("not-plain-object");
    expect(browsePageCount(inherited)).toBe(0);
    const partial = { ...good() } as Record<string, unknown>;
    delete partial.columns;
    Object.setPrototypeOf(partial, { columns: 3 });
    expect(validateBrowseClaim(partial).ok).toBe(false);
  });

  it("accessor rejected named and getter never called", () => {
    let calls = 0;
    const c = good() as unknown as Record<string, unknown>;
    Object.defineProperty(c, "item_count", {
      enumerable: true,
      get() { calls++; return 50; },
    });
    const v = validateBrowseClaim(c);
    expect(v.ok).toBe(false);
    expect(v.defects).toContain("accessor-key:item_count");
    expect(browsePageCount(c)).toBe(0);
    expect(calls).toBe(0);
  });

  it("hidden/symbol/ghost keys rejected", () => {
    const hidden = good() as unknown as Record<string, unknown>;
    Object.defineProperty(hidden, "extra", { value: 1, enumerable: false });
    expect(validateBrowseClaim(hidden).defects)
      .toContain("hidden-key:extra");
    const sym = { ...good(), [Symbol("x")]: 1 };
    expect(validateBrowseClaim(sym).defects).toContain("symbol-key");
    const ghost = { ...good(), sellable: 1 };
    expect(validateBrowseClaim(ghost).ok).toBe(false);
  });

  it("opts inherited absent, accessor/hidden/symbol/ghost rejected", () => {
    let calls = 0;
    const inherited = Object.create({ itemCount: 50 });
    const p = planCockpitBrowse(inherited);
    expect(p.ok).toBe(true);
    if (p.ok) expect(p.claim.item_count).toBe(0);
    const acc: Record<string, unknown> = {};
    Object.defineProperty(acc, "itemCount", {
      enumerable: true,
      get() { calls++; return 50; },
    });
    expect(planCockpitBrowse(acc as never).ok).toBe(false);
    expect(calls).toBe(0);
    const hidden: Record<string, unknown> = {};
    Object.defineProperty(hidden, "itemCount",
      { value: 50, enumerable: false });
    expect(planCockpitBrowse(hidden as never).ok).toBe(false);
    expect(planCockpitBrowse({ [Symbol("x")]: 1 } as never).ok)
      .toBe(false);
    expect(planCockpitBrowse({ sellable: 1 } as never).ok).toBe(false);
  });
});
