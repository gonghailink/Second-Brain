import { describe, expect, it } from "vitest";
import { defaultTierConfig } from "./membership-tier-config-core";
import { loadStoredTierConfig } from "./membership-tier-config-store";
import { defaultFlexiblePricing } from "./flexible-pricing-core";
import { loadStoredFlexiblePricing } from "./membership-flexible-pricing-store";

function dbWith(config: unknown) {
  const row = {
    config_json: JSON.stringify(config),
    version: (config as { version: number }).version,
    updated_at: Date.now(),
  };
  return {
    prepare: () => ({
      bind: () => ({ first: async () => row, run: async () => ({}) }),
      first: async () => row,
    }),
  };
}

describe("stored membership config semantic validate face", () => {
  it("tier config: valid default loads, sellable flip and silent edit refuse", async () => {
    const good = defaultTierConfig();
    await expect(loadStoredTierConfig(dbWith(good) as never)).resolves.toEqual(good);

    const flipped = { ...defaultTierConfig(), sellable: 1 };
    await expect(loadStoredTierConfig(dbWith(flipped) as never)).rejects.toThrow(
      "tier_config_stored_invalid",
    );

    const silent = defaultTierConfig();
    silent.tiers.entry.monthly_cents = 1;
    await expect(loadStoredTierConfig(dbWith(silent) as never)).rejects.toThrow(
      "tier_config_stored_invalid",
    );
  });

  it("flexible pricing: valid default loads, sellable flip and silent price refuse", async () => {
    const good = defaultFlexiblePricing();
    await expect(loadStoredFlexiblePricing(dbWith(good) as never)).resolves.toEqual(good);

    const flipped = { ...defaultFlexiblePricing(), sellable: 1 };
    await expect(loadStoredFlexiblePricing(dbWith(flipped) as never)).rejects.toThrow(
      "flexible_pricing_stored_invalid",
    );

    const silent = defaultFlexiblePricing();
    silent.tier_monthly_cents.entry = 1;
    await expect(loadStoredFlexiblePricing(dbWith(silent) as never)).rejects.toThrow(
      "flexible_pricing_stored_invalid",
    );
  });
});
