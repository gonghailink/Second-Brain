import { describe, expect, it } from "vitest";
import { validateCardClassification } from
  "../../src/lib/data-source-card-classification-core";

const base = {
  category_primary: "能源",
  category_secondary: null,
  geo_code: "GLOBAL",
  level: "indicator",
};

describe("card wrapper list bound (sellable=0)", () => {
  it("exact-one wrapper passes, sellable=0", () => {
    const v = validateCardClassification({ cards: [{ ...base }] });
    expect(v.ok).toBe(true);
    expect(v.sellable).toBe(0);
  });

  it("extra / empty / polluted wrapper refused named", () => {
    // Second unclassified card must not ride past on cards[0].
    const two = validateCardClassification(
      { cards: [{ ...base }, { source_id: "unclassified" }] });
    expect(two.ok).toBe(false);
    if (!two.ok) expect(two.error).toBe("invalid_card");
    expect(two.sellable).toBe(0);

    expect(validateCardClassification({ cards: [] }).ok)
      .toBe(false);

    const ghost: unknown[] = [{ ...base }];
    (ghost as unknown as Record<string, unknown>).extra = 1;
    expect(validateCardClassification({ cards: ghost }).ok)
      .toBe(false);

    const sym: unknown[] = [{ ...base }];
    (sym as unknown as Record<symbol, unknown>)[Symbol("x")] = 1;
    expect(validateCardClassification({ cards: sym }).ok)
      .toBe(false);

    const hidden: unknown[] = [{ ...base }];
    Object.defineProperty(hidden, "note", {
      enumerable: false, value: "x",
    });
    expect(validateCardClassification({ cards: hidden }).ok)
      .toBe(false);
  });

  it("accessor extra element refused, getter never called", () => {
    let calls = 0;
    const cards: unknown[] = [{ ...base }];
    Object.defineProperty(cards, "1", {
      enumerable: true,
      get() { calls++; return { ...base }; },
    });
    const v = validateCardClassification({ cards });
    expect(v.ok).toBe(false);
    expect(calls).toBe(0);
  });
});
