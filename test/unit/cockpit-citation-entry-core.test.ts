import { describe, expect, it } from "vitest";
import {
  citationEntryLayout,
  citationEntrySummary,
  currentCitationEntryClaim,
  planCockpitCitationEntry,
  validateCitationEntryClaim,
} from "../../src/lib/cockpit-citation-entry-core";

const good = () => structuredClone(currentCitationEntryClaim());

describe("cockpit-citation-entry-core strict validation", () => {
  it("current claim passes, layout and summary labelled pending", () => {
    expect(validateCitationEntryClaim(good()).ok).toBe(true);
    expect(citationEntryLayout(good())).toEqual(
      [["citation-list"], ["citation-detail"], ["locator"]]);
    expect(citationEntrySummary(good())).toContain("引用列表");
    expect(citationEntrySummary(good())).toContain("暂无引用");
    expect(citationEntrySummary(good())).toContain("判定待补");
  });

  it("boundary counts/styles/columns pass", () => {
    for (const style of ["numeric", "author-date", "footnote"]) {
      const c = good(); c.citation_style = style;
      expect(validateCitationEntryClaim(c).ok).toBe(true);
    }
    const c = good();
    c.citation_count = 999900;
    c.verified_count = 999900;
    c.pending_count = 0;
    c.source_count = 9999;
    c.max_citations_per_source = 100;
    c.columns = 2;
    c.sections[0].badge_count = 999;
    expect(validateCitationEntryClaim(c).ok).toBe(true);
    expect(citationEntryLayout(c)).toEqual(
      [["citation-list", "citation-detail"], ["locator"]]);
    expect(citationEntrySummary(c)).toContain("示例引用 999900");
    const lo = good();
    lo.max_citations_per_source = 1;
    expect(validateCitationEntryClaim(lo).ok).toBe(true);
  });

  it("out-of-range / non-integer / non-finite numbers rejected", () => {
    for (const bad of [-1, 1000000, 1.5, "10", true, null,
      Number.NaN, Number.POSITIVE_INFINITY]) {
      const c = good(); c.citation_count = bad as never;
      expect(validateCitationEntryClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 101, 2.5, "10", false]) {
      const c = good(); c.max_citations_per_source = bad as never;
      expect(validateCitationEntryClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 3, 1.5, "1", null]) {
      const c = good(); c.columns = bad as never;
      expect(validateCitationEntryClaim(c).ok).toBe(false);
    }
    const style = good(); style.citation_style = "Numeric";
    expect(validateCitationEntryClaim(style).ok).toBe(false);
  });

  it("non-boolean switches, locked active and open export rejected", () => {
    for (const k of ["enabled", "example_data", "show_example_label",
      "show_locators", "locator_required",
      "official_bite_required"] as const) {
      const c = good(); c[k] = 1 as never;
      expect(validateCitationEntryClaim(c).ok).toBe(false);
    }
    const locked = good();
    locked.active_section = "export";
    expect(validateCitationEntryClaim(locked).defects)
      .toContain("active-section-locked");
    const open = good();
    open.sections[3].locked = false;
    expect(validateCitationEntryClaim(open).defects)
      .toContain("export-not-locked");
    const unknown = good();
    unknown.active_section = "Citation-List";
    expect(validateCitationEntryClaim(unknown).ok).toBe(false);
    const locator = good();
    locator.active_section = "locator";
    expect(validateCitationEntryClaim(locator).ok).toBe(true);
  });

  it("example/locator/official/judgment pinned, counts reconcile", () => {
    const real = good(); real.data_source = "real-brain";
    expect(validateCitationEntryClaim(real).defects)
      .toContain("data-source-not-example");
    const hidden = good(); hidden.show_example_label = false;
    expect(validateCitationEntryClaim(hidden).defects)
      .toContain("example-label-hidden");
    const noLocator = good(); noLocator.locator_required = false;
    expect(validateCitationEntryClaim(noLocator).defects)
      .toContain("locator-not-required");
    const noBite = good(); noBite.official_bite_required = false;
    expect(validateCitationEntryClaim(noBite).defects)
      .toContain("official-bite-not-required");
    const judged = good(); judged.judgment = "pass";
    expect(validateCitationEntryClaim(judged).defects)
      .toContain("judgment-not-pending");
    const mismatch = good();
    mismatch.citation_count = 10;
    mismatch.verified_count = 3;
    mismatch.pending_count = 3;
    mismatch.source_count = 2;
    expect(validateCitationEntryClaim(mismatch).defects)
      .toContain("verified-plus-pending-mismatch");
    const orphan = good();
    orphan.citation_count = 5; orphan.pending_count = 5;
    expect(validateCitationEntryClaim(orphan).defects)
      .toContain("citations-without-sources");
    const excessSources = good(); excessSources.source_count = 1;
    expect(validateCitationEntryClaim(excessSources).defects)
      .toContain("sources-exceed-citations");
    const overCap = good();
    overCap.citation_count = 11; overCap.pending_count = 11;
    overCap.source_count = 1;
    expect(validateCitationEntryClaim(overCap).defects)
      .toContain("citations-exceed-per-source-cap");
    const hiddenLocators = good();
    hiddenLocators.citation_count = 1; hiddenLocators.pending_count = 1;
    hiddenLocators.source_count = 1;
    hiddenLocators.show_locators = false;
    expect(validateCitationEntryClaim(hiddenLocators).defects)
      .toContain("locators-hidden-with-citations");
    const off = good();
    off.enabled = false;
    off.citation_count = 1; off.pending_count = 1; off.source_count = 1;
    expect(validateCitationEntryClaim(off).ok).toBe(false);
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    for (const [k, v] of [["facade_ready", true], ["accepted", true],
      ["purchasable", true], ["price", 0], ["price", 9.9]] as const) {
      const c = good(); c[k] = v as never;
      expect(validateCitationEntryClaim(c).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys rejected", () => {
    const missing = good() as unknown as Record<string, unknown>;
    delete missing.citation_count;
    expect(validateCitationEntryClaim(missing).ok).toBe(false);
    const extra = { ...good(), extra_key: 1 };
    expect(validateCitationEntryClaim(extra).ok).toBe(false);
    const homo = { ...good(), ["аccepted"]: false };
    expect(validateCitationEntryClaim(homo).ok).toBe(false);
    const homoT = { ...good(), ["citaтion_count"]: 0 };
    expect(validateCitationEntryClaim(homoT).ok).toBe(false);
    const zw = { ...good(), ["citation_count​"]: 0 };
    expect(validateCitationEntryClaim(zw).ok).toBe(false);
    const fw = { ...good(), ["ｃitation_count"]: 0 };
    expect(validateCitationEntryClaim(fw).ok).toBe(false);
    const sym = { ...good(), [Symbol("x")]: 1 };
    expect(validateCitationEntryClaim(sym).ok).toBe(false);
    const entryBad = good();
    (entryBad.sections[0] as unknown as Record<string, unknown>)["lоcked"] = false;
    expect(validateCitationEntryClaim(entryBad).ok).toBe(false);
  });

  it("section order/labels/count pinned", () => {
    const swapped = good();
    [swapped.sections[0], swapped.sections[1]] =
      [swapped.sections[1], swapped.sections[0]];
    expect(validateCitationEntryClaim(swapped).ok).toBe(false);
    const relabel = good();
    relabel.sections[2].label_zh = "定位";
    expect(validateCitationEntryClaim(relabel).ok).toBe(false);
    const short = good();
    short.sections = short.sections.slice(0, 3);
    expect(validateCitationEntryClaim(short).ok).toBe(false);
  });

  it("non-object fail-closed, disabled empty layout/summary", () => {
    for (const bad of [null, 42, "x", [], true]) {
      expect(validateCitationEntryClaim(bad).ok).toBe(false);
    }
    const off = good(); off.enabled = false;
    expect(validateCitationEntryClaim(off).ok).toBe(true);
    expect(citationEntryLayout(off)).toEqual([]);
    expect(citationEntrySummary(off)).toBe("");
    expect(citationEntryLayout(null)).toEqual([]);
    expect(citationEntrySummary("x")).toBe("");
  });

  it("plan strict opts, pending recomputed, reducedMotion", () => {
    const p = planCockpitCitationEntry({
      citationCount: 25, verifiedCount: 10, sourceCount: 3,
      citationStyle: "footnote", columns: 2,
    });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.claim.pending_count).toBe(15);
      expect(p.summary_zh).toContain("待补 15");
      expect(p.price).toBeNull();
      expect(p.purchasable).toBe(false);
    }
    expect(planCockpitCitationEntry(
      { citationCount: 2, verifiedCount: 5, sourceCount: 1 }).ok)
      .toBe(false);
    expect(planCockpitCitationEntry({ citationCount: 5 }).ok).toBe(false);
    expect(planCockpitCitationEntry(
      { citationCount: 11, sourceCount: 1 }).ok).toBe(false);
    expect(planCockpitCitationEntry(
      { bogus: 1 } as never).ok).toBe(false);
    expect(planCockpitCitationEntry(
      { reducedMotion: 1 } as never).ok).toBe(false);
    const still = planCockpitCitationEntry(
      { citationCount: 10, sourceCount: 1, reducedMotion: true });
    expect(still.ok).toBe(true);
    if (still.ok) {
      expect(still.layout).toEqual([]);
      expect(still.claim.citation_count).toBe(0);
      expect(still.claim.source_count).toBe(0);
    }
  });
});
