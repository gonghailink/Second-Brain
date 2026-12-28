import { describe, expect, it } from "vitest";
import { planExpiryRenewal } from "../../src/lib/expiry-renewal-core";

const DAY = 86_400_000;
const NOW = Date.UTC(2026, 11, 28);

describe("expiry renewal own face (sellable=0, price=null)", () => {
  it("inherited admin/switches do not impersonate, ghost keys refuse", () => {
    // Inherited admin used to plan advanced/no_expiry for a
    // member nobody declared; inherited switches likewise.
    const inherited = Object.create({
      admin: true, iot_connect: true, data_interface: true,
    });
    inherited.now = NOW;
    const r = planExpiryRenewal(inherited) as any;
    expect(r.current_tier).toBe("ordinary");
    expect(r.status).toBe("no_expiry");
    expect(r.price).toBeNull();
    expect(r.purchasable).toBe(false);
    // Inherited stray sellable/price are ignored, never honoured.
    const stray = Object.create({ sellable: 1, price: 25 });
    stray.iot_connect = true;
    stray.expires_at = NOW + 7 * DAY;
    stray.now = NOW;
    const s = planExpiryRenewal(stray) as any;
    expect(s.status).toBe("remind_7");
    expect(s.price).toBeNull();
    expect(s.purchasable).toBe(false);
    // Own ghost / non-enumerable / symbol keys refuse whole.
    expect(() => planExpiryRenewal(
      { iot_connect: true, now: NOW, sellable: 1 } as never)).toThrow();
    const hidden: Record<string, unknown> = { iot_connect: true, now: NOW };
    Object.defineProperty(hidden, "price", { value: 25, enumerable: false });
    expect(() => planExpiryRenewal(hidden as never)).toThrow();
    const sym: Record<PropertyKey, unknown> = { iot_connect: true, now: NOW };
    sym[Symbol("price")] = 25;
    expect(() => planExpiryRenewal(sym as never)).toThrow();
    expect(() => planExpiryRenewal(null as never)).toThrow();
    expect(() => planExpiryRenewal([] as never)).toThrow();
  });

  it("throwing getter refuses named, flipping expiry read once", () => {
    const boom: Record<string, unknown> = { iot_connect: true, now: NOW };
    Object.defineProperty(boom, "admin", {
      enumerable: true,
      get() { throw new Error("boom"); },
    });
    expect(() => planExpiryRenewal(boom as never))
      .toThrow("bad_expiry_renewal_input");
    // Flipping expires_at: first read far future, then expired.
    // Snapshot reads once, so the plan is the first value whole.
    let reads = 0;
    const flip: Record<string, unknown> = { iot_connect: true, now: NOW };
    Object.defineProperty(flip, "expires_at", {
      enumerable: true,
      get() { reads += 1; return reads === 1 ? NOW + 7 * DAY : NOW - DAY; },
    });
    const r = planExpiryRenewal(flip as never) as any;
    expect(reads).toBe(1);
    expect(r.status).toBe("remind_7");
    expect(r.days_remaining).toBe(7);
  });

  it("far-future/fractional epochs refuse, stacked annual still plans", () => {
    const base = { iot_connect: true, now: NOW };
    for (const expires_at of [
      Date.UTC(9999, 0, 1), 1e308, NOW + 11 * 365 * DAY,
      NOW + 0.5, 0, -DAY, Number.NaN, Number.POSITIVE_INFINITY,
    ]) {
      expect(() => planExpiryRenewal({ ...base, expires_at })).toThrow();
    }
    for (const now of [0, -1, NOW + 0.5, Number.NaN]) {
      expect(() => planExpiryRenewal(
        { iot_connect: true, expires_at: NOW + DAY, now })).toThrow();
    }
    // Ten years of stacked annual renewals is inside the bound.
    const stacked = planExpiryRenewal(
      { ...base, expires_at: NOW + 10 * 365 * DAY }) as any;
    expect(stacked.status).toBe("active");
    expect(stacked.days_remaining).toBe(3650);
    expect(stacked.price).toBeNull();
    // Genuine producer shapes unchanged: expired, admin, ordinary.
    expect((planExpiryRenewal(
      { ...base, expires_at: NOW - 2 * DAY }) as any).status).toBe("expired");
    expect((planExpiryRenewal({ admin: true, now: NOW }) as any).status)
      .toBe("no_expiry");
    expect((planExpiryRenewal({ now: NOW }) as any).current_tier)
      .toBe("ordinary");
  });
});
