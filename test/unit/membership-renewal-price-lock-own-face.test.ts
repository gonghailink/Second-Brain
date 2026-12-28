import { describe, expect, it } from "vitest";
import { evaluateRenewalPriceLock } from "../../src/lib/renewal-price-lock-core";

const clean = {
  is_existing: true,
  renewals_since_raise: 1,
  days_lapsed: 0,
  notice_days_given: 30,
};

describe("renewal price lock own face", () => {
  it("inherited fields do not impersonate a rooted user; ghost keys refuse", () => {
    // Inherited declaration: nobody sent these fields.
    expect(() => evaluateRenewalPriceLock(Object.create(clean) as any)).toThrow();
    // Inherited stray sellable/price ignored, declared shape still locks.
    const stray = Object.assign(Object.create({ sellable: 1, price: 999 }), clean);
    const out = evaluateRenewalPriceLock(stray) as any;
    expect(out.price_basis).toBe("locked_old_price");
    expect(out.price).toBeNull();
    expect(out.purchasable).toBe(false);
    // Own ghost / non-enumerable / symbol keys refuse whole.
    expect(() => evaluateRenewalPriceLock({ ...clean, sellable: 1 } as any)).toThrow();
    const hidden = { ...clean };
    Object.defineProperty(hidden, "price", { value: 1, enumerable: false });
    expect(() => evaluateRenewalPriceLock(hidden as any)).toThrow();
    expect(() =>
      evaluateRenewalPriceLock({ ...clean, [Symbol("x")]: 1 } as any),
    ).toThrow();
    expect(() => evaluateRenewalPriceLock([true, 1, 0, 30] as any)).toThrow();
  });

  it("throwing getter refuses by name; flipping getter read once", () => {
    const boom = { ...clean };
    Object.defineProperty(boom, "notice_days_given", {
      enumerable: true,
      get() { throw new Error("boom"); },
    });
    expect(() => evaluateRenewalPriceLock(boom as any)).toThrow(
      "bad_renewal_price_lock_input",
    );
    // Notice flips 30 -> 0 after first read: snapshot decides once,
    // so the locked basis uses the single read value consistently.
    let reads = 0;
    const flip = { ...clean, renewals_since_raise: 3 };
    Object.defineProperty(flip, "notice_days_given", {
      enumerable: true,
      get() { reads += 1; return reads === 1 ? 30 : 0; },
    });
    const out = evaluateRenewalPriceLock(flip as any) as any;
    expect(reads).toBe(1);
    expect(out.notice_sufficient).toBe(true);
    expect(out.price_basis).toBe("capped_step_toward_new");
  });

  it("unbounded counts refuse; producer shapes unchanged", () => {
    for (const badInput of [
      { ...clean, notice_days_given: 1e308 },
      { ...clean, renewals_since_raise: 10_001 },
      { ...clean, days_lapsed: 36_501 },
      { ...clean, notice_days_given: 3_651 },
      { ...clean, days_lapsed: Number.MAX_SAFE_INTEGER },
    ]) {
      expect(() => evaluateRenewalPriceLock(badInput)).toThrow();
    }
    // Bounds inclusive, normal paths intact.
    expect((evaluateRenewalPriceLock(clean) as any).price_basis).toBe("locked_old_price");
    expect(
      (evaluateRenewalPriceLock({ ...clean, renewals_since_raise: 3, notice_days_given: 3_650 }) as any)
        .price_basis,
    ).toBe("capped_step_toward_new");
    expect(
      (evaluateRenewalPriceLock({ ...clean, is_existing: false }) as any).price_basis,
    ).toBe("current_new_price");
  });
});
