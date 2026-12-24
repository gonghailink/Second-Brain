import { describe, expect, it } from "vitest";
import {
  currentSourceTraceClaim,
  planCockpitSourceTrace,
  sourceTraceLayout,
  sourceTraceSummary,
  validateSourceTraceClaim,
} from "../../src/lib/cockpit-source-trace-core";

const good = () => structuredClone(currentSourceTraceClaim());

describe("cockpit-source-trace-core strict validation", () => {
  it("current claim passes, layout and summary labelled pending", () => {
    expect(validateSourceTraceClaim(good()).ok).toBe(true);
    expect(sourceTraceLayout(good())).toEqual(
      [["original-source"], ["official-bite"]]);
    expect(sourceTraceSummary(good())).toContain("原文出处");
    expect(sourceTraceSummary(good())).toContain("暂无来源");
    expect(sourceTraceSummary(good())).toContain("判定待补");
  });

  it("boundary counts/depth/columns pass", () => {
    const c = good();
    c.source_count = 99999;
    c.verified_count = 99999;
    c.pending_count = 0;
    c.citation_count = 999999;
    c.max_depth = 10;
    c.columns = 2;
    c.sections[0].badge_count = 999;
    expect(validateSourceTraceClaim(c).ok).toBe(true);
    expect(sourceTraceLayout(c)).toEqual(
      [["original-source", "official-bite"]]);
    expect(sourceTraceSummary(c)).toContain("示例来源 99999");
    const lo = good();
    lo.max_depth = 1;
    expect(validateSourceTraceClaim(lo).ok).toBe(true);
  });

  it("out-of-range / non-integer / non-finite numbers rejected", () => {
    for (const bad of [-1, 100000, 1.5, "10", true, null,
      Number.NaN, Number.POSITIVE_INFINITY]) {
      const c = good(); c.source_count = bad as never;
      expect(validateSourceTraceClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 11, 2.5, "3", false]) {
      const c = good(); c.max_depth = bad as never;
      expect(validateSourceTraceClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 3, 1.5, "1", null]) {
      const c = good(); c.columns = bad as never;
      expect(validateSourceTraceClaim(c).ok).toBe(false);
    }
  });

  it("non-boolean switches and locked active section rejected", () => {
    for (const k of ["enabled", "example_data", "show_example_label",
      "show_timestamps", "official_bite_required"] as const) {
      const c = good(); c[k] = 1 as never;
      expect(validateSourceTraceClaim(c).ok).toBe(false);
    }
    const locked = good();
    locked.active_section = "citation-chain";
    expect(validateSourceTraceClaim(locked).defects)
      .toContain("active-section-locked");
    const unknown = good();
    unknown.active_section = "Original-Source";
    expect(validateSourceTraceClaim(unknown).ok).toBe(false);
    const bite = good();
    bite.active_section = "official-bite";
    expect(validateSourceTraceClaim(bite).ok).toBe(true);
  });

  it("example/official/judgment pinned, counts reconcile", () => {
    const real = good(); real.data_source = "real-brain";
    expect(validateSourceTraceClaim(real).defects)
      .toContain("data-source-not-example");
    const hidden = good(); hidden.show_example_label = false;
    expect(validateSourceTraceClaim(hidden).defects)
      .toContain("example-label-hidden");
    const noBite = good(); noBite.official_bite_required = false;
    expect(validateSourceTraceClaim(noBite).defects)
      .toContain("official-bite-not-required");
    const judged = good(); judged.judgment = "pass";
    expect(validateSourceTraceClaim(judged).defects)
      .toContain("judgment-not-pending");
    const mismatch = good();
    mismatch.source_count = 10;
    mismatch.verified_count = 3;
    mismatch.pending_count = 3;
    expect(validateSourceTraceClaim(mismatch).defects)
      .toContain("verified-plus-pending-mismatch");
    const orphan = good(); orphan.citation_count = 5;
    expect(validateSourceTraceClaim(orphan).defects)
      .toContain("citations-without-sources");
    const off = good();
    off.enabled = false;
    off.source_count = 1; off.pending_count = 1;
    expect(validateSourceTraceClaim(off).ok).toBe(false);
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    for (const [k, v] of [["facade_ready", true], ["accepted", true],
      ["purchasable", true], ["price", 0], ["price", 9.9]] as const) {
      const c = good(); c[k] = v as never;
      expect(validateSourceTraceClaim(c).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys rejected", () => {
    const missing = good() as unknown as Record<string, unknown>;
    delete missing.source_count;
    expect(validateSourceTraceClaim(missing).ok).toBe(false);
    const extra = { ...good(), extra_key: 1 };
    expect(validateSourceTraceClaim(extra).ok).toBe(false);
    const homo = { ...good(), ["аccepted"]: false };
    expect(validateSourceTraceClaim(homo).ok).toBe(false);
    const zw = { ...good(), ["source_count​"]: 0 };
    expect(validateSourceTraceClaim(zw).ok).toBe(false);
    const fw = { ...good(), ["ｓource_count"]: 0 };
    expect(validateSourceTraceClaim(fw).ok).toBe(false);
    const sym = { ...good(), [Symbol("x")]: 1 };
    expect(validateSourceTraceClaim(sym).ok).toBe(false);
    const entryBad = good();
    (entryBad.sections[0] as unknown as Record<string, unknown>)["lоcked"] = false;
    expect(validateSourceTraceClaim(entryBad).ok).toBe(false);
  });

  it("section order/labels/count pinned", () => {
    const swapped = good();
    [swapped.sections[0], swapped.sections[1]] =
      [swapped.sections[1], swapped.sections[0]];
    expect(validateSourceTraceClaim(swapped).ok).toBe(false);
    const relabel = good();
    relabel.sections[1].label_zh = "官方";
    expect(validateSourceTraceClaim(relabel).ok).toBe(false);
    const short = good();
    short.sections = short.sections.slice(0, 3);
    expect(validateSourceTraceClaim(short).ok).toBe(false);
  });

  it("non-object fail-closed, disabled empty layout/summary", () => {
    for (const bad of [null, 42, "x", [], true]) {
      expect(validateSourceTraceClaim(bad).ok).toBe(false);
    }
    const off = good(); off.enabled = false;
    expect(validateSourceTraceClaim(off).ok).toBe(true);
    expect(sourceTraceLayout(off)).toEqual([]);
    expect(sourceTraceSummary(off)).toBe("");
    expect(sourceTraceLayout(null)).toEqual([]);
    expect(sourceTraceSummary("x")).toBe("");
  });

  it("plan strict opts, pending recomputed, reducedMotion", () => {
    const p = planCockpitSourceTrace(
      { sourceCount: 10, verifiedCount: 4, citationCount: 25, columns: 2 });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.claim.pending_count).toBe(6);
      expect(p.summary_zh).toContain("待补 6");
      expect(p.price).toBeNull();
      expect(p.purchasable).toBe(false);
    }
    expect(planCockpitSourceTrace(
      { sourceCount: 2, verifiedCount: 5 }).ok).toBe(false);
    expect(planCockpitSourceTrace(
      { citationCount: 5 }).ok).toBe(false);
    expect(planCockpitSourceTrace(
      { bogus: 1 } as never).ok).toBe(false);
    expect(planCockpitSourceTrace(
      { reducedMotion: 1 } as never).ok).toBe(false);
    const still = planCockpitSourceTrace(
      { sourceCount: 10, reducedMotion: true });
    expect(still.ok).toBe(true);
    if (still.ok) {
      expect(still.layout).toEqual([]);
      expect(still.claim.source_count).toBe(0);
    }
  });
});
