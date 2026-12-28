import { describe, expect, it } from "vitest";
import {
  currentBillingEntryClaim,
  planCockpitBillingEntry,
  validateBillingEntryClaim,
} from "../../src/lib/cockpit-billing-entry-core";

describe("cockpit billing entry sellable face", () => {
  it("claim/verdict/plan 成功拒绝全带 sellable=0 硬闸", () => {
    const claim = currentBillingEntryClaim();
    expect(claim.sellable).toBe(0);
    expect(validateBillingEntryClaim(claim)).toMatchObject({
      ok: true, sellable: 0, purchasable: false,
    });
    expect(validateBillingEntryClaim(null)).toMatchObject({
      ok: false, sellable: 0, purchasable: false,
    });
    const ok = planCockpitBillingEntry();
    expect(ok).toMatchObject({ ok: true, sellable: 0, purchasable: false });
    if (ok.ok) expect(ok.claim.sellable).toBe(0);
    expect(planCockpitBillingEntry({ currentTier: "vip" })).toMatchObject({
      ok: false, sellable: 0, purchasable: false, price: null,
    });
    expect(JSON.stringify([claim, ok])).not.toContain("\uFFFD");
  });

  it("翻闸或缺闸声明 fail-closed", () => {
    const flipped = { ...currentBillingEntryClaim(), sellable: 1 };
    expect(validateBillingEntryClaim(flipped).defects)
      .toContain("sellable-claimed");
    const missing = { ...currentBillingEntryClaim() } as
      Record<string, unknown>;
    delete missing.sellable;
    expect(validateBillingEntryClaim(missing).defects)
      .toContain("missing:sellable");
  });
});
