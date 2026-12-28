import { describe, expect, it } from "vitest";
import {
  currentRenewEntryClaim,
  planCockpitRenewEntry,
  validateRenewEntryClaim,
} from "../../src/lib/cockpit-renew-entry-core";
import {
  currentUpgradeEntryClaim,
  planCockpitUpgradeEntry,
  validateUpgradeEntryClaim,
} from "../../src/lib/cockpit-upgrade-entry-core";

describe("member renew/upgrade entry sellable face", () => {
  it("all shapes carry sellable:0 hard gate, zero U+FFFD", () => {
    const shapes: unknown[] = [
      currentRenewEntryClaim(),
      validateRenewEntryClaim(currentRenewEntryClaim()),
      validateRenewEntryClaim(null),
      planCockpitRenewEntry(),
      planCockpitRenewEntry({ currentTier: "nope" }),
      currentUpgradeEntryClaim(),
      validateUpgradeEntryClaim(currentUpgradeEntryClaim()),
      validateUpgradeEntryClaim(null),
      planCockpitUpgradeEntry(),
      planCockpitUpgradeEntry({ currentTier: "nope" }),
    ];
    for (const s of shapes) {
      expect((s as { sellable: unknown }).sellable).toBe(0);
      expect(JSON.stringify(s)).not.toContain("�");
    }
    const okR = planCockpitRenewEntry();
    if (!okR.ok) throw new Error("renew plan should pass");
    expect(okR.claim.sellable).toBe(0);
    expect(okR.purchasable).toBe(false);
    expect(okR.price).toBeNull();
    const okU = planCockpitUpgradeEntry();
    if (!okU.ok) throw new Error("upgrade plan should pass");
    expect(okU.claim.sellable).toBe(0);
    expect(okU.purchasable).toBe(false);
    expect(okU.price).toBeNull();
  });

  it("flipped or missing sellable claim is rejected fail-closed", () => {
    const r1 = structuredClone(currentRenewEntryClaim()) as unknown as
      Record<string, unknown>;
    r1.sellable = 1;
    expect(validateRenewEntryClaim(r1).ok).toBe(false);
    expect(validateRenewEntryClaim(r1).defects)
      .toContain("sellable-claimed");
    const r2 = structuredClone(currentRenewEntryClaim()) as unknown as
      Record<string, unknown>;
    delete r2.sellable;
    expect(validateRenewEntryClaim(r2).ok).toBe(false);
    expect(validateRenewEntryClaim(r2).defects)
      .toContain("missing:sellable");

    const u1 = structuredClone(currentUpgradeEntryClaim()) as unknown as
      Record<string, unknown>;
    u1.sellable = 1;
    expect(validateUpgradeEntryClaim(u1).ok).toBe(false);
    expect(validateUpgradeEntryClaim(u1).defects)
      .toContain("sellable-claimed");
    const u2 = structuredClone(currentUpgradeEntryClaim()) as unknown as
      Record<string, unknown>;
    delete u2.sellable;
    expect(validateUpgradeEntryClaim(u2).ok).toBe(false);
    expect(validateUpgradeEntryClaim(u2).defects)
      .toContain("missing:sellable");
  });
});
