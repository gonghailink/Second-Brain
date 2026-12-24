import { describe, expect, it } from "vitest";
import {
  FACADE_GAP_REGISTRY,
  currentFacadeGapsClaim,
  facadeGapLines,
  planCockpitFacadeGaps,
  validateFacadeGapsClaim,
} from "../../src/lib/cockpit-facade-gaps-core";

describe("cockpit facade gaps strict validation", () => {
  it("current claim passes, six gaps open, facade not ready", () => {
    const c = currentFacadeGapsClaim();
    expect(c.total_gaps).toBe(6);
    expect(c.open_gaps).toBe(6);
    expect(c.blocker_gaps).toBe(2);
    const v = validateFacadeGapsClaim(c);
    expect(v.ok).toBe(true);
    expect(v.facade_ready).toBe(false);
    expect(v.defects).toEqual([]);
    expect(facadeGapLines(c)).toHaveLength(6);
    expect(facadeGapLines(c)[0]).toBe("hologram-insufficient:blocker:open:commander");
  });

  it("registry pinned to brand facade gaps order", () => {
    expect(FACADE_GAP_REGISTRY.map((g) => g.id)).toEqual([
      "hologram-insufficient", "brain-occluded", "mixed-language",
      "five-centers-absent", "dense-small-text", "example-numbers",
    ]);
    expect(FACADE_GAP_REGISTRY.every((g) => g.status === "open")).toBe(true);
  });

  it("rejects gap claimed closed/fixed, severity or owner tamper", () => {
    const base = currentFacadeGapsClaim();
    const closed = { ...base, gaps: base.gaps.map((g, i) => i === 0 ? { ...g, status: "closed" } : g) };
    expect(validateFacadeGapsClaim(closed).ok).toBe(false);
    const fixed = { ...base, gaps: base.gaps.map((g) => ({ ...g, status: "fixed" })) };
    expect(validateFacadeGapsClaim(fixed).ok).toBe(false);
    const sev = { ...base, gaps: base.gaps.map((g, i) => i === 0 ? { ...g, severity: "minor" } : g) };
    expect(validateFacadeGapsClaim(sev).ok).toBe(false);
    const own = { ...base, gaps: base.gaps.map((g, i) => i === 2 ? { ...g, owner: "commander" } : g) };
    expect(validateFacadeGapsClaim(own).ok).toBe(false);
    const reordered = { ...base, gaps: [...base.gaps].reverse() };
    expect(validateFacadeGapsClaim(reordered).ok).toBe(false);
    expect(validateFacadeGapsClaim({ ...base, gaps: [] }).ok).toBe(false);
    expect(validateFacadeGapsClaim({ ...base, gaps: "none" }).ok).toBe(false);
  });

  it("rejects count tamper and non-strict numbers", () => {
    const base = currentFacadeGapsClaim();
    for (const bad of [
      { ...base, open_gaps: 0 }, { ...base, total_gaps: 5 },
      { ...base, blocker_gaps: 0 }, { ...base, open_gaps: "6" },
      { ...base, open_gaps: 6.5 }, { ...base, open_gaps: true },
      { ...base, open_gaps: NaN }, { ...base, open_gaps: Infinity },
      { ...base, enabled: 1 }, { ...base, enabled: "true" },
    ]) {
      expect(validateFacadeGapsClaim(bad).ok).toBe(false);
    }
  });

  it("rejects facade/accepted/price impersonation", () => {
    const base = currentFacadeGapsClaim();
    for (const bad of [
      { ...base, facade_ready: true }, { ...base, facade_ready: 0 },
      { ...base, facade_ready: "false" }, { ...base, accepted: true },
      { ...base, accepted: 0 }, { ...base, price: 0 },
      { ...base, price: false }, { ...base, price: "null" },
    ]) {
      const v = validateFacadeGapsClaim(bad);
      expect(v.ok).toBe(false);
      expect(v.facade_ready).toBe(false);
    }
  });

  it("rejects missing/extra/homoglyph/zero-width/fullwidth keys", () => {
    const base: Record<string, unknown> = { ...currentFacadeGapsClaim() };
    delete base.gaps;
    expect(validateFacadeGapsClaim(base).ok).toBe(false);
    expect(validateFacadeGapsClaim({ ...currentFacadeGapsClaim(), presented: true }).ok).toBe(false);
    const homo: Record<string, unknown> = { ...currentFacadeGapsClaim() };
    delete homo.facade_ready;
    homo["fаcade_ready"] = true; // Cyrillic а
    expect(validateFacadeGapsClaim(homo).ok).toBe(false);
    const zw = { ...currentFacadeGapsClaim(), "facade_ready​": true };
    expect(validateFacadeGapsClaim(zw).ok).toBe(false);
    const fw = { ...currentFacadeGapsClaim(), "ｆacade_ready": true };
    expect(validateFacadeGapsClaim(fw).ok).toBe(false);
    const entryExtra = {
      ...currentFacadeGapsClaim(),
      gaps: currentFacadeGapsClaim().gaps.map((g, i) => i === 0 ? { ...g, closed_at: "2026-12-24" } : g),
    };
    expect(validateFacadeGapsClaim(entryExtra).ok).toBe(false);
  });

  it("fail-closed on non-object input, lines empty when invalid/disabled", () => {
    for (const bad of [null, undefined, 42, "gaps", true, [], [currentFacadeGapsClaim()]]) {
      const v = validateFacadeGapsClaim(bad);
      expect(v.ok).toBe(false);
      expect(v.facade_ready).toBe(false);
      expect(facadeGapLines(bad)).toEqual([]);
    }
    expect(facadeGapLines({ ...currentFacadeGapsClaim(), enabled: false })).toEqual([]);
  });

  it("plan strict: default ok, bad opts rejected, facade never ready", () => {
    const p = planCockpitFacadeGaps({});
    expect(p.ok).toBe(true);
    expect(p.facade_ready).toBe(false);
    expect(p.open_gaps).toBe(6);
    expect(planCockpitFacadeGaps({ reducedMotion: true }).ok).toBe(true);
    expect(planCockpitFacadeGaps({ reducedMotion: 1 }).ok).toBe(false);
    expect(planCockpitFacadeGaps({ facade_ready: true }).ok).toBe(false);
    expect(planCockpitFacadeGaps(null).ok).toBe(false);
    expect(planCockpitFacadeGaps({ claim: { ...currentFacadeGapsClaim(), open_gaps: 0 } }).ok).toBe(false);
  });
});
