import { describe, expect, it } from "vitest";
import {
  currentMatrixPlusClaim,
  matrixPlusCss,
  planCockpitMatrixPlus,
  validateMatrixPlusClaim,
} from "../../src/lib/cockpit-matrix-plus-core";

const good = () => ({ ...currentMatrixPlusClaim() });

describe("cockpit-matrix-plus-core strict validation", () => {
  it("current claim passes, facade stays not ready", () => {
    const v = validateMatrixPlusClaim(good());
    expect(v.ok).toBe(true);
    expect(v.facade_ready).toBe(false);
    expect(v.defects).toEqual([]);
    expect(good().position).toBe("left-of-input");
    expect(good().lock_state).toBe("grey-locked");
  });

  it("boundary values pass", () => {
    expect(validateMatrixPlusClaim({
      ...good(), max_groups: 10, size_px: 24, badge_count: 999,
      lock_state: "locked",
    }).ok).toBe(true);
    expect(validateMatrixPlusClaim({
      ...good(), max_groups: 0, size_px: 64, badge_count: 0,
    }).ok).toBe(true);
  });

  it("out of range / non-integer / non-finite rejected", () => {
    for (const bad of [
      { max_groups: -1 }, { max_groups: 11 }, { max_groups: 1.5 },
      { size_px: 23 }, { size_px: 65 }, { size_px: NaN },
      { size_px: Infinity }, { badge_count: -1 }, { badge_count: 1000 },
      { badge_count: 0.5 }, { segment_count: 4 }, { segment_count: 6 },
      { segment_count: "5" },
    ]) {
      expect(validateMatrixPlusClaim({ ...good(), ...bad }).ok).toBe(false);
    }
  });

  it("string numbers and boolean impersonation rejected", () => {
    for (const bad of [
      { max_groups: "0" }, { size_px: "40" }, { badge_count: true },
      { enabled: 1 }, { enabled: "true" }, { enabled: null },
    ]) {
      expect(validateMatrixPlusClaim({ ...good(), ...bad }).ok).toBe(false);
    }
  });

  it("position and lock_state pinned, open state rejected", () => {
    for (const bad of [
      { position: "right-of-input" }, { position: "main-tiled" },
      { position: "Left-Of-Input" }, { lock_state: "open" },
      { lock_state: "unlocked" }, { lock_state: "GREY-LOCKED" },
    ]) {
      expect(validateMatrixPlusClaim({ ...good(), ...bad }).ok).toBe(false);
    }
  });

  it("purchasable/facade/accepted/price impersonation rejected", () => {
    for (const bad of [
      { purchasable: true }, { facade_ready: true }, { accepted: true },
      { price: 0 }, { price: 99 }, { price: "null" }, { price: undefined },
    ]) {
      expect(validateMatrixPlusClaim({ ...good(), ...bad }).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth keys rejected", () => {
    const missing: Record<string, unknown> = { ...good() };
    delete missing.lock_state;
    expect(validateMatrixPlusClaim(missing).ok).toBe(false);
    expect(validateMatrixPlusClaim({ ...good(), extra: 1 }).ok).toBe(false);
    // Cyrillic т (U+0442) in "position", ԁ (U+0501) in "enabled"-like key
    expect(validateMatrixPlusClaim({
      ...good(), "posiтion": "left-of-input",
    }).ok).toBe(false);
    expect(validateMatrixPlusClaim({ ...good(), "enableԁ": true }).ok)
      .toBe(false);
    expect(validateMatrixPlusClaim({ ...good(), "enabled​": true }).ok)
      .toBe(false);
    expect(validateMatrixPlusClaim({ ...good(), "ｅｎａｂｌｅｄ": true }).ok)
      .toBe(false);
  });

  it("non-object fail-closed without throwing", () => {
    for (const bad of [null, undefined, 42, "x", [], new Date()]) {
      const v = validateMatrixPlusClaim(bad);
      expect(v.ok).toBe(false);
      expect(v.facade_ready).toBe(false);
    }
  });

  it("css grey-locked left entry, invalid/disabled empty", () => {
    const css = matrixPlusCss(good());
    expect(css).toContain("width:40px");
    expect(css).toContain("filter:grayscale(1)");
    expect(css).toContain("cursor:not-allowed");
    expect(matrixPlusCss({ ...good(), enabled: false })).toBe("");
    expect(matrixPlusCss({ ...good(), lock_state: "open" })).toBe("");
    expect(matrixPlusCss(null)).toBe("");
  });

  it("plan strict opts, reducedMotion drops filter not lock", () => {
    const p = planCockpitMatrixPlus(good(), { reducedMotion: true });
    expect(p.ok).toBe(true);
    expect(p.purchasable).toBe(false);
    expect(p.css).toContain("filter:none");
    expect(p.css).toContain("cursor:not-allowed");
    expect(planCockpitMatrixPlus(good(), {}).ok).toBe(true);
    expect(planCockpitMatrixPlus(good(), { unlock: true }).ok).toBe(false);
    expect(planCockpitMatrixPlus(good(), { reducedMotion: 1 }).ok)
      .toBe(false);
    expect(planCockpitMatrixPlus(good(), null).ok).toBe(false);
  });
});
