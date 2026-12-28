import { describe, expect, it } from "vitest";
import { planTermAcceptance } from "../../src/lib/term-acceptance-core";
// @ts-expect-error plain JS client, no types
import client from "../../public/js/membership-term-acceptance.js";

describe("membership term acceptance sellable face", () => {
  it("top level and every term row carry sellable=0 hard gate", () => {
    const r = planTermAcceptance() as any;
    expect(r.aligned).toBe(true);
    expect(r.price).toBeNull();
    expect(r.sellable).toBe(0);
    expect(r.purchasable).toBe(false);
    expect(r.terms).toHaveLength(4);
    for (const t of r.terms) {
      expect(t.price).toBeNull();
      expect(t.sellable).toBe(0);
      expect(t.purchasable).toBe(false);
    }
    expect(JSON.stringify(r)).not.toContain("\uFFFD");
  });

  it("client validator rejects flipped or missing sellable gate", () => {
    const r = planTermAcceptance() as any;
    expect(client.validateTermAcceptance(r)).toBe(r);
    expect(() => client.validateTermAcceptance({ ...r, sellable: 1 })).toThrow();
    const missing = { ...r };
    delete missing.sellable;
    expect(() => client.validateTermAcceptance(missing)).toThrow();
    const rowFlip = JSON.parse(JSON.stringify(r));
    rowFlip.terms[3].sellable = 1;
    expect(() => client.validateTermAcceptance(rowFlip)).toThrow();
    const rowMissing = JSON.parse(JSON.stringify(r));
    delete rowMissing.terms[0].sellable;
    expect(() => client.validateTermAcceptance(rowMissing)).toThrow();
  });
});
