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

describe("member upgrade proration bounds face", () => {
  it("legit mid-term upgrade prorates, sellable stays 0", () => {
    const r = planUpgradeProration(base);
    expect(r).toMatchObject({
      ok: true, kind: "prorated", remaining_days: 15,
      due_cents: 1000, price: null, sellable: 0,
    });
  });

  it("far-future polluted expiry never prorates millennia", () => {
    for (const expires_at of [
      "9999-12-31T00:00:00.000Z",
      "2040-01-01T00:00:00.000Z",
    ]) {
      expect(planUpgradeProration({ ...base, expires_at }))
        .toMatchObject({ ok: false, reason: "invalid_expiry", sellable: 0 });
    }
  });

  it("unbounded cents fail closed at the catalogue ceiling", () => {
    for (const patch of [
      { target_monthly_cents: 100_000_000 },
      { current_monthly_cents: 100_000_000, target_monthly_cents: 200_000_000 },
      { target_monthly_cents: Number.MAX_SAFE_INTEGER },
    ]) {
      expect(planUpgradeProration({ ...base, ...patch }))
        .toMatchObject({ ok: false, reason: "pricing_config_invalid", sellable: 0 });
    }
  });
});
