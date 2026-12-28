import { describe, expect, it } from "vitest";
import {
  currentAccountSecurityClaim,
  planCockpitAccountSecurity,
  validateAccountSecurityClaim,
} from "../../src/lib/cockpit-account-security-core";

describe("member-account-security-entry-sellable-face", () => {
  it("claim/verdict/plan 全带 sellable=0", () => {
    const claim = currentAccountSecurityClaim();
    expect(claim.sellable).toBe(0);
    const verdict = validateAccountSecurityClaim(
      structuredClone(claim) as unknown,
    );
    expect(verdict.ok).toBe(true);
    expect(verdict.sellable).toBe(0);
    const bad = validateAccountSecurityClaim(null);
    expect(bad.ok).toBe(false);
    expect(bad.sellable).toBe(0);
    const plan = planCockpitAccountSecurity({ signedIn: true });
    expect(plan.ok).toBe(true);
    expect(plan.sellable).toBe(0);
    if (plan.ok) expect(plan.claim.sellable).toBe(0);
    const failed = planCockpitAccountSecurity(
      { signedIn: "yes" } as unknown as { signedIn?: boolean },
    );
    expect(failed.ok).toBe(false);
    expect(failed.sellable).toBe(0);
  });

  it("sellable 翻转/缺失具名拒 fail-closed", () => {
    for (const v of [1, true, "0", null]) {
      const c = structuredClone(currentAccountSecurityClaim()) as unknown as
        Record<string, unknown>;
      c.sellable = v;
      const verdict = validateAccountSecurityClaim(c);
      expect(verdict.ok).toBe(false);
      expect(verdict.defects).toContain("sellable-claimed");
      expect(verdict.sellable).toBe(0);
    }
    const missing = structuredClone(currentAccountSecurityClaim()) as unknown as
      Record<string, unknown>;
    delete missing.sellable;
    const verdict = validateAccountSecurityClaim(missing);
    expect(verdict.ok).toBe(false);
    expect(verdict.defects).toContain("missing:sellable");
  });
});
