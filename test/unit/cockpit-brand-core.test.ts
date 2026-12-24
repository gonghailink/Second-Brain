import { describe, expect, it } from "vitest";
import {
  COCKPIT_BRAND,
  FACADE_GAPS,
  FACADE_READY,
  currentFacadeClaim,
  validateFacadeClaim,
} from "../../src/lib/cockpit-brand-core";

describe("cockpit brand facade strict validation", () => {
  it("brand pinned accepted=false price=null", () => {
    expect(COCKPIT_BRAND.accepted).toBe(false);
    expect(COCKPIT_BRAND.price).toBeNull();
    expect(FACADE_READY).toBe(false);
  });

  it("current claim passes, facade_ready strictly false", () => {
    const v = validateFacadeClaim(currentFacadeClaim());
    expect(v.ok).toBe(true);
    expect(v.facade_ready).toBe(false);
    expect(v.defects).toEqual([]);
  });

  it("rejects facade_ready=true claim (未完成不冒充)", () => {
    const v = validateFacadeClaim({ ...currentFacadeClaim(), facade_ready: true });
    expect(v.ok).toBe(false);
    expect(v.facade_ready).toBe(false);
    expect(v.defects).toContain("facade-claimed-ready");
  });

  it.each([1, 0, "false", "true", null, undefined, [], {}])(
    "rejects facade_ready non-strict-false variant %j",
    (bad) => {
      const v = validateFacadeClaim({ ...currentFacadeClaim(), facade_ready: bad });
      expect(v.ok).toBe(false);
    },
  );

  it("rejects homoglyph key facade_ready with Cyrillic т/а", () => {
    const claim: Record<string, unknown> = { ...currentFacadeClaim() };
    delete claim.facade_ready;
    claim["fаcade_ready"] = true; // Cyrillic а
    const v = validateFacadeClaim(claim);
    expect(v.ok).toBe(false);
    expect(v.facade_ready).toBe(false);
  });

  it("rejects zero-width and fullwidth disguised keys", () => {
    const a: Record<string, unknown> = { ...currentFacadeClaim(), "facade_ready​": true };
    expect(validateFacadeClaim(a).ok).toBe(false);
    const b: Record<string, unknown> = { ...currentFacadeClaim(), "ｆacade_ready": true };
    expect(validateFacadeClaim(b).ok).toBe(false);
  });

  it("rejects gaps cleared, reordered, extended, or non-array", () => {
    const base = currentFacadeClaim();
    expect(validateFacadeClaim({ ...base, gaps: [] }).ok).toBe(false);
    expect(validateFacadeClaim({ ...base, gaps: [...FACADE_GAPS].reverse() }).ok).toBe(false);
    expect(validateFacadeClaim({ ...base, gaps: [...FACADE_GAPS, "extra"] }).ok).toBe(false);
    expect(validateFacadeClaim({ ...base, gaps: "none" }).ok).toBe(false);
    expect(validateFacadeClaim({ ...base, gaps: FACADE_GAPS.slice(1) }).ok).toBe(false);
  });

  it("rejects accepted/price claims", () => {
    const base = currentFacadeClaim();
    expect(validateFacadeClaim({ ...base, accepted: true }).ok).toBe(false);
    expect(validateFacadeClaim({ ...base, accepted: 0 }).ok).toBe(false);
    expect(validateFacadeClaim({ ...base, price: 0 }).ok).toBe(false);
    expect(validateFacadeClaim({ ...base, price: false }).ok).toBe(false);
  });

  it("rejects missing and extra keys", () => {
    const base: Record<string, unknown> = { ...currentFacadeClaim() };
    delete base.gaps;
    expect(validateFacadeClaim(base).ok).toBe(false);
    expect(validateFacadeClaim({ ...currentFacadeClaim(), presented: false }).ok).toBe(false);
    expect(validateFacadeClaim({ ...currentFacadeClaim(), sent: true }).ok).toBe(false);
  });

  it("fail-closed on non-object input, never throws", () => {
    for (const bad of [null, undefined, 42, "facade", true, [], [currentFacadeClaim()]]) {
      const v = validateFacadeClaim(bad);
      expect(v.ok).toBe(false);
      expect(v.facade_ready).toBe(false);
    }
  });
});
