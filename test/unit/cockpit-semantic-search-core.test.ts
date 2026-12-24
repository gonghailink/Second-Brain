import { describe, expect, it } from "vitest";
import {
  currentSemanticSearchClaim,
  planCockpitSemanticSearch,
  semanticSearchLayout,
  semanticSearchSummary,
  validateSemanticSearchClaim,
} from "../../src/lib/cockpit-semantic-search-core";

const good = () => structuredClone(currentSemanticSearchClaim());

describe("cockpit-semantic-search-core strict validation", () => {
  it("current claim passes, layout and summary", () => {
    expect(validateSemanticSearchClaim(good()).ok).toBe(true);
    expect(semanticSearchLayout(good())).toEqual(
      [["semantic-understanding"], ["cross-language"]]);
    expect(semanticSearchSummary(good())).toContain("语义理解");
    expect(semanticSearchSummary(good())).toContain("覆盖 0/68");
    expect(semanticSearchSummary(good())).toContain("暂无结果");
  });

  it("boundary threshold/top-k/counts/columns pass", () => {
    const c = good();
    c.threshold = 1;
    c.top_k = 50;
    c.result_count = 99999;
    c.covered_categories = 68;
    c.query_max_len = 512;
    c.columns = 2;
    c.sections[0].badge_count = 999;
    expect(validateSemanticSearchClaim(c).ok).toBe(true);
    expect(semanticSearchLayout(c)).toEqual(
      [["semantic-understanding", "cross-language"]]);
    const lo = good();
    lo.threshold = 0;
    lo.top_k = 1;
    lo.query_max_len = 1;
    expect(validateSemanticSearchClaim(lo).ok).toBe(true);
  });

  it("out-of-range / non-integer / non-finite numbers rejected", () => {
    for (const bad of [-0.1, 1.1, Number.NaN, Number.POSITIVE_INFINITY,
      "0.4", true, null]) {
      const c = good(); c.threshold = bad as never;
      expect(validateSemanticSearchClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 51, 2.5, "10", false]) {
      const c = good(); c.top_k = bad as never;
      expect(validateSemanticSearchClaim(c).ok).toBe(false);
    }
    for (const bad of [-1, 69, 0.5, "3", true]) {
      const c = good(); c.covered_categories = bad as never;
      expect(validateSemanticSearchClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 3, 1.5, "1", null]) {
      const c = good(); c.columns = bad as never;
      expect(validateSemanticSearchClaim(c).ok).toBe(false);
    }
  });

  it("non-boolean switches and locked active section rejected", () => {
    for (const k of ["enabled", "show_sources", "show_scores"] as const) {
      const c = good(); c[k] = 1 as never;
      expect(validateSemanticSearchClaim(c).ok).toBe(false);
    }
    const locked = good();
    locked.active_section = "catalog-card";
    expect(validateSemanticSearchClaim(locked).defects)
      .toContain("active-section-locked");
    const unknown = good();
    unknown.active_section = "Semantic-Understanding";
    expect(validateSemanticSearchClaim(unknown).ok).toBe(false);
    const cross = good();
    cross.active_section = "cross-language";
    expect(validateSemanticSearchClaim(cross).ok).toBe(true);
  });

  it("scope/domestic/total/winner pinned, disabled results rejected", () => {
    const scope = good(); scope.scope = "domestic";
    expect(validateSemanticSearchClaim(scope).ok).toBe(false);
    const domestic = good(); domestic.domestic_engines = true;
    expect(validateSemanticSearchClaim(domestic).defects)
      .toContain("domestic-engines-claimed");
    const total = good(); total.total_categories = 89;
    expect(validateSemanticSearchClaim(total).ok).toBe(false);
    const winner = good(); winner.winner = "bge" as never;
    expect(validateSemanticSearchClaim(winner).defects)
      .toContain("winner-claimed");
    const off = good();
    off.enabled = false;
    off.result_count = 5;
    expect(validateSemanticSearchClaim(off).defects)
      .toContain("result-count-while-disabled");
  });

  it("facade/accepted/purchasable/price claims rejected", () => {
    const a = good(); a.facade_ready = true;
    expect(validateSemanticSearchClaim(a).ok).toBe(false);
    const b = good(); b.accepted = true;
    expect(validateSemanticSearchClaim(b).ok).toBe(false);
    const c = good(); c.purchasable = true;
    expect(validateSemanticSearchClaim(c).ok).toBe(false);
    const d = good(); d.price = 0 as never;
    expect(validateSemanticSearchClaim(d).ok).toBe(false);
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys rejected", () => {
    const missing = good() as unknown as Record<string, unknown>;
    delete missing.threshold;
    expect(validateSemanticSearchClaim(missing).ok).toBe(false);
    const extra = { ...good(), extra_key: 1 };
    expect(validateSemanticSearchClaim(extra).ok).toBe(false);
    // Cyrillic т (U+0442) in place of t in "threshold".
    const homo = good() as unknown as Record<string, unknown>;
    homo["thresholт"] = homo.threshold;
    delete homo.threshold;
    expect(validateSemanticSearchClaim(homo).ok).toBe(false);
    // Cyrillic ԁ (U+0501) in place of d in "enabled".
    const homo2 = good() as unknown as Record<string, unknown>;
    homo2["enableԁ"] = homo2.enabled;
    delete homo2.enabled;
    expect(validateSemanticSearchClaim(homo2).ok).toBe(false);
    const zw = good() as unknown as Record<string, unknown>;
    zw["thres​hold"] = zw.threshold;
    delete zw.threshold;
    expect(validateSemanticSearchClaim(zw).ok).toBe(false);
    const fw = good() as unknown as Record<string, unknown>;
    fw["ｔhreshold"] = fw.threshold;
    delete fw.threshold;
    expect(validateSemanticSearchClaim(fw).ok).toBe(false);
    const sym = good() as unknown as Record<PropertyKey, unknown>;
    sym[Symbol("ghost")] = 1;
    expect(validateSemanticSearchClaim(sym).ok).toBe(false);
  });

  it("section order/labels/count pinned", () => {
    const swapped = good();
    [swapped.sections[0], swapped.sections[1]] =
      [swapped.sections[1], swapped.sections[0]];
    expect(validateSemanticSearchClaim(swapped).ok).toBe(false);
    const label = good();
    label.sections[2].label_zh = "目录";
    expect(validateSemanticSearchClaim(label).ok).toBe(false);
    const short = good();
    short.sections = short.sections.slice(0, 3);
    expect(validateSemanticSearchClaim(short).ok).toBe(false);
    const badge = good();
    badge.sections[0].badge_count = 1000;
    expect(validateSemanticSearchClaim(badge).ok).toBe(false);
  });

  it("non-object fail-closed, disabled empty layout/summary", () => {
    for (const bad of [null, 42, "x", [], undefined]) {
      expect(validateSemanticSearchClaim(bad).ok).toBe(false);
      expect(semanticSearchLayout(bad)).toEqual([]);
      expect(semanticSearchSummary(bad)).toBe("");
    }
    const off = good();
    off.enabled = false;
    expect(validateSemanticSearchClaim(off).ok).toBe(true);
    expect(semanticSearchLayout(off)).toEqual([]);
    expect(semanticSearchSummary(off)).toBe("");
  });

  it("plan strict opts and reducedMotion", () => {
    const p = planCockpitSemanticSearch({ threshold: 0.5, topK: 20 });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.claim.threshold).toBe(0.5);
      expect(p.price).toBeNull();
      expect(p.facade_ready).toBe(false);
    }
    expect(planCockpitSemanticSearch({ threshold: 2 }).ok).toBe(false);
    expect(planCockpitSemanticSearch({ topK: "5" as never }).ok)
      .toBe(false);
    expect(planCockpitSemanticSearch({ showSources: 1 as never }).ok)
      .toBe(false);
    expect(planCockpitSemanticSearch(
      { bogus: 1 } as never).ok).toBe(false);
    const still = planCockpitSemanticSearch({ reducedMotion: true });
    expect(still.ok).toBe(true);
    if (still.ok) {
      expect(still.claim.enabled).toBe(false);
      expect(still.layout).toEqual([]);
    }
  });
});
