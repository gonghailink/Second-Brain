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

describe("member trial conversion stored face", () => {
  it("prototype tier names refuse instead of crashing iteration", () => {
    for (const tier of ["constructor", "toString", "__proto__", "hasOwnProperty"]) {
      const p = planTrialConversion({ ...base, tier });
      expect(p.ok).toBe(false);
      if (!p.ok) expect(p.reason).toBe("unknown_tier");
    }
  });

  it("polluted trial expiry never becomes a permanent paid floor", () => {
    for (const exp of [Infinity, NOW + 365 * DAY, NOW + 8 * DAY, NaN]) {
      const p = planTrialConversion({
        ...base,
        trial: { expires_at: exp, granted_features: ["iot_connect"] },
      });
      expect(p.ok).toBe(true);
      if (p.ok) {
        expect(p.converted_from_trial).toBe(false);
        expect(p.trial_expires_at).toBeNull();
        expect(Number.isFinite(p.expires_at)).toBe(true);
        expect(p.expires_at).toBeLessThan(NOW + 32 * DAY);
        expect(p.price).toBeNull();
      }
    }
    // Genuine in-window trial still floors and supersedes.
    const ok = planTrialConversion({
      ...base,
      trial: {
        expires_at: NOW + 6 * DAY,
        granted_features: ["iot_connect", "storage_expanded", "data_interface"],
      },
    });
    expect(ok.ok).toBe(true);
    if (ok.ok) {
      expect(ok.converted_from_trial).toBe(true);
      expect(ok.trial_expires_at).toBe(NOW + 6 * DAY);
      expect(ok.grants).toHaveLength(3);
      expect(ok.grants.every((g) => g.supersedes_trial)).toBe(true);
    }
  });

  it("polluted existing paid expiry neither extends nor skips forever", () => {
    const p = planTrialConversion({
      ...base,
      existing: {
        iot_connect: { action: "grant", source: "tier_paid", expires_at: Infinity },
        storage_expanded: {
          action: "grant",
          source: "tier_paid",
          expires_at: NOW + 36500 * DAY,
        },
        data_interface: { action: "grant", source: "tier_paid", expires_at: NaN },
      },
    });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(Number.isFinite(p.expires_at)).toBe(true);
      expect(p.expires_at).toBeLessThan(NOW + 32 * DAY);
      expect(p.skipped_paid_held).toEqual([]);
      expect(p.grants).toHaveLength(3);
    }
    // Genuine live paid expiry still extends and skips.
    const live = planTrialConversion({
      ...base,
      existing: {
        iot_connect: {
          action: "grant",
          source: "tier_paid",
          expires_at: NOW + 400 * DAY,
        },
      },
    });
    expect(live.ok).toBe(true);
    if (live.ok) {
      // Renewal extends past the live expiry, so it re-grants
      // rather than skipping.
      expect(live.expires_at).toBeGreaterThan(NOW + 400 * DAY);
      expect(live.skipped_paid_held).toEqual([]);
    }
    // Admin permanent (null-expiry) grant still skips.
    const perm = planTrialConversion({
      ...base,
      existing: {
        iot_connect: { action: "grant", source: "admin", expires_at: null },
      },
    });
    expect(perm.ok).toBe(true);
    if (perm.ok) expect(perm.skipped_paid_held).toEqual(["iot_connect"]);
  });

  it("bad clock and unbounded cents refuse, no grant shape leaks", () => {
    for (const nowMs of [NaN, Infinity, 0, -1]) {
      const p = planTrialConversion({ ...base, nowMs });
      expect(p.ok).toBe(false);
      if (!p.ok) expect(p.reason).toBe("clock_invalid");
    }
    for (const cents of [1e20, Number.MAX_SAFE_INTEGER, -5, 1.5]) {
      const p = planTrialConversion({ ...base, configuredMonthlyCents: cents });
      expect(p.ok).toBe(false);
      if (!p.ok) expect(p.reason).toBe("invalid_price");
    }
    const pending = planTrialConversion({ ...base, configuredMonthlyCents: null });
    expect(pending.ok).toBe(false);
    if (!pending.ok) expect(pending.reason).toBe("price_pending_no_grant");
  });
});
