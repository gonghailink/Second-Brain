import { describe, expect, it } from "vitest";
import {
  currentSearchEntryClaim,
  planCockpitSearchEntry,
  searchEntryLayout,
  searchEntrySummary,
  validateSearchEntryClaim,
} from "../../src/lib/cockpit-search-entry-core";

const good = () => structuredClone(currentSearchEntryClaim());

describe("cockpit-search-entry-core strict validation", () => {
  it("current claim passes, layout and summary", () => {
    expect(validateSearchEntryClaim(good()).ok).toBe(true);
    expect(searchEntryLayout(good())).toEqual(
      [["semantic"], ["keyword"], ["hybrid"]]);
    expect(searchEntrySummary(good())).toContain("语义搜索优先");
    expect(searchEntrySummary(good())).toContain("国际范围");
  });

  it("boundary query/columns/badge/counts pass", () => {
    const c = good();
    c.query_max_len = 512;
    c.columns = 3;
    c.result_count = 99999;
    c.history_count = 999;
    c.modes[0].badge_count = 999;
    expect(validateSearchEntryClaim(c).ok).toBe(true);
    expect(searchEntryLayout(c)).toEqual(
      [["semantic", "keyword", "hybrid"]]);
    const lo = good();
    lo.query_max_len = 1;
    expect(validateSearchEntryClaim(lo).ok).toBe(true);
  });

  it("out-of-range / non-integer / non-finite numbers rejected", () => {
    for (const bad of [0, 513, 1.5, Number.NaN, Number.POSITIVE_INFINITY]) {
      const c = good(); c.query_max_len = bad as never;
      expect(validateSearchEntryClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 4, 2.5, "2", true, null]) {
      const c = good(); c.columns = bad as never;
      expect(validateSearchEntryClaim(c).ok).toBe(false);
    }
    for (const bad of [-1, 100000, 0.5, "10", false]) {
      const c = good(); c.result_count = bad as never;
      expect(validateSearchEntryClaim(c).ok).toBe(false);
    }
    for (const bad of [-1, 1000, 1.5, "3", true]) {
      const c = good(); c.history_count = bad as never;
      expect(validateSearchEntryClaim(c).ok).toBe(false);
    }
  });

  it("non-boolean switches and semantic entry unavailable rejected", () => {
    for (const k of ["enabled", "show_history", "show_suggestions"] as const) {
      const c = good(); c[k] = 1 as never;
      expect(validateSearchEntryClaim(c).ok).toBe(false);
    }
    const c = good(); c.modes[0].available = false;
    expect(validateSearchEntryClaim(c).defects)
      .toContain("semantic-entry-unavailable");
    const d = good(); d.modes[1].available = "yes" as never;
    expect(validateSearchEntryClaim(d).ok).toBe(false);
  });

  it("primary mode / scope / domestic engines pinned", () => {
    const a = good(); a.primary_mode = "keyword";
    expect(validateSearchEntryClaim(a).defects)
      .toContain("primary-mode-not-semantic");
    const b = good(); b.scope = "domestic";
    expect(validateSearchEntryClaim(b).defects)
      .toContain("scope-not-international-only");
    const c = good(); c.domestic_engines = true;
    expect(validateSearchEntryClaim(c).defects)
      .toContain("domestic-engines-claimed");
    const d = good(); d.domestic_engines = 0 as never;
    expect(validateSearchEntryClaim(d).ok).toBe(false);
  });

  it("hidden history must carry zero history count", () => {
    const c = good();
    c.show_history = false;
    c.history_count = 5;
    expect(validateSearchEntryClaim(c).defects)
      .toContain("history-count-while-hidden");
    c.history_count = 0;
    expect(validateSearchEntryClaim(c).ok).toBe(true);
    expect(searchEntrySummary(c)).not.toContain("带历史");
  });

  it("facade/accepted/purchasable/price claimed rejected", () => {
    const a = good(); a.facade_ready = true;
    expect(validateSearchEntryClaim(a).ok).toBe(false);
    const b = good(); b.accepted = true;
    expect(validateSearchEntryClaim(b).ok).toBe(false);
    const c = good(); c.purchasable = true;
    expect(validateSearchEntryClaim(c).ok).toBe(false);
    const d = good(); d.price = 0;
    expect(validateSearchEntryClaim(d).ok).toBe(false);
  });

  it("missing/extra/homoglyph/zero-width/fullwidth keys rejected", () => {
    const a = good() as unknown as Record<string, unknown>;
    delete a.scope;
    expect(validateSearchEntryClaim(a).ok).toBe(false);
    const b = { ...good(), extra: 1 };
    expect(validateSearchEntryClaim(b).ok).toBe(false);
    // Cyrillic т in "resulт_count", ԁ in "ԁomestic_engines"
    const c = { ...good(), "resulт_count": 0 };
    expect(validateSearchEntryClaim(c).ok).toBe(false);
    const d = { ...good(), "ԁomestic_engines": false };
    expect(validateSearchEntryClaim(d).ok).toBe(false);
    const e = { ...good(), "sco​pe": "international-only" };
    expect(validateSearchEntryClaim(e).ok).toBe(false);
    const f = { ...good(), "ｓcope": "international-only" };
    expect(validateSearchEntryClaim(f).ok).toBe(false);
    const g = good();
    (g.modes[0] as unknown as Record<string, unknown>).extra = 1;
    expect(validateSearchEntryClaim(g).ok).toBe(false);
  });

  it("mode order/labels/count pinned", () => {
    const a = good();
    [a.modes[0], a.modes[1]] = [a.modes[1], a.modes[0]];
    expect(validateSearchEntryClaim(a).ok).toBe(false);
    const b = good(); b.modes[0].label_zh = "搜索";
    expect(validateSearchEntryClaim(b).ok).toBe(false);
    const c = good(); c.modes = c.modes.slice(0, 2);
    expect(validateSearchEntryClaim(c).defects).toContain("modes-not-three");
  });

  it("non-object fail-closed, disabled empty layout/summary", () => {
    for (const bad of [null, 42, "x", [], undefined]) {
      expect(validateSearchEntryClaim(bad).ok).toBe(false);
      expect(searchEntryLayout(bad)).toEqual([]);
      expect(searchEntrySummary(bad)).toBe("");
    }
    const c = good(); c.enabled = false;
    expect(validateSearchEntryClaim(c).ok).toBe(true);
    expect(searchEntryLayout(c)).toEqual([]);
    expect(searchEntrySummary(c)).toBe("");
  });

  it("plan strict opts and reducedMotion", () => {
    const p = planCockpitSearchEntry({ columns: 3, queryMaxLen: 128 });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.layout).toEqual([["semantic", "keyword", "hybrid"]]);
      expect(p.price).toBeNull();
      expect(p.purchasable).toBe(false);
    }
    expect(planCockpitSearchEntry({ queryMaxLen: 9999 }).ok).toBe(false);
    expect(planCockpitSearchEntry({ showHistory: 1 as never }).ok)
      .toBe(false);
    expect(planCockpitSearchEntry(
      { bogus: 1 } as never).ok).toBe(false);
    expect(planCockpitSearchEntry(
      { "columтns": 2 } as never).ok).toBe(false);
    const r = planCockpitSearchEntry({ reducedMotion: true });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.layout).toEqual([]);
  });
});
