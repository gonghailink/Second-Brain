import { describe, expect, it } from "vitest";
import {
  adminSetPrice,
  defaultFlexiblePricing,
  type FlexiblePricingConfig,
} from "../../src/lib/flexible-pricing-core";
import {
  loadStoredFlexiblePricing,
  resolveFlexiblePricing,
  saveStoredFlexiblePricing,
} from "../../src/lib/membership-flexible-pricing-store";

const AT = "2026-12-23T16:30:00+08:00";

function pricedConfig(): FlexiblePricingConfig {
  const r = adminSetPrice(defaultFlexiblePricing(), {
    actor_is_admin: true,
    actor: "owner",
    field: "tier:medium",
    price_cents: 2500,
    at: AT,
    reason: "定价",
  });
  if (!r.ok) throw new Error(r.reason);
  return r.config;
}

function fakeDb(row: unknown, changes = 1) {
  const calls: Array<{ sql: string; args: unknown[] }> = [];
  return {
    calls,
    prepare(sql: string) {
      return {
        bind(...args: unknown[]) {
          calls.push({ sql, args });
          return {
            first: async () => row,
            run: async () => ({ meta: { changes } }),
          };
        },
        first: async () => row,
      };
    },
  };
}

describe("灵活定价持久层 (price=null未开售)", () => {
  it("无行=从未设置: load null, resolve 默认 price=null sellable=0", async () => {
    const db = fakeDb(null);
    await expect(loadStoredFlexiblePricing(db as never)).resolves.toBeNull();
    const resolved = await resolveFlexiblePricing(db as never);
    expect(resolved.source).toBe("default");
    expect(resolved.config?.tier_monthly_cents.medium).toBeNull();
    expect(resolved.config?.sellable).toBe(0);
  });

  it("保存带版本竞态守卫, 读回同配置 resolve=stored", async () => {
    const config = pricedConfig();
    const db = fakeDb(null);
    await saveStoredFlexiblePricing(db as never, config, 0);
    expect(db.calls).toHaveLength(1);
    expect(db.calls[0].sql).toContain("membership_flexible_pricing");
    expect(db.calls[0].args[0]).toBe(JSON.stringify(config));
    expect(db.calls[0].args[1]).toBe(config.version);
    expect(db.calls[0].args[3]).toBe(0);

    const row = {
      config_json: JSON.stringify(config),
      version: config.version,
      updated_at: Date.parse(AT),
    };
    await expect(loadStoredFlexiblePricing(fakeDb(row) as never)).resolves.toEqual(config);
    const resolved = await resolveFlexiblePricing(fakeDb(row) as never);
    expect(resolved.source).toBe("stored");
    expect(resolved.config?.tier_monthly_cents.medium).toBe(2500);
  });

  it("损坏行 fail-closed: 坏JSON/非规范拼写/版本不一致/updated_at倒挂全拒, 不回退默认", async () => {
    const config = pricedConfig();
    const rows = [
      { config_json: "{broken", version: 1, updated_at: Date.parse(AT) },
      { config_json: JSON.stringify(config, null, 2), version: 1, updated_at: Date.parse(AT) },
      { config_json: JSON.stringify(config), version: 99, updated_at: Date.parse(AT) },
      { config_json: JSON.stringify(config), version: 1, updated_at: Date.parse(AT) - 1000 },
      { config_json: "null", version: 0, updated_at: Date.parse(AT) },
    ];
    for (const row of rows) {
      await expect(loadStoredFlexiblePricing(fakeDb(row) as never))
        .rejects.toThrow("flexible_pricing_stored_invalid");
      const resolved = await resolveFlexiblePricing(fakeDb(row) as never);
      expect(resolved).toEqual({ config: null, source: "invalid" });
    }
  });

  it("失效配置不落盘, 期望版本不对/竞态零变更整拒", async () => {
    const config = pricedConfig();
    const tampered = { ...config, sellable: 1 } as never;
    const db = fakeDb(null);
    await expect(saveStoredFlexiblePricing(db as never, tampered, 0))
      .rejects.toThrow("flexible_pricing_invalid");
    expect(db.calls).toHaveLength(0);

    await expect(saveStoredFlexiblePricing(fakeDb(null) as never, config, config.version))
      .rejects.toThrow("flexible_pricing_version_race");
    await expect(saveStoredFlexiblePricing(fakeDb(null, 0) as never, config, 0))
      .rejects.toThrow("flexible_pricing_version_race");
  });

  it("超大存量 json 解析前整拒, 不回落默认价", async () => {
    // Valid JSON, canonical spelling — only the size is wrong:
    // no save-path pricing config (bounded tiers/terms +
    // bounded audit entries) reaches 4MiB, so this row was not
    // written by saveStoredFlexiblePricing and must not be
    // parsed whole on every consumer face.
    const config_json = JSON.stringify({
      version: 0,
      pad: "x".repeat(4 * 1024 * 1024),
    });
    const row = { config_json, version: 0, updated_at: Date.parse(AT) };
    await expect(loadStoredFlexiblePricing(fakeDb(row) as never))
      .rejects.toThrow("flexible_pricing_stored_invalid");
    const resolved = await resolveFlexiblePricing(fakeDb(row) as never);
    expect(resolved).toEqual({ config: null, source: "invalid" });
  });
});
