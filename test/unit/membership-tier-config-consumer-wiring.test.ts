import { describe, expect, it } from "vitest";
import { buildCockpitBackendsBatch10 } from "../../src/lib/cockpit-ui-backends-batch10";
import {
  adminSetTierValue,
  defaultTierConfig,
} from "../../src/lib/membership-tier-config-core";

// 数值配置消费面接线: admin route persists tier values to D1
// (改数值不发版), but the cockpit tier_config face and package
// page still read core defaults — an admin retune (中档 5→8 台)
// never showed. Consumer faces must read the stored config;
// absent row = defaults, corrupt row fails closed with no
// invented values. price=null, sellable=0 throughout.
const admin = { userId: "usr-a", role: "admin" as const, exp: 1_900_000_000 };

function storedJson(): string {
  const r = adminSetTierValue(defaultTierConfig(), {
    actor_is_admin: true,
    actor: "usr-a",
    field: "medium:iot_device_quota",
    value: 8,
    at: new Date().toISOString(),
    reason: "生态扩容",
  });
  if (!r.ok) throw new Error(r.reason);
  return JSON.stringify(r.config);
}

function envWithRow(configJson: string | null) {
  const DB = {
    prepare(sql: string) {
      return {
        bind() { return this; },
        async first() {
          if (sql.includes("membership_tier_config")) {
            if (configJson === null) return null;
            let version: unknown = null;
            try { version = JSON.parse(configJson).version; } catch { /* corrupt row */ }
            return { config_json: configJson, version, updated_at: Date.now() };
          }
          return null;
        },
        async all() { return { results: [] }; },
        async run() { return { meta: { changes: 0 } }; },
      };
    },
  };
  return { DB } as never;
}

const backend = (configJson: string | null) =>
  buildCockpitBackendsBatch10(envWithRow(configJson))["membership-switch"]!;

describe("tier-config consumer wiring", () => {
  it("tier_config face reads stored values, not defaults", async () => {
    const face: any = await backend(storedJson()).tier_config({ session: admin });
    expect(face.ok).toBe(true);
    expect(face.config_version).toBe(1);
    expect(face.tiers.find((t: any) => t.tier === "medium").iot_device_quota).toBe(8);
    expect(face.price).toBeNull();
    expect(face.sellable).toBe(0);
  });

  it("package_page cards read stored values", async () => {
    const page: any = await backend(storedJson()).package_page({ session: admin });
    expect(page.config_valid).toBe(true);
    expect(page.config_version).toBe(1);
    expect(page.cards.find((c: any) => c.tier === "medium").iot_device_quota).toBe(8);
    expect(page.price).toBeNull();
    expect(page.sellable).toBe(0);
  });

  it("absent row falls back to defaults", async () => {
    const face: any = await backend(null).tier_config({ session: admin });
    expect(face.config_version).toBe(0);
    expect(face.tiers.find((t: any) => t.tier === "medium").iot_device_quota).toBe(5);
  });

  it("corrupt stored config fails closed on both faces", async () => {
    const b = backend("{not json");
    const face: any = await b.tier_config({ session: admin });
    expect(face.ok).toBe(false);
    expect(face.tiers).toEqual([]);
    const page: any = await b.package_page({ session: admin });
    expect(page.config_valid).toBe(false);
    const medium = page.cards.find((c: any) => c.tier === "medium");
    expect(medium.iot_device_quota).toBeNull();
    expect(medium.capacity_label).not.toBe("0 MB");
    expect(page.price).toBeNull();
    expect(page.sellable).toBe(0);
  });
});
