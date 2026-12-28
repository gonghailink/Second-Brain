import { describe, expect, it } from "vitest";
import {
  currentAuditEntryClaim,
  planCockpitAuditEntry,
  validateAuditEntryClaim,
} from "../../src/lib/cockpit-audit-entry-core";

describe("member-audit-entry-sellable-face", () => {
  it("claim/verdict/plan all carry sellable=0", () => {
    const claim = currentAuditEntryClaim();
    expect(claim.sellable).toBe(0);
    const verdict = validateAuditEntryClaim(claim);
    expect(verdict.ok).toBe(true);
    expect(verdict.sellable).toBe(0);
    expect(validateAuditEntryClaim(null).sellable).toBe(0);
    const plan = planCockpitAuditEntry();
    expect(plan.ok).toBe(true);
    expect(plan.sellable).toBe(0);
    if (plan.ok) expect(plan.claim.sellable).toBe(0);
    const bad = planCockpitAuditEntry({ tier: "nope" });
    expect(bad.ok).toBe(false);
    expect(bad.sellable).toBe(0);
  });

  it("flipped or missing sellable is named-rejected fail-closed", () => {
    for (const v of [1, true, "0", null]) {
      const c = structuredClone(currentAuditEntryClaim()) as unknown as
        Record<string, unknown>;
      c.sellable = v;
      const verdict = validateAuditEntryClaim(c);
      expect(verdict.ok).toBe(false);
      expect(verdict.defects).toContain("sellable-claimed");
      expect(verdict.sellable).toBe(0);
    }
    const c = structuredClone(currentAuditEntryClaim()) as unknown as
      Record<string, unknown>;
    delete c.sellable;
    const verdict = validateAuditEntryClaim(c);
    expect(verdict.ok).toBe(false);
    expect(verdict.defects).toContain("missing:sellable");
  });
});
