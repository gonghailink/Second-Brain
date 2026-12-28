import { describe, expect, it } from "vitest";
import {
  currentQuotaEntryClaim,
  planCockpitQuotaEntry,
  validateQuotaEntryClaim,
} from "../../src/lib/cockpit-quota-entry-core";

describe("member quota-entry sellable face", () => {
  it("claim, verdict and plan all pin sellable=0", () => {
    const c = currentQuotaEntryClaim();
    expect(c.sellable).toBe(0);
    expect(validateQuotaEntryClaim(c)).toEqual({
      ok: true, facade_ready: false, sellable: 0, defects: [],
    });
    expect(planCockpitQuotaEntry({}).sellable).toBe(0);
    expect(planCockpitQuotaEntry({ tier: "nope" }).sellable).toBe(0);
    expect(validateQuotaEntryClaim(null).sellable).toBe(0);
  });

  it("flipped or missing sellable is named-rejected", () => {
    for (const v of [1, true, "0", null, undefined]) {
      const c = structuredClone(currentQuotaEntryClaim()) as any;
      if (v === undefined) delete c.sellable; else c.sellable = v;
      const verdict = validateQuotaEntryClaim(c);
      expect(verdict.ok).toBe(false);
      expect(verdict.sellable).toBe(0);
      expect(verdict.defects).toContain("sellable-claimed");
    }
  });
});
