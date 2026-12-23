import { describe, expect, it } from "vitest";
import {
  defaultFlexiblePricing,
  adminSetPrice,
  parseAuditTime,
  validateFlexiblePricingConfig,
} from "../../src/lib/flexible-pricing-core";

// Tier-config core + cockpit frontend require seconds in the
// canonical audit stamp and gate an injected clock against the
// real clock; flexible pricing must not be the loose side door.
describe("flexible pricing audit timestamp clock gate", () => {
  const base = {
    actor_is_admin: true, actor: "owner", field: "tier:medium",
    price_cents: 2500, reason: "定价",
  } as const;

  it("audit stamp without seconds is refused, with seconds passes", () => {
    expect(parseAuditTime("2026-12-23T16:20+08:00")).toBeNaN();
    expect(parseAuditTime("2026-12-23T16:20Z")).toBeNaN();
    expect(parseAuditTime("2026-12-23T16:20:00+08:00"))
      .toBe(Date.parse("2026-12-23T16:20:00+08:00"));
    const r = adminSetPrice(defaultFlexiblePricing(), {
      ...base, at: "2026-12-23T16:20+08:00", now: "2026-12-23T16:30:00+08:00",
    });
    expect(r.ok).toBe(false);
  });

  it("injected future clock cannot legitimise a future audit entry", () => {
    const future = "2099-01-01T00:00:00+08:00";
    const byString = adminSetPrice(defaultFlexiblePricing(), {
      ...base, at: future, now: future,
    });
    expect(byString.ok).toBe(false);
    const byNumber = adminSetPrice(defaultFlexiblePricing(), {
      ...base, at: future, now: Date.parse(future),
    });
    expect(byNumber.ok).toBe(false);
  });

  it("stored future entry stays invalid even under a future clock", () => {
    const future = "2099-01-01T00:00:00+08:00";
    const stored = defaultFlexiblePricing();
    stored.tier_monthly_cents.medium = 2500;
    stored.version = 1;
    stored.audit = [{
      seq: 1, actor: "owner", field: "tier:medium",
      old_value: null, new_value: 2500, at: future, reason: "定价",
    }];
    expect(validateFlexiblePricingConfig(stored, future).ok).toBe(false);
    expect(validateFlexiblePricingConfig(stored, Date.parse(future)).ok).toBe(false);
  });

  it("honest past clock still validates and writes", () => {
    const r = adminSetPrice(defaultFlexiblePricing(), {
      ...base, at: "2026-12-23T16:20:00+08:00", now: "2026-12-23T16:30:00+08:00",
    });
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(validateFlexiblePricingConfig(r.config, "2026-12-23T16:30:00+08:00").ok).toBe(true);
    }
  });
});
