import { describe, expect, it } from "vitest";
import {
  currentCheckoutEntryClaim,
  planCockpitCheckoutEntry,
  validateCheckoutEntryClaim,
} from "../../src/lib/cockpit-checkout-entry-core";
import {
  currentPaymentEntryClaim,
  planCockpitPaymentEntry,
  validatePaymentEntryClaim,
} from "../../src/lib/cockpit-payment-entry-core";

describe("member checkout/payment entry sellable face", () => {
  it("all shapes carry sellable:0 hard gate, zero U+FFFD", () => {
    const shapes: unknown[] = [
      currentCheckoutEntryClaim(),
      validateCheckoutEntryClaim(currentCheckoutEntryClaim()),
      validateCheckoutEntryClaim(null),
      planCockpitCheckoutEntry(),
      planCockpitCheckoutEntry({ selectedTier: "nope" }),
      currentPaymentEntryClaim(),
      validatePaymentEntryClaim(currentPaymentEntryClaim()),
      validatePaymentEntryClaim(null),
      planCockpitPaymentEntry(),
      planCockpitPaymentEntry({ selectedTier: "nope" }),
    ];
    for (const s of shapes) {
      expect((s as { sellable: unknown }).sellable).toBe(0);
      expect(JSON.stringify(s)).not.toContain("�");
    }
    const okC = planCockpitCheckoutEntry();
    if (!okC.ok) throw new Error("checkout plan should pass");
    expect(okC.claim.sellable).toBe(0);
    expect(okC.purchasable).toBe(false);
    expect(okC.price).toBeNull();
    const okP = planCockpitPaymentEntry();
    if (!okP.ok) throw new Error("payment plan should pass");
    expect(okP.claim.sellable).toBe(0);
    expect(okP.purchasable).toBe(false);
    expect(okP.price).toBeNull();
  });

  it("flipped or missing sellable claim is rejected fail-closed", () => {
    const c1 = structuredClone(currentCheckoutEntryClaim()) as unknown as
      Record<string, unknown>;
    c1.sellable = 1;
    expect(validateCheckoutEntryClaim(c1).ok).toBe(false);
    expect(validateCheckoutEntryClaim(c1).defects)
      .toContain("sellable-claimed");
    const c2 = structuredClone(currentCheckoutEntryClaim()) as unknown as
      Record<string, unknown>;
    delete c2.sellable;
    expect(validateCheckoutEntryClaim(c2).ok).toBe(false);
    expect(validateCheckoutEntryClaim(c2).defects)
      .toContain("missing:sellable");

    const p1 = structuredClone(currentPaymentEntryClaim()) as unknown as
      Record<string, unknown>;
    p1.sellable = 1;
    expect(validatePaymentEntryClaim(p1).ok).toBe(false);
    expect(validatePaymentEntryClaim(p1).defects)
      .toContain("sellable-claimed");
    const p2 = structuredClone(currentPaymentEntryClaim()) as unknown as
      Record<string, unknown>;
    delete p2.sellable;
    expect(validatePaymentEntryClaim(p2).ok).toBe(false);
    expect(validatePaymentEntryClaim(p2).defects)
      .toContain("missing:sellable");
  });
});
