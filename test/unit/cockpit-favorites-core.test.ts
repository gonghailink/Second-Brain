import { describe, expect, it } from "vitest";
import {
  currentFavoritesClaim,
  favoritesList,
  planCockpitFavorites,
  validateFavoritesClaim,
} from "../../src/lib/cockpit-favorites-core";

const good = () => structuredClone(currentFavoritesClaim());
const withItems = () => {
  const c = good();
  c.items = [
    { id: "note-a", title_zh: "笔记甲", kind: "note", pinned: false },
    { id: "chart-b", title_zh: "图表乙", kind: "chart", pinned: true },
    { id: "mem-c", title_zh: "记忆丙", kind: "memory", pinned: false },
  ];
  return c;
};

describe("cockpit-favorites-core strict validation", () => {
  it("current empty claim passes, list empty (no fake items)", () => {
    expect(validateFavoritesClaim(good()).ok).toBe(true);
    expect(favoritesList(good())).toEqual([]);
  });

  it("pinned sort puts pinned first; show_memory=false filters memory", () => {
    expect(favoritesList(withItems()).map((e) => e.id))
      .toEqual(["chart-b", "note-a", "mem-c"]);
    const c = withItems(); c.show_memory = false;
    expect(favoritesList(c).map((e) => e.id)).toEqual(["chart-b", "note-a"]);
    const d = withItems(); d.sort_mode = "manual";
    expect(favoritesList(d).map((e) => e.id))
      .toEqual(["note-a", "chart-b", "mem-c"]);
  });

  it("boundary max_items pass; out-of-range/non-integer/non-finite rejected", () => {
    for (const v of [1, 200]) {
      const c = good(); c.max_items = v;
      expect(validateFavoritesClaim(c).ok).toBe(true);
    }
    for (const bad of [0, 201, 1.5, Number.NaN, Number.POSITIVE_INFINITY,
                       "50", true, null]) {
      const c = good(); c.max_items = bad as never;
      expect(validateFavoritesClaim(c).ok).toBe(false);
    }
    const over = withItems(); over.max_items = 2;
    expect(validateFavoritesClaim(over).defects).toContain("items-over-max");
  });

  it("non-boolean flags and unknown sort_mode/kind rejected", () => {
    const a = good(); a.enabled = 1 as never;
    expect(validateFavoritesClaim(a).ok).toBe(false);
    const b = good(); b.show_memory = 0 as never;
    expect(validateFavoritesClaim(b).ok).toBe(false);
    const c = good(); c.sort_mode = "newest";
    expect(validateFavoritesClaim(c).ok).toBe(false);
    const d = withItems(); d.items[0].kind = "video";
    expect(validateFavoritesClaim(d).ok).toBe(false);
    const e = withItems(); e.items[0].pinned = 1 as never;
    expect(validateFavoritesClaim(e).ok).toBe(false);
  });

  it("facade/accepted/price impersonation rejected", () => {
    const a = good(); a.facade_ready = true;
    expect(validateFavoritesClaim(a).defects)
      .toContain("facade-claimed-ready");
    const b = good(); b.accepted = true;
    expect(validateFavoritesClaim(b).ok).toBe(false);
    for (const p of [0, 25, false, "null", undefined]) {
      const c = good(); c.price = p as never;
      expect(validateFavoritesClaim(c).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth keys rejected", () => {
    const a = good() as unknown as Record<string, unknown>; delete a.max_items;
    expect(validateFavoritesClaim(a).ok).toBe(false);
    const b = { ...good(), purchasable: true };
    expect(validateFavoritesClaim(b).ok).toBe(false);
    // Cyrillic т (U+0442) and ԁ (U+0501) homoglyphs
    const c = { ...good(), "sorт_mode": "recent" };
    expect(validateFavoritesClaim(c).ok).toBe(false);
    const d = { ...good(), "enableԁ": true };
    expect(validateFavoritesClaim(d).ok).toBe(false);
    const e = { ...good(), "items​": [] };
    expect(validateFavoritesClaim(e).ok).toBe(false);
    const f = { ...good(), "ｉtems": [] };
    expect(validateFavoritesClaim(f).ok).toBe(false);
  });

  it("entry id/title/key-set pinned, dup id rejected", () => {
    const a = withItems(); a.items[1].id = "note-a";
    expect(validateFavoritesClaim(a).ok).toBe(false);
    const b = withItems(); b.items[0].id = "Note A";
    expect(validateFavoritesClaim(b).ok).toBe(false);
    const c = withItems(); c.items[0].title_zh = " 笔记";
    expect(validateFavoritesClaim(c).ok).toBe(false);
    const d = withItems(); d.items[0].title_zh = "";
    expect(validateFavoritesClaim(d).ok).toBe(false);
    const e = withItems();
    (e.items[0] as unknown as Record<string, unknown>).price = 1;
    expect(validateFavoritesClaim(e).ok).toBe(false);
    const f = good(); f.items = "note-a" as never;
    expect(validateFavoritesClaim(f).ok).toBe(false);
  });

  it("non-object input fail-closed, list empty when disabled/invalid", () => {
    for (const bad of [null, undefined, 42, "x", [], true]) {
      const v = validateFavoritesClaim(bad);
      expect(v.ok).toBe(false);
      expect(v.facade_ready).toBe(false);
      expect(favoritesList(bad)).toEqual([]);
    }
    const c = withItems(); c.enabled = false;
    expect(validateFavoritesClaim(c).ok).toBe(true);
    expect(favoritesList(c)).toEqual([]);
  });

  it("plan strict: opts keys, values, reducedMotion", () => {
    const p = planCockpitFavorites(
      { sortMode: "recent", maxItems: 10, showMemory: false });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.price).toBeNull();
      expect(p.accepted).toBe(false);
      expect(p.list).toEqual([]);
    }
    expect(planCockpitFavorites({ maxItems: 0 }).ok).toBe(false);
    expect(planCockpitFavorites({ sortMode: "nope" }).ok).toBe(false);
    expect(planCockpitFavorites(
      { reducedMotion: 1 as never }).ok).toBe(false);
    expect(planCockpitFavorites(
      { showMemory: 1 as never }).ok).toBe(false);
    expect(planCockpitFavorites({ price: 1 } as never).ok).toBe(false);
    const off = planCockpitFavorites({ reducedMotion: true });
    expect(off.ok).toBe(true);
    if (off.ok) expect(off.list).toEqual([]);
  });
});
