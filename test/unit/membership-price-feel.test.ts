import { describe, expect, it } from "vitest";
import { planPriceFeel } from "../../src/lib/price-feel-core";
import { buildCockpitBackendsBatch10 } from "../../src/lib/cockpit-ui-backends-batch10";
import { UI_WHITELIST } from "../../src/lib/cockpit-ui-api-core";
// @ts-expect-error plain JS client, CommonJS export
import client from "../../public/js/membership-price-feel.js";
import { readFileSync } from "node:fs";
import {
  adminSetTierValue,
  defaultTierConfig,
  type TierConfig,
} from "../../src/lib/membership-tier-config-core";

const member = { userId: "usr-m", role: "member" as const, exp: 1_900_000_000 };
const fakeEnv = () => ({ DB: { prepare: () => ({ bind() { return this; }, async all() { return { results: [] }; }, async first() { return null; }, async run() { return { success: true }; } }) } }) as never;

describe("price-feel scheme (annual discount + anchor, price=null)", () => {
  it("annual pays 10 months for 12, anchor is 12 monthly units, cheapest per capacity", () => {
    const r = planPriceFeel() as any;
    expect(r.ok).toBe(true);
    expect(r.price).toBeNull();
    expect(r.purchasable).toBe(false);
    expect(r.state).toBe("price_pending");
    expect(r.annual).toEqual({ months_paid: 10, months_granted: 12, anchor_months: 12, saving_months: 2 });
    expect(r.anchor_first).toBe(true);
    const basic = r.plans.find((p: any) => p.plan === "basic");
    expect(basic.capacity_bytes).toBe(1024 * 1024 * 1024);
    expect(basic.best_value).toBe(true);
    expect(basic.monthly_relative_units).toBe(1);
    expect(basic.annual_relative_units).toBe(10);
    expect(basic.anchor_annual_relative_units).toBe(12);
    for (const p of r.plans) { expect(p.price).toBeNull(); expect(p.purchasable).toBe(false); }
  });

  it("free 4MiB hook, data-plus raises capacity, per-GB relative cost steps down", () => {
    const r = planPriceFeel() as any;
    expect(r.plans.map((p: any) => p.plan)).toEqual(["free", "basic", "data_plus"]);
    expect(r.plans[0].capacity_bytes).toBe(4 * 1024 * 1024);
    expect(r.plans[2].capacity_bytes).toBeGreaterThan(r.plans[1].capacity_bytes);
    // capacity-equal feeling: bigger plan cheaper per GB than basic monthly
    expect(r.plans[2].annual_units_per_gb).toBeLessThan(r.plans[1].monthly_units_per_gb);
    expect(r.plans[1].annual_units_per_gb).toBeLessThan(r.plans[1].monthly_units_per_gb);
    expect(r.feel).toContain("cheapest_same_capacity");
  });

  it("backend face whitelisted, price null", async () => {
    expect(UI_WHITELIST["membership-switch"]).toContain("price_feel");
    const b = buildCockpitBackendsBatch10(fakeEnv())["membership-switch"]!;
    const r = (await b.price_feel({ session: member })) as any;
    expect(r.ok).toBe(true);
    expect(r.price).toBeNull();
  });

  it("frontend validates fail-closed and renders 年付 anchor", () => {
    const r = planPriceFeel() as any;
    const html = client.renderPriceFeel(r);
    expect(html).toContain("年付");
    expect(html).toContain("价格待定");
    expect(html).toContain("1 GB");
    for (const bad of [
      { ...r, price: 9 },
      { ...r, purchasable: true },
      { ...r, annual: { ...r.annual, months_paid: 12 } },
      { ...r, plans: r.plans.slice(0, 2) },
      null,
    ]) expect(() => client.validatePriceFeel(bad)).toThrow("bad_price_feel_response");
    const page = readFileSync("public/index.html", "utf8");
    expect(page).toContain('id="cockpit-membership-price-feel"');
    expect(page).toContain('<script src="js/membership-price-feel.js" defer></script>');
  });
});

describe("price-feel capacity label exact (storage rule, no rounding)", () => {
  it("capZh never rounds admin-set capacity away; malformed rejected", () => {
    const MB = 1024 * 1024, GB = 1024 * MB;
    expect((client as any).capZh(1025 * MB)).toBe("1025 MB"); // not "1G"
    expect((client as any).capZh(300 * MB + 12345)).toBe(`${300 * MB + 12345} 字节`);
    expect((client as any).capZh(1.5 * GB)).toBe("1.5 GB"); // not "2G"
    expect((client as any).capZh(4 * MB)).toBe("4 MB");
    expect((client as any).capZh(1536 * 1024)).toBe("1536 KB");
    const r = planPriceFeel() as any;
    const html = client.renderPriceFeel(r);
    expect(html).toContain("4 MB");
    expect(html).toContain("1 GB");
    expect(html).toContain("10 GB");
    for (const badCap of [1.5, -1, 0, "1073741824", Number.MAX_SAFE_INTEGER + 1]) {
      const bad = { ...r, plans: r.plans.map((p: any, i: number) => i === 1 ? { ...p, capacity_bytes: badCap } : p) };
      expect(() => client.validatePriceFeel(bad)).toThrow("bad_price_feel_response");
    }
  });
});

