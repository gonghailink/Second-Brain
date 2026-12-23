import { describe, expect, it } from "vitest";
import {
  handleTierConfigAdminRoute,
  TIER_CONFIG_ADMIN_PATH,
} from "../../src/lib/membership-tier-config-admin-core";
import { defaultTierConfig } from "../../src/lib/membership-tier-config-core";

const admin = { userId: "owner", role: "admin" as const, exp: 9999999999 };
const req = (method: string, body?: unknown) =>
  new Request(`https://mother.example${TIER_CONFIG_ADMIN_PATH}`, {
    method,
    headers: { "content-type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });

// Cockpit face names configured / still-default / ever-changed /
// never-changed TIERS at the top level; the admin editing face
// only names fields there, so which tiers were tuned (incl. a
// tier tuned then reverted) forced consumers to rescan
// admin_fields and rebuild zh tier labels, drifting from counts.
describe("tier-config admin top-level tier lists", () => {
  function harness() {
    let stored: any = defaultTierConfig();
    const deps = {
      loadConfig: async () => stored,
      saveConfig: async (c: any) => { stored = c; },
      now: () => "2026-12-23T19:40:00+08:00",
    };
    return deps;
  }
  const get = async (deps: any) =>
    (await handleTierConfigAdminRoute(req("GET"), admin, deps)).json() as Promise<any>;

  it("fresh config: no tier configured/ever, all still-default/never", async () => {
    const b = await get(harness());
    expect(b.configured_tiers).toEqual([]);
    expect(b.configured_tier_count).toBe(0);
    expect(b.configured_tiers_zh).toBe("");
    expect(b.unconfigured_tiers).toEqual(["free", "entry", "medium", "advanced"]);
    expect(b.unconfigured_tier_count).toBe(4);
    expect(b.unconfigured_tiers_zh).toBe("免费档、入门档、中级档、高级档");
    expect(b.ever_changed_tiers).toEqual([]);
    expect(b.ever_changed_tier_count).toBe(0);
    expect(b.ever_changed_tiers_zh).toBe("");
    expect(b.never_changed_tiers).toEqual(["free", "entry", "medium", "advanced"]);
    expect(b.never_changed_tier_count).toBe(4);
    expect(b.never_changed_tiers_zh).toBe("免费档、入门档、中级档、高级档");
    expect(b.price).toBeNull();
    expect(b.sellable).toBe(0);
  });

  it("tuned tier named configured+ever, complements named", async () => {
    const deps = harness();
    const post = await handleTierConfigAdminRoute(req("POST", {
      field: "medium:iot_device_quota", value: 8, reason: "扩容",
    }), admin, deps);
    expect(post.status).toBe(200);
    const b = await get(deps);
    expect(b.configured_tiers).toEqual(["medium"]);
    expect(b.configured_tier_count).toBe(1);
    expect(b.configured_tiers_zh).toBe("中级档");
    expect(b.unconfigured_tiers).toEqual(["free", "entry", "advanced"]);
    expect(b.unconfigured_tiers_zh).toBe("免费档、入门档、高级档");
    expect(b.ever_changed_tiers).toEqual(["medium"]);
    expect(b.ever_changed_tiers_zh).toBe("中级档");
    expect(b.never_changed_tiers).toEqual(["free", "entry", "advanced"]);
    expect(b.configured_tier_count + b.unconfigured_tier_count).toBe(4);
    expect(b.ever_changed_tier_count + b.never_changed_tier_count).toBe(4);
  });

  it("reverted tier reads still-default but ever-changed, never never", async () => {
    const deps = harness();
    for (const value of [8, 5]) {
      const post = await handleTierConfigAdminRoute(req("POST", {
        field: "medium:iot_device_quota", value, reason: "调测",
      }), admin, deps);
      expect(post.status).toBe(200);
    }
    const b = await get(deps);
    expect(b.configured_tiers).toEqual([]);
    expect(b.unconfigured_tiers).toEqual(["free", "entry", "medium", "advanced"]);
    expect(b.ever_changed_tiers).toEqual(["medium"]);
    expect(b.never_changed_tiers).toEqual(["free", "entry", "advanced"]);
  });
});
