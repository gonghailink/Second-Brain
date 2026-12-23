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

// The cockpit face already marks BOTH free-tier fixed fields
// (monthly_cents + data_source_quota); the admin face only
// marked monthly, so admin_fields offered a free data-source
// edit the core refuses (free_tier_no_data_source).
describe("tier-config admin_fields fixed fields match the core", () => {
  it("free data-source + monthly are non-editable with Chinese fixed reason", async () => {
    const h = harness();
    const b: any = await (await handleTierConfigAdminRoute(req("GET"), admin, h.deps)).json();
    const free = Object.fromEntries(b.admin_fields[0].fields.map((f: any) => [f.field, f]));
    expect(free.data_source_quota).toMatchObject({ value: 0, editable: false });
    expect(free.data_source_quota.fixed_zh).toContain("无数据接口");
    expect(free.monthly_cents).toMatchObject({ value: 0, editable: false });
    expect(free.monthly_cents.fixed_zh).toContain("固定为零");
    // Everything else stays admin-settable, not hardcoded.
    for (const tier of b.admin_fields.slice(1)) {
      for (const f of tier.fields) {
        expect(f.editable).toBe(true);
        expect(f.fixed_zh).toBeNull();
      }
    }
    for (const name of ["storage_quota_bytes", "iot_device_quota", "group_quota"]) {
      expect(free[name].editable).toBe(true);
      expect(free[name].fixed_zh).toBeNull();
    }
    expect(b.price).toBeNull();
    expect(b.sellable).toBe(0);
  });

  it("core still refuses the free data-source edit the face no longer offers", async () => {
    const h = harness();
    const r = await handleTierConfigAdminRoute(
      req("POST", { field: "free:data_source_quota", value: 1, reason: "试改" }),
      admin, h.deps);
    expect(r.status).toBe(400);
    const b: any = await r.json();
    expect(b.reason).toBe("free_tier_no_data_source");
    expect(h.saves).toHaveLength(0);
  });
});
