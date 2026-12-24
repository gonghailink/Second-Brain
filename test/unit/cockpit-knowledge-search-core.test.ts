import { describe, expect, it } from "vitest";
import {
  currentKnowledgeSearchClaim,
  knowledgeSearchLayout,
  knowledgeSearchSummary,
  planCockpitKnowledgeSearch,
  validateKnowledgeSearchClaim,
} from "../../src/lib/cockpit-knowledge-search-core";

const good = () => structuredClone(currentKnowledgeSearchClaim());

describe("cockpit-knowledge-search-core strict validation", () => {
  it("current claim passes, layout and summary labelled example", () => {
    expect(validateKnowledgeSearchClaim(good()).ok).toBe(true);
    expect(knowledgeSearchLayout(good())).toEqual(
      [["knowledge-nodes"], ["knowledge-links"]]);
    expect(knowledgeSearchSummary(good())).toContain("知识节点");
    expect(knowledgeSearchSummary(good())).toContain("示例节点 0");
    expect(knowledgeSearchSummary(good())).toContain("暂无结果");
  });

  it("boundary counts/columns pass", () => {
    const c = good();
    c.node_count = 999999;
    c.link_count = 999999;
    c.result_count = 99999;
    c.query_max_len = 512;
    c.columns = 2;
    c.sections[0].badge_count = 999;
    expect(validateKnowledgeSearchClaim(c).ok).toBe(true);
    expect(knowledgeSearchLayout(c)).toEqual(
      [["knowledge-nodes", "knowledge-links"]]);
    const lo = good();
    lo.query_max_len = 1;
    expect(validateKnowledgeSearchClaim(lo).ok).toBe(true);
  });

  it("out-of-range / non-integer / non-finite numbers rejected", () => {
    for (const bad of [-1, 1000000, 1.5, "1284", true, null,
      Number.NaN, Number.POSITIVE_INFINITY]) {
      const c = good(); c.node_count = bad as never;
      expect(validateKnowledgeSearchClaim(c).ok).toBe(false);
    }
    for (const bad of [-1, 100000, 2.5, "10", false]) {
      const c = good(); c.result_count = bad as never;
      expect(validateKnowledgeSearchClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 3, 1.5, "1", null]) {
      const c = good(); c.columns = bad as never;
      expect(validateKnowledgeSearchClaim(c).ok).toBe(false);
    }
  });

  it("non-boolean switches and locked active section rejected", () => {
    for (const k of ["enabled", "example_data",
      "show_example_label", "show_sources"] as const) {
      const c = good(); c[k] = 1 as never;
      expect(validateKnowledgeSearchClaim(c).ok).toBe(false);
    }
    const locked = good();
    locked.active_section = "knowledge-graph";
    expect(validateKnowledgeSearchClaim(locked).defects)
      .toContain("active-section-locked");
    const unknown = good();
    unknown.active_section = "Knowledge-Nodes";
    expect(validateKnowledgeSearchClaim(unknown).ok).toBe(false);
    const links = good();
    links.active_section = "knowledge-links";
    expect(validateKnowledgeSearchClaim(links).ok).toBe(true);
  });

  it("example source/label pinned, links need nodes, disabled results", () => {
    const real = good(); real.data_source = "real-brain";
    expect(validateKnowledgeSearchClaim(real).defects)
      .toContain("data-source-not-example");
    const unlabelled = good(); unlabelled.example_data = false;
    expect(validateKnowledgeSearchClaim(unlabelled).ok).toBe(false);
    const hidden = good(); hidden.show_example_label = false;
    expect(validateKnowledgeSearchClaim(hidden).defects)
      .toContain("example-label-hidden");
    const orphan = good(); orphan.link_count = 3517;
    expect(validateKnowledgeSearchClaim(orphan).defects)
      .toContain("links-without-nodes");
    const off = good();
    off.enabled = false; off.result_count = 1;
    expect(validateKnowledgeSearchClaim(off).ok).toBe(false);
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    for (const [k, v] of [["facade_ready", true], ["accepted", true],
      ["purchasable", true], ["price", 0], ["price", 9.9]] as const) {
      const c = good(); c[k] = v as never;
      expect(validateKnowledgeSearchClaim(c).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys rejected", () => {
    const missing = good() as unknown as Record<string, unknown>;
    delete missing.node_count;
    expect(validateKnowledgeSearchClaim(missing).ok).toBe(false);
    const extra = { ...good(), extra_key: 1 };
    expect(validateKnowledgeSearchClaim(extra).ok).toBe(false);
    // Cyrillic т in "facade_ready" has no t; use accepted with Cyrillic а.
    const homo = { ...good(), ["аccepted"]: false };
    expect(validateKnowledgeSearchClaim(homo).ok).toBe(false);
    const zw = { ...good(), ["node_count​"]: 0 };
    expect(validateKnowledgeSearchClaim(zw).ok).toBe(false);
    const fw = { ...good(), ["ｎode_count"]: 0 };
    expect(validateKnowledgeSearchClaim(fw).ok).toBe(false);
    const sym = { ...good(), [Symbol("x")]: 1 };
    expect(validateKnowledgeSearchClaim(sym).ok).toBe(false);
    const entryBad = good();
    (entryBad.sections[0] as unknown as Record<string, unknown>)["lоcked"] = false;
    expect(validateKnowledgeSearchClaim(entryBad).ok).toBe(false);
  });

  it("section order/labels/count pinned", () => {
    const swapped = good();
    [swapped.sections[0], swapped.sections[1]] =
      [swapped.sections[1], swapped.sections[0]];
    expect(validateKnowledgeSearchClaim(swapped).ok).toBe(false);
    const relabel = good();
    relabel.sections[0].label_zh = "节点";
    expect(validateKnowledgeSearchClaim(relabel).ok).toBe(false);
    const short = good();
    short.sections = short.sections.slice(0, 3);
    expect(validateKnowledgeSearchClaim(short).ok).toBe(false);
  });

  it("non-object fail-closed, disabled empty layout/summary", () => {
    for (const bad of [null, 42, "x", [], true]) {
      expect(validateKnowledgeSearchClaim(bad).ok).toBe(false);
    }
    const off = good(); off.enabled = false;
    expect(validateKnowledgeSearchClaim(off).ok).toBe(true);
    expect(knowledgeSearchLayout(off)).toEqual([]);
    expect(knowledgeSearchSummary(off)).toBe("");
    expect(knowledgeSearchLayout(null)).toEqual([]);
    expect(knowledgeSearchSummary("x")).toBe("");
  });

  it("plan strict opts and reducedMotion", () => {
    const p = planCockpitKnowledgeSearch(
      { nodeCount: 1284, linkCount: 3517, columns: 2 });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.summary_zh).toContain("示例节点 1284");
      expect(p.price).toBeNull();
      expect(p.purchasable).toBe(false);
    }
    expect(planCockpitKnowledgeSearch(
      { linkCount: 5 }).ok).toBe(false);
    expect(planCockpitKnowledgeSearch(
      { nodeCount: -1 }).ok).toBe(false);
    expect(planCockpitKnowledgeSearch(
      { bogus: 1 } as never).ok).toBe(false);
    expect(planCockpitKnowledgeSearch(
      { showSources: 1 } as never).ok).toBe(false);
    const still = planCockpitKnowledgeSearch({ reducedMotion: true });
    expect(still.ok).toBe(true);
    if (still.ok) expect(still.layout).toEqual([]);
  });
});
