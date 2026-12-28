import { describe, expect, it } from "vitest";
import {
  currentConsentEntryClaim, planCockpitConsentEntry,
  validateConsentEntryClaim,
} from "../../src/lib/cockpit-consent-entry-core";

describe("member-consent-entry sellable face", () => {
  it("claim/verdict/plan all carry sellable=0", () => {
    const c = currentConsentEntryClaim();
    expect(c.sellable).toBe(0);
    expect(c.facade_ready).toBe(false);
    expect(c.purchasable).toBe(false);
    expect(c.price).toBeNull();
    const v = validateConsentEntryClaim(structuredClone(c));
    expect(v.ok).toBe(true);
    expect(v.sellable).toBe(0);
    expect(planCockpitConsentEntry().sellable).toBe(0);
    expect(planCockpitConsentEntry(
      { signedIn: true, aggregateConsent: true }).sellable).toBe(0);
    const bad = validateConsentEntryClaim(null);
    expect(bad.ok).toBe(false);
    expect(bad.sellable).toBe(0);
  });

  it("flipped/missing sellable named-rejected fail-closed", () => {
    for (const v of [1, true, "0", null]) {
      const c = structuredClone(currentConsentEntryClaim()) as unknown as
        Record<string, unknown>;
      c.sellable = v;
      const verdict = validateConsentEntryClaim(c);
      expect(verdict.ok).toBe(false);
      expect(verdict.sellable).toBe(0);
      expect(verdict.defects).toContain("sellable-claimed");
    }
    const missing = structuredClone(currentConsentEntryClaim()) as unknown as
      Record<string, unknown>;
    delete missing.sellable;
    const verdict = validateConsentEntryClaim(missing);
    expect(verdict.ok).toBe(false);
    expect(verdict.defects).toContain("missing-key:sellable");
    expect(verdict.defects).toContain("sellable-claimed");
  });
});
