import { describe, expect, it } from "vitest";
import { planUpgradeProration } from "./membership-upgrade-proration-core";

const NOW = "2026-12-28T00:00:00.000Z";
const base = {
  current_tier: "entry",
  target_tier: "medium",
  current_monthly_cents: 1500,
  target_monthly_cents: 3500,
  expires_at: "2027-01-12T00:00:00.000Z",
  now: NOW,
};

describe("member upgrade proration own face", () => {
  it("inherited declared fields do not impersonate an upgrade", () => {
    // Whole declaration on the prototype: nobody declared it.
    expect(planUpgradeProration(Object.create(base) as typeof base))
      .toMatchObject({ ok: false, reason: "unknown_tier", sellable: 0 });
    // Inherited stray ghost keys are ignored, own shape plans.
    const stray = Object.assign(
      Object.create({ sellable: 1, price: 1 }), base);
    expect(planUpgradeProration(stray)).toMatchObject({
      ok: true, kind: "prorated", due_cents: 1000,
      price: null, sellable: 0,
    });
  });

  it("ghost / non-enumerable / symbol keys fail closed", () => {
    expect(planUpgradeProration({ ...base, sellable: 1 } as typeof base))
      .toMatchObject({ ok: false, reason: "unexpected_input_keys" });
    const hidden = { ...base };
    Object.defineProperty(hidden, "price", { value: 1 });
    expect(planUpgradeProration(hidden))
      .toMatchObject({ ok: false, reason: "unexpected_input_keys" });
    const sym = { ...base, [Symbol("sellable")]: 1 };
    expect(planUpgradeProration(sym as typeof base))
      .toMatchObject({ ok: false, reason: "unexpected_input_keys" });
    for (const bad of [null, undefined, [], "entry", 42]) {
      expect(planUpgradeProration(bad as unknown as typeof base))
        .toMatchObject({ ok: false, reason: "unexpected_input_keys",
          price: null, sellable: 0 });
    }
  });

  it("throwing getter refuses by name, flipping getter read once", () => {
    const boom = { ...base };
    Object.defineProperty(boom, "target_monthly_cents", {
      enumerable: true,
      get() { throw new Error("boom"); },
    });
    expect(planUpgradeProration(boom))
      .toMatchObject({ ok: false, reason: "input_unreadable" });

    let reads = 0;
    const flip = { ...base };
    Object.defineProperty(flip, "target_tier", {
      enumerable: true,
      get() { reads += 1; return reads === 1 ? "medium" : "free"; },
    });
    expect(planUpgradeProration(flip)).toMatchObject({
      ok: true, kind: "prorated", target_tier: "medium",
      due_cents: 1000, sellable: 0,
    });
    expect(reads).toBe(1);
  });

  it("non-string clock/expiry never coerces into a fake date", () => {
    for (const patch of [
      { now: 0 }, { now: [NOW] }, { now: null },
    ]) {
      expect(planUpgradeProration(
        { ...base, ...patch } as unknown as typeof base))
        .toMatchObject({ ok: false, reason: "invalid_clock" });
    }
    for (const patch of [
      { expires_at: 0 }, { expires_at: 1893456000000 },
      { expires_at: undefined },
    ]) {
      expect(planUpgradeProration(
        { ...base, ...patch } as unknown as typeof base))
        .toMatchObject({ ok: false, reason: "invalid_expiry" });
    }
    // Producer shapes unchanged: null expiry pays full target.
    expect(planUpgradeProration({ ...base, expires_at: null }))
      .toMatchObject({ ok: true, kind: "full", due_cents: 3500,
        price: null, sellable: 0 });
  });
});