describe("price-feel capacity follows tier config (数值不写死)", () => {
  const MiB = 1024 * 1024, GiB = 1024 * MiB;
  function storedJson(): string {
    let config: TierConfig = defaultTierConfig();
    for (const [field, value] of [
      ["free:storage_quota_bytes", 8 * MiB],
      ["medium:storage_quota_bytes", 1025 * MiB],
      ["advanced:storage_quota_bytes", 20 * GiB],
    ] as const) {
      const r = adminSetTierValue(config, {
        actor_is_admin: true, actor: "usr-a", field, value,
        at: new Date().toISOString(), reason: "容量扩容",
      });
      if (!r.ok) throw new Error(r.reason);
      config = r.config;
    }
    return JSON.stringify(config);
  }
  function envWith(configJson: string | null) {
    const DB = {
      prepare(sql: string) {
        return {
          bind() { return this; },
          async run() { return { success: true, meta: { changes: 0 } }; },
          async first() {
            if (sql.includes("membership_tier_config")) {
              if (configJson === null) return null;
              let version: unknown = null;
              try { version = JSON.parse(configJson).version; } catch { /* corrupt */ }
              return { config_json: configJson, version, updated_at: Date.now() };
            }
            return null;
          },
          async all() { return { results: [] }; },
        };
      },
    };
    return { DB } as never;
  }

  it("admin retune relabels price-feel plans; corrupt row fails closed", async () => {
    const b = buildCockpitBackendsBatch10(envWith(storedJson()))["membership-switch"]!;
    const r = (await b.price_feel({ session: member })) as any;
    expect(r.ok).toBe(true);
    expect(r.price).toBeNull();
    expect(r.config_source).toBe("stored");
    expect(r.plans.map((p: any) => p.capacity_bytes)).toEqual([8 * MiB, 1025 * MiB, 20 * GiB]);
    const html = client.renderPriceFeel(r);
    expect(html).toContain("8 MB");
    expect(html).toContain("1025 MB"); // exact, not stale "1 GB"
    expect(html).toContain("20 GB");
    // per-GB units follow the retuned capacity, not the default 1GiB
    expect(r.plans[1].monthly_units_per_gb).toBeCloseTo(1 / (1025 / 1024));
    const bad = buildCockpitBackendsBatch10(envWith("{corrupt"))["membership-switch"]!;
    const rb = (await bad.price_feel({ session: member })) as any;
    expect(rb).toMatchObject({ ok: false, reason: "tier_config_invalid", price: null, purchasable: false });
    // frontend pins plan identity + config provenance
    for (const tampered of [
      { ...r, config_source: "invented" },
      { ...r, config_version: "3" },
      { ...r, plans: r.plans.map((p: any, i: number) => i === 1 ? { ...p, label_zh: "免费" } : p) },
      { ...r, plans: r.plans.map((p: any, i: number) => i === 0 ? { ...p, best_value: true } : p) },
    ]) expect(() => client.validatePriceFeel(tampered)).toThrow("bad_price_feel_response");
  });
});

describe("price-feel relative-unit arithmetic pinned (最划算 claim backed)", () => {
  it("tampered relative units / per-GB / saving / state rejected fail-closed", () => {
    const r = planPriceFeel() as any;
    const tamperPlan = (i: number, patch: any) => ({
      ...r, plans: r.plans.map((p: any, j: number) => j === i ? { ...p, ...patch } : p),
    });
    for (const bad of [
      tamperPlan(1, { monthly_relative_units: 100 }),
      tamperPlan(2, { monthly_relative_units: 0.01 }),
      tamperPlan(1, { annual_relative_units: 1 }),
      tamperPlan(1, { anchor_annual_relative_units: 10 }),
      tamperPlan(1, { monthly_units_per_gb: 0.001 }),
      tamperPlan(1, { annual_units_per_gb: 0.001 }),
      tamperPlan(0, { monthly_relative_units: 1 }),
      { ...r, annual: { ...r.annual, saving_months: 99 } },
      { ...r, state: "on_sale" },
      { ...r, anchor_first: false },
      { ...r, feel: ["anchor_first"] },
    ]) expect(() => client.validatePriceFeel(bad)).toThrow("bad_price_feel_response");
    // honest retuned capacity: per-GB follows configured capacity, still renders
    const MiB = 1024 * 1024;
    const tuned = planPriceFeel({ free: 8 * MiB, basic: 1025 * MiB, dataPlus: 20 * 1024 * MiB, configSource: "stored", configVersion: 3 }) as any;
    expect(client.renderPriceFeel(tuned)).toContain("1025 MB");
    expect(() => planPriceFeel({ free: 8 * MiB, basic: 1025 * MiB, dataPlus: 20 * 1024 * MiB, configSource: "invented" as never, configVersion: 3 })).toThrow("bad_price_feel_capacities");
    expect(() => planPriceFeel({ free: 8 * MiB, basic: 1025 * MiB, dataPlus: 20 * 1024 * MiB, configSource: "stored", configVersion: -1 })).toThrow("bad_price_feel_capacities");
  });
});
