import { describe, expect, it } from "vitest";
import {
  defaultTierSwitchConfig,
  validateTierSwitchConfig,
  type TierSwitchConfig,
} from "./membership-tier-switch-core";
import { loadStoredTierSwitchConfig } from "./membership-tier-switch-store";

function dbWith(row: unknown) {
  return {
    prepare: () => ({
      bind: () => ({
        first: async () => row,
        run: async () => ({ meta: { changes: 1 } }),
      }),
      first: async () => row,
    }),
  } as never;
}

/** One real audit entry: drop the last advanced-only switch. */
function auditedConfig(actor = "admin"): TierSwitchConfig {
  const cfg = defaultTierSwitchConfig();
  const oldValue = [...cfg.tiers.advanced];
  const newValue = oldValue.slice(0, -1);
  cfg.tiers.advanced = newValue;
  cfg.audit = [{
    seq: 1,
    actor,
    field: "advanced:switches",
    old_value: oldValue,
    new_value: newValue,
    at: new Date(Date.now() - 60_000).toISOString(),
    reason: "stored row face test",
  }];
  cfg.version = 1;
  return cfg;
}

function rowOf(cfg: TierSwitchConfig, updatedAt: unknown) {
  return {
    config_json: JSON.stringify(cfg),
    version: cfg.version,
    updated_at: updatedAt,
  };
}

describe("member tier switch stored row face", () => {
  it("valid stored row loads, sellable stays 0", async () => {
    const cfg = auditedConfig("admin 🚀");
    const loaded = await loadStoredTierSwitchConfig(
      dbWith(rowOf(cfg, Date.now())),
    );
    expect(loaded?.version).toBe(1);
    expect(loaded?.sellable).toBe(0);
    expect(loaded?.audit[0].actor).toBe("admin 🚀");
  });

  it("corrupt/future/pre-epoch updated_at never serves", async () => {
    const cfg = auditedConfig();
    for (const bad of [
      "now", Number.NaN, null, -1, 1.5,
      Date.UTC(2019, 0, 1),
      Date.now() + 24 * 60 * 60 * 1000,
    ]) {
      await expect(
        loadStoredTierSwitchConfig(dbWith(rowOf(cfg, bad))),
      ).rejects.toThrow("tier_switch_stored_invalid");
    }
  });

  it("updated_at backdated before its own audit never serves", async () => {
    const cfg = auditedConfig();
    const auditMs = Date.parse(cfg.audit[0].at);
    await expect(
      loadStoredTierSwitchConfig(dbWith(rowOf(cfg, auditMs - 1))),
    ).rejects.toThrow("tier_switch_stored_invalid");
    const ok = await loadStoredTierSwitchConfig(
      dbWith(rowOf(cfg, auditMs)),
    );
    expect(ok?.version).toBe(1);
  });

  it("lone-surrogate audit attribution is unverifiable, astral is fine", async () => {
    const bad = auditedConfig("adm\ud800in");
    expect(validateTierSwitchConfig(bad).ok).toBe(false);
    await expect(
      loadStoredTierSwitchConfig(dbWith(rowOf(bad, Date.now()))),
    ).rejects.toThrow("tier_switch_stored_invalid");
    const badReason = auditedConfig();
    badReason.audit[0].reason = "why \udc00";
    expect(validateTierSwitchConfig(badReason).ok).toBe(false);
    expect(validateTierSwitchConfig(auditedConfig("admin 🚀")).ok)
      .toBe(true);
  });

  it("oversize stored string is refused, absent row stays defaults", async () => {
    await expect(
      loadStoredTierSwitchConfig(dbWith({
        config_json: "x".repeat(4 * 1024 * 1024 + 1),
        version: 0,
        updated_at: Date.now(),
      })),
    ).rejects.toThrow("tier_switch_stored_invalid");
    expect(await loadStoredTierSwitchConfig(dbWith(null))).toBeNull();
  });
});
