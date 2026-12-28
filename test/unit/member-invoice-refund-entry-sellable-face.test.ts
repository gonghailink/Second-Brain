import { describe, expect, it } from "vitest";
import {
  currentInvoiceEntryClaim,
  planCockpitInvoiceEntry,
  validateInvoiceEntryClaim,
} from "../../src/lib/cockpit-invoice-entry-core";
import {
  currentRefundEntryClaim,
  planCockpitRefundEntry,
  validateRefundEntryClaim,
} from "../../src/lib/cockpit-refund-entry-core";

describe("member invoice/refund entry sellable face", () => {
  it("all shapes carry sellable:0 hard gate, zero U+FFFD", () => {
    const shapes: unknown[] = [
      currentInvoiceEntryClaim(),
      validateInvoiceEntryClaim(currentInvoiceEntryClaim()),
      validateInvoiceEntryClaim(null),
      planCockpitInvoiceEntry(),
      planCockpitInvoiceEntry({ currentTier: "nope" }),
      currentRefundEntryClaim(),
      validateRefundEntryClaim(currentRefundEntryClaim()),
      validateRefundEntryClaim(null),
      planCockpitRefundEntry(),
      planCockpitRefundEntry({ currentTier: "nope" }),
    ];
    for (const s of shapes) {
      expect((s as { sellable: unknown }).sellable).toBe(0);
      expect(JSON.stringify(s)).not.toContain("�");
    }
    const okI = planCockpitInvoiceEntry();
    if (!okI.ok) throw new Error("invoice plan should pass");
    expect(okI.claim.sellable).toBe(0);
    expect(okI.purchasable).toBe(false);
    expect(okI.price).toBeNull();
    const okR = planCockpitRefundEntry();
    if (!okR.ok) throw new Error("refund plan should pass");
    expect(okR.claim.sellable).toBe(0);
    expect(okR.purchasable).toBe(false);
    expect(okR.price).toBeNull();
  });

  it("flipped or missing sellable claim is rejected fail-closed", () => {
    const i1 = structuredClone(currentInvoiceEntryClaim()) as unknown as
      Record<string, unknown>;
    i1.sellable = 1;
    expect(validateInvoiceEntryClaim(i1).ok).toBe(false);
    expect(validateInvoiceEntryClaim(i1).defects)
      .toContain("sellable-claimed");
    const i2 = structuredClone(currentInvoiceEntryClaim()) as unknown as
      Record<string, unknown>;
    delete i2.sellable;
    expect(validateInvoiceEntryClaim(i2).ok).toBe(false);
    expect(validateInvoiceEntryClaim(i2).defects)
      .toContain("missing:sellable");

    const r1 = structuredClone(currentRefundEntryClaim()) as unknown as
      Record<string, unknown>;
    r1.sellable = 1;
    expect(validateRefundEntryClaim(r1).ok).toBe(false);
    expect(validateRefundEntryClaim(r1).defects)
      .toContain("sellable-claimed");
    const r2 = structuredClone(currentRefundEntryClaim()) as unknown as
      Record<string, unknown>;
    delete r2.sellable;
    expect(validateRefundEntryClaim(r2).ok).toBe(false);
    expect(validateRefundEntryClaim(r2).defects)
      .toContain("missing:sellable");
  });
});
