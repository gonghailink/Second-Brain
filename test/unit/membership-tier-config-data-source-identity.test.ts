import { describe, expect, it } from "vitest";
import {
  adminSetTierValue,
  defaultTierConfig,
  validateTierConfig,
} from "../../src/lib/membership-tier-config-core";
import { planTierConfigFace } from "../../src/lib/membership-tier-config-face-core";

// @ts-ignore frontend client is plain JS
import client from "../../public/js/membership-tier-config.js";

const set = (cfg: any, field: string, value: number | null) =>
  adminSetTierValue(cfg, {
    actor_is_admin: true, actor: "owner", field, value,
    at: "2026-12-23T17:45:00+08:00", reason: "数据源档位身份对齐",
  });

describe("tier config data-source identity matches package page", () => {
  it("free has no data source, entry finite >=1, medium/advanced null or >=1", () => {
    const c = defaultTierConfig();
    // Package page frontend already rejects all of these whole-page;
    // the config core must refuse them at write time instead of
    // saving a value that breaks the package page.
    expect(set(c, "free:data_source_quota", 1)).toEqual({
      ok: false, reason: "free_tier_no_data_source",
    });
    expect(set(c, "free:data_source_quota", null).ok).toBe(false);
    expect(set(c, "entry:data_source_quota", 0).ok).toBe(false);
    expect(set(c, "entry:data_source_quota", null).ok).toBe(false);
    // medium/advanced zero only reachable after entry lowered is
    // itself refused; stored tamper must fail validation too.
    const tampered: any = defaultTierConfig();
    tampered.tiers.free.data_source_quota = 1;
    expect(validateTierConfig(tampered).ok).toBe(false);
    const tampered2: any = defaultTierConfig();
    tampered2.tiers.entry.data_source_quota = null;
    expect(validateTierConfig(tampered2).ok).toBe(false);
    // Configurable counts stay configurable within identity.
    expect(set(c, "entry:data_source_quota", 3).ok).toBe(true);
    const m = set(c, "medium:data_source_quota", 5);
    expect(m.ok).toBe(true);
    if (!m.ok) return;
    const r = set(m.config, "advanced:data_source_quota", 9);
    expect(r.ok).toBe(true);
    if (r.ok) expect(validateTierConfig(r.config).ok).toBe(true);
  });

  it("face marks free data source fixed beside free monthly price", () => {
    const r = planTierConfigFace() as any;
    expect(r.tiers[0].fixed_fields).toEqual(["data_source_quota", "monthly_cents"]);
    expect(r.tiers[0].editable_field_names).toEqual([
      "storage_quota_bytes", "iot_device_quota", "group_quota",
    ]);
    for (const t of r.tiers.slice(1)) expect(t.fixed_fields).toEqual([]);
    const html = client.renderTierConfig(r);
    expect(html).toContain("固定不可改2项（免费档·数据源个数、免费档·月价）");
    expect(html).not.toContain("免费档无数据接口、月价固定为零不可改");
    const bad = { ...r, tiers: r.tiers.map((t: any, i: number) =>
      i === 0 ? { ...t, fixed_fields: ["monthly_cents"],
        editable_field_names: [...t.editable_field_names, "data_source_quota"] } : t) };
    expect(() => client.validateTierConfig(bad)).toThrow("bad_tier_config_response");
    expect(r.price).toBeNull();
    expect(r.sellable).toBe(0);
  });
});
