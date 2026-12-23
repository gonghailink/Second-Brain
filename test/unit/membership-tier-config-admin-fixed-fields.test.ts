import { describe, expect, it } from "vitest";
import {
  handleTierConfigAdminRoute,
  TIER_CONFIG_ADMIN_PATH,
} from "../../src/lib/membership-tier-config-admin-core";
import { defaultTierConfig } from "../../src/lib/membership-tier-config-core";

const admin = { userId: "owner", role: "admin" as const, exp: 9999999999 };

function harness() {
  let stored: any = defaultTierConfig();
  const saves: any[] = [];
  return {
    saves,
    deps: {
      loadConfig: async () => stored,
      saveConfig: async (c: any) => { saves.push(c); stored = c; },
      now: () => "2026-12-23T18:10:00+08:00",
    },
  };
}
const req = (method: string, body?: unknown) =>
  new Request(`https://mother.example${TIER_CONFIG_ADMIN_PATH}`, {
    method,
    headers: { "content-type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });

describe("tier-config admin face fixed fields match core refusals", () => {
  it("free data-source quota is fixed non-editable with zh reason, like free price", async () => {
    const h = harness();
    const b: any = await (await handleTierConfigAdminRoute(req("GET"), admin, h.deps)).json();
    const free = b.admin_fields[0].fields;
    const byField = Object.fromEntries(free.map((f: any) => [f.field, f]));
    // Core refuses free:data_source_quota (free_tier_no_data_source)
    // and free:monthly_cents (free_tier_fixed_zero); the admin face
    // must not offer either as editable.
    expect(byField.data_source_quota).toMatchObject({ value: 0, editable: false });
    expect(byField.data_source_quota.fixed_reason_zh).toContain("免费档无数据接口");
    expect(byField.data_source_quota.fixed_zh).toBe(byField.data_source_quota.fixed_reason_zh);
    expect(byField.monthly_cents).toMatchObject({ value: 0, editable: false });
    expect(byField.monthly_cents.fixed_reason_zh).toContain("免费档月价固定为零");
    expect(byField.monthly_cents.fixed_zh).toBe(byField.monthly_cents.fixed_reason_zh);
    // Every other free numeric stays admin-settable, no fixed reason.
    for (const f of ["storage_quota_bytes", "iot_device_quota", "group_quota"]) {
      expect(byField[f].editable).toBe(true);
      expect(byField[f].fixed_reason_zh).toBeNull();
      expect(byField[f].fixed_zh).toBeNull();
    }
    // Paid tiers: all five numerics editable, none fixed.
    for (const tier of b.admin_fields.slice(1)) {
      for (const f of tier.fields) {
        expect(f.editable).toBe(true);
        expect(f.fixed_reason_zh).toBeNull();
        expect(f.fixed_zh).toBeNull();
      }
    }
    expect(b.price).toBeNull();
    expect(b.sellable).toBe(0);
  });

  it("core still refuses free data-source set, nothing saved", async () => {
    const h = harness();
    const r = await handleTierConfigAdminRoute(
      req("POST", { field: "free:data_source_quota", value: 1, reason: "试改" }),
      admin, h.deps);
    expect(r.status).toBe(400);
    const b: any = await r.json();
    expect(b.reason).toBe("free_tier_no_data_source");
    expect(b.reason_zh).toContain("免费档无数据接口");
    expect(h.saves).toHaveLength(0);
  });
});
