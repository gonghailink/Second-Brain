import { describe, expect, it } from "vitest";
import { planTrialConversion } from "./membership-trial-conversion-core";

const NOW = Date.parse("2026-12-28T00:00:00.000Z");
const DAY = 86400000;
const base = {
  tier: "advanced",
  configuredMonthlyCents: 7000,
  termMonths: 1,
  nowMs: NOW,
};

describe("member trial conversion own face", () => {
  it("inherited tier/cents never impersonate a priced conversion", () => {
    const inherited = Object.create({ ...base });
    const p: any = planTrialConversion(inherited);
    expect(p.ok).toBe(false);
    expect(p.reason).toBe("unknown_tier");
    // Inherited stray sellable/price are absent, never read;
    // a declared conversion still lands price=null.
    const stray: any = planTrialConversion(
      Object.assign(Object.create({ sellable: 1, price: 999 }), base),
    );
    expect(stray.ok).toBe(true);
    expect(stray.price).toBeNull();
    expect(stray.grants).toHaveLength(3);
  });

  it("ghost, hidden, symbol, null and array inputs refuse named", () => {
    const hidden: any = { ...base };
    Object.defineProperty(hidden, "sellable", { value: 1 });
    const symbolKey: any = { ...base, [Symbol("price")]: 1 };
    for (const bad of [
      { ...base, sellable: 1 },
      { ...base, price: 999 },
      hidden,
      symbolKey,
      null,
      [],
      "advanced",
    ]) {
      const p: any = planTrialConversion(bad as never);
      expect(p.ok).toBe(false);
      expect(p.reason).toBe("input_unreadable");
    }
  });

  it("throwing getter refuses named; flipping cents/now read once", () => {
    const throwing: any = { ...base };
    Object.defineProperty(throwing, "configuredMonthlyCents", {
      enumerable: true,
      get() { throw new Error("boom"); },
    });
    const refused: any = planTrialConversion(throwing);
    expect(refused.ok).toBe(false);
    expect(refused.reason).toBe("input_unreadable");

    let centsReads = 0;
    let nowReads = 0;
    const flipping: any = { tier: "advanced", termMonths: 1 };
    Object.defineProperties(flipping, {
      configuredMonthlyCents: {
        enumerable: true,
        get() { centsReads++; return centsReads === 1 ? 7000 : 0; },
      },
      nowMs: {
        enumerable: true,
        get() { nowReads++; return nowReads === 1 ? NOW : NOW + 3650 * DAY; },
      },
    });
    const p: any = planTrialConversion(flipping);
    expect(p.ok).toBe(true);
    expect(centsReads).toBe(1);
    expect(nowReads).toBe(1);
    expect(p.configured_monthly_cents).toBe(7000);
    expect(p.expires_at).toBeLessThan(NOW + 32 * DAY);
    expect(p.price).toBeNull();
  });

  it("inherited trial/existing rows neither floor, extend nor skip", () => {
    const trial = Object.create({
      expires_at: NOW + 6 * DAY,
      granted_features: ["iot_connect", "storage_expanded", "data_interface"],
    });
    const existing = {
      iot_connect: Object.create({
        action: "grant", source: "admin", expires_at: null,
      }),
      storage_expanded: Object.create({
        action: "grant", source: "tier_paid", expires_at: NOW + 400 * DAY,
      }),
    };
    const p: any = planTrialConversion({ ...base, trial, existing });
    expect(p.ok).toBe(true);
    expect(p.converted_from_trial).toBe(false);
    expect(p.trial_expires_at).toBeNull();
    expect(p.skipped_paid_held).toEqual([]);
    expect(p.grants).toHaveLength(3);
    expect(p.expires_at).toBeLessThan(NOW + 32 * DAY);

    // A throwing stored row is unverifiable, not a crash and
    // not a permanent skip; conversion still proceeds.
    const throwingRow: any = {};
    Object.defineProperty(throwingRow, "action", {
      enumerable: true,
      get() { throw new Error("boom"); },
    });
    const q: any = planTrialConversion({
      ...base,
      existing: { iot_connect: throwingRow },
    });
    expect(q.ok).toBe(true);
    expect(q.skipped_paid_held).toEqual([]);
    expect(q.grants).toHaveLength(3);
  });

  it("flipping existing expiry judged once; clean producer shape converts", () => {
    let reads = 0;
    const row: any = { action: "grant", source: "tier_paid" };
    Object.defineProperty(row, "expires_at", {
      enumerable: true,
      get() {
        reads++;
        return reads === 1 ? NOW + 400 * DAY : null;
      },
    });
    const p: any = planTrialConversion({
      ...base,
      existing: { iot_connect: row },
    });
    expect(p.ok).toBe(true);
    expect(reads).toBe(1);
    // Renewal extends the one read live expiry and re-grants;
    // the flipped null (permanent) never skips it.
    expect(p.expires_at).toBeGreaterThan(NOW + 400 * DAY);
    expect(p.skipped_paid_held).toEqual([]);

    const clean: any = planTrialConversion({
      ...base,
      trial: {
        tier: "advanced", trial_days: 7, prior_tier: "free",
        granted_features: ["iot_connect", "storage_expanded", "data_interface"],
        expires_at: NOW + 5 * DAY,
      },
      existing: {
        iot_connect: {
          feature: "iot_connect", action: "grant",
          source: "advanced_trial", expires_at: NOW + 5 * DAY, price: null,
        },
      },
    } as never);
    expect(clean.ok).toBe(true);
    expect(clean.converted_from_trial).toBe(true);
    expect(clean.grants).toHaveLength(3);
    expect(clean.price).toBeNull();
  });
});
