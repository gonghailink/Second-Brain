import { describe, expect, it } from "vitest";
import {
  currentFavoritesClaim,
  favoritesList,
  planCockpitFavorites,
  validateFavoritesClaim,
} from "../../src/lib/cockpit-favorites-core";

const good = () => {
  const c = structuredClone(currentFavoritesClaim());
  c.items = [
    { id: "note-a", title_zh: "笔记甲", kind: "note", pinned: false },
    { id: "chart-b", title_zh: "图表乙", kind: "chart", pinned: true },
  ];
  return c;
};

describe("cockpit-favorites own face", () => {
  it("clean claim passes with sellable=0 and facade_ready=false", () => {
    const v = validateFavoritesClaim(good());
    expect(v.ok).toBe(true);
    expect(v.sellable).toBe(0);
    expect(v.facade_ready).toBe(false);
    expect(favoritesList(good()).map((e) => e.id))
      .toEqual(["chart-b", "note-a"]);
    const p = planCockpitFavorites({ maxItems: 10 });
    expect(p.ok).toBe(true);
    expect(p.sellable).toBe(0);
    expect(p.facade_ready).toBe(false);
  });

  it("inherited claim/entry fields read absent, cannot impersonate", () => {
    const inherited = Object.create(good());
    const v = validateFavoritesClaim(inherited);
    expect(v.ok).toBe(false);
    expect(v.defects).toContain("not-plain-object");
    expect(favoritesList(inherited)).toEqual([]);
    const c = good();
    c.items = [Object.create(c.items[0])];
    expect(validateFavoritesClaim(c).ok).toBe(false);
    expect(favoritesList(c)).toEqual([]);
  });

  it("accessor rejected named and getter never called", () => {
    let calls = 0;
    const c = good() as unknown as Record<string, unknown>;
    Object.defineProperty(c, "max_items", {
      enumerable: true,
      get() { calls++; return 200; },
    });
    const v = validateFavoritesClaim(c);
    expect(v.ok).toBe(false);
    expect(v.defects).toContain("accessor-key:max_items");
    expect(favoritesList(c)).toEqual([]);
    const d = good();
    Object.defineProperty(d.items[0], "pinned", {
      enumerable: true,
      get() { calls++; return true; },
    });
    expect(validateFavoritesClaim(d).ok).toBe(false);
    expect(calls).toBe(0);
  });

  it("hidden/symbol/ghost keys and items pollution rejected", () => {
    const hidden = good() as unknown as Record<string, unknown>;
    Object.defineProperty(hidden, "extra", { value: 1, enumerable: false });
    expect(validateFavoritesClaim(hidden).defects)
      .toContain("hidden-key:extra");
    const sym = { ...good(), [Symbol("x")]: 1 };
    expect(validateFavoritesClaim(sym).defects).toContain("symbol-key");
    expect(validateFavoritesClaim({ ...good(), sellable: 1 }).ok).toBe(false);
    const polluted = good();
    (polluted.items as unknown as Record<string, unknown>).ghost = 1;
    expect(validateFavoritesClaim(polluted).ok).toBe(false);
    const sparse = good();
    sparse.items = new Array(2) as never;
    expect(validateFavoritesClaim(sparse).ok).toBe(false);
  });

  it("opts inherited absent, accessor/hidden/symbol/ghost rejected", () => {
    let calls = 0;
    const inherited = Object.create({ maxItems: 200 });
    const p = planCockpitFavorites(inherited);
    expect(p.ok).toBe(true);
    if (p.ok) expect(p.claim.max_items).toBe(50);
    const acc: Record<string, unknown> = {};
    Object.defineProperty(acc, "maxItems", {
      enumerable: true,
      get() { calls++; return 200; },
    });
    expect(planCockpitFavorites(acc as never).ok).toBe(false);
    expect(calls).toBe(0);
    const hidden: Record<string, unknown> = {};
    Object.defineProperty(hidden, "maxItems",
      { value: 200, enumerable: false });
    expect(planCockpitFavorites(hidden as never).ok).toBe(false);
    expect(planCockpitFavorites({ [Symbol("x")]: 1 } as never).ok)
      .toBe(false);
    expect(planCockpitFavorites({ sellable: 1 } as never).ok).toBe(false);
  });
});
