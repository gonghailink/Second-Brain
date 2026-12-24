import { describe, expect, it } from "vitest";
import {
  currentDocCreationClaim,
  docCreationLayout,
  docCreationSummary,
  planCockpitDocCreation,
  validateDocCreationClaim,
} from "../../src/lib/cockpit-doc-creation-core";

const base = () => structuredClone(currentDocCreationClaim()) as any;

describe("cockpit-doc-creation-core", () => {
  it("current claim ok, layout desktop, empty summary", () => {
    const c = currentDocCreationClaim();
    expect(validateDocCreationClaim(c).ok).toBe(true);
    expect(docCreationLayout(c)).toEqual([
      ["markdown"], ["rich-text"], ["plain-text"], ["pdf-export"],
    ]);
    expect(docCreationSummary(c)).toBe("文档创作 · 暂无文档");
    expect(c.video_creation).toBe(false);
    expect(c.price).toBeNull();
  });

  it("mobile two columns, hide locked, counts summary", () => {
    const c = base();
    c.columns = 2; c.show_locked = false;
    c.document_count = 3; c.draft_count = 1; c.word_count = 1200;
    expect(validateDocCreationClaim(c).ok).toBe(true);
    expect(docCreationLayout(c)).toEqual([
      ["markdown", "rich-text"], ["plain-text"],
    ]);
    expect(docCreationSummary(c)).toContain("3篇");
  });

  it("boundaries ok, out-of-range/non-integer/non-finite rejected", () => {
    const c = base();
    c.columns = 2; c.autosave_interval_s = 5;
    c.document_count = 99999; c.draft_count = 9999;
    c.word_count = 9999999;
    expect(validateDocCreationClaim(c).ok).toBe(true);
    for (const [k, v] of [
      ["columns", 0], ["columns", 3], ["columns", 1.5],
      ["document_count", -1], ["document_count", 100000],
      ["draft_count", 10000], ["word_count", -1],
      ["autosave_interval_s", 4], ["autosave_interval_s", 301],
      ["autosave_interval_s", Number.NaN],
      ["word_count", Number.POSITIVE_INFINITY],
    ] as const) {
      const bad = base(); bad[k] = v;
      expect(validateDocCreationClaim(bad).ok, `${k}=${v}`).toBe(false);
    }
    const badge = base(); badge.formats[0].badge_count = 1000;
    expect(validateDocCreationClaim(badge).ok).toBe(false);
  });

  it("impostor numbers and non-booleans rejected", () => {
    for (const [k, v] of [
      ["document_count", "3"], ["columns", true],
      ["enabled", 1], ["show_locked", "true"],
      ["autosave", 0], ["video_playback", "yes"],
    ] as const) {
      const bad = base(); bad[k] = v;
      expect(validateDocCreationClaim(bad).ok, k).toBe(false);
    }
    const bad = base(); bad.formats[1].locked = 0;
    expect(validateDocCreationClaim(bad).ok).toBe(false);
  });

  it("drafts/words count pairing and locked active format", () => {
    const a = base(); a.document_count = 1; a.draft_count = 2;
    expect(validateDocCreationClaim(a).defects)
      .toContain("drafts-exceed-documents");
    const b = base(); b.word_count = 10;
    expect(validateDocCreationClaim(b).defects)
      .toContain("words-without-documents");
    const c = base(); c.active_format = "pdf-export";
    expect(validateDocCreationClaim(c).defects)
      .toContain("active-format-locked");
    const d = base(); d.active_format = "video";
    expect(validateDocCreationClaim(d).ok).toBe(false);
    const e = base(); e.active_format = "Markdown";
    expect(validateDocCreationClaim(e).ok).toBe(false);
  });

  it("tier whitelist, locked-free, video creation pinned closed", () => {
    const a = base(); a.formats[3].tier_required = "free";
    expect(validateDocCreationClaim(a).defects)
      .toContain("locked-free-tier:3");
    const b = base(); b.formats[0].tier_required = "vip";
    expect(validateDocCreationClaim(b).ok).toBe(false);
    const c = base(); c.video_creation = true;
    expect(validateDocCreationClaim(c).defects)
      .toContain("video-creation-claimed-open");
  });

  it("facade/accepted/purchasable/price impostors rejected", () => {
    for (const [k, v] of [
      ["facade_ready", true], ["accepted", true],
      ["purchasable", true], ["price", 0], ["price", 9.9],
    ] as const) {
      const bad = base(); bad[k] = v;
      expect(validateDocCreationClaim(bad).ok, k).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth keys rejected", () => {
    const a = base(); delete a.columns;
    expect(validateDocCreationClaim(a).ok).toBe(false);
    const b = base(); b.extra = 1;
    expect(validateDocCreationClaim(b).ok).toBe(false);
    const c = base(); c["acтive_format"] = "markdown"; // Cyrillic т
    expect(validateDocCreationClaim(c).ok).toBe(false);
    const d = base(); d["draft_сount"] = 0; // Cyrillic с
    expect(validateDocCreationClaim(d).ok).toBe(false);
    const e = base(); e["columns​"] = 1; // zero-width
    expect(validateDocCreationClaim(e).ok).toBe(false);
    const f = base(); f["ｃolumns"] = 1; // fullwidth c
    expect(validateDocCreationClaim(f).ok).toBe(false);
    const g = base(); g.formats[0]["lockeԁ"] = false; // U+0501
    expect(validateDocCreationClaim(g).ok).toBe(false);
    const h = base(); delete h.formats[0].locked;
    expect(validateDocCreationClaim(h).ok).toBe(false);
  });

  it("format order/labels/count pinned", () => {
    const a = base();
    [a.formats[0], a.formats[1]] = [a.formats[1], a.formats[0]];
    expect(validateDocCreationClaim(a).ok).toBe(false);
    const b = base(); b.formats[0].label_zh = "文档";
    expect(validateDocCreationClaim(b).ok).toBe(false);
    const c = base(); c.formats = c.formats.slice(0, 3);
    expect(validateDocCreationClaim(c).defects)
      .toContain("formats-not-four");
  });

  it("non-object fail-closed, disabled empty, plan strict", () => {
    for (const v of [null, undefined, 42, "x", []]) {
      expect(validateDocCreationClaim(v).ok).toBe(false);
      expect(docCreationLayout(v)).toEqual([]);
      expect(docCreationSummary(v)).toBe("");
    }
    const off = base(); off.enabled = false;
    expect(validateDocCreationClaim(off).ok).toBe(true);
    expect(docCreationLayout(off)).toEqual([]);
    expect(docCreationSummary(off)).toBe("");

    const plan = planCockpitDocCreation(
      { activeFormat: "rich-text", columns: 2 });
    expect(plan.ok).toBe(true);
    if (plan.ok) {
      expect(plan.price).toBeNull();
      expect(plan.purchasable).toBe(false);
      expect(plan.summary_zh).toContain("富文本");
    }
    expect(planCockpitDocCreation(
      { activeFormat: "pdf-export" }).ok).toBe(false);
    expect(planCockpitDocCreation({ columns: 9 } as any).ok).toBe(false);
    expect(planCockpitDocCreation({ bogus: 1 } as any).ok).toBe(false);
    expect(planCockpitDocCreation(
      { reducedMotion: "yes" } as any).ok).toBe(false);
    const still = planCockpitDocCreation({ reducedMotion: true });
    expect(still.ok).toBe(true);
    if (still.ok) expect(still.layout).toEqual([]);
  });
});
