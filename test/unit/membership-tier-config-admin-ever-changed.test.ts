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

// Admin face ever-changed marks: the cockpit face derives
// ever_changed from the audit chain, but the editing face only
// had configured-vs-default — a value set then reverted (medium
// devices 5 -> 8 -> 5) read configured=false with summary
// 已改0项, hiding that it was ever touched despite 2 audit rows.
describe("tier-config admin ever-changed marks", () => {
  it("reverted field: configured false but ever_changed true, counts + summary named", async () => {
    let stored: any = defaultTierConfig();
    const deps = {
      loadConfig: async () => stored,
      saveConfig: async (c: any) => { stored = c; },
      now: () => "2026-12-23T18:38:00+08:00",
    };
    for (const value of [8, 5]) {
      const post = await handleTierConfigAdminRoute(req("POST", {
        changes: [{ field: "medium:iot_device_quota", value }],
        reason: "扩容后改回",
      }), admin, deps);
      expect(post.status).toBe(200);
    }
    const b: any = await (await handleTierConfigAdminRoute(req("GET"), admin, deps)).json();
    const medium = b.admin_fields.find((t: any) => t.tier === "medium");
    const devices = medium.fields.find((f: any) => f.field === "iot_device_quota");
    expect(devices).toMatchObject({ value: 5, default_value: 5, configured: false, ever_changed: true });
    const groups = medium.fields.find((f: any) => f.field === "group_quota");
    expect(groups.ever_changed).toBe(false);
    expect(medium.configured_count).toBe(0);
    expect(medium.ever_changed_count).toBe(1);
    expect(b.configured_field_count).toBe(0);
    expect(b.ever_changed_field_count).toBe(1);
    expect(b.summary_zh).toContain("已改0项");
    expect(b.summary_zh).toContain("曾改1项");
    expect(b.price).toBeNull();
    expect(b.sellable).toBe(0);
  });

  it("all-default face: zero ever-changed everywhere", async () => {
    const deps = {
      loadConfig: async () => null,
      saveConfig: async () => {},
      now: () => "2026-12-23T18:38:00+08:00",
    };
    const b: any = await (await handleTierConfigAdminRoute(req("GET"), admin, deps)).json();
    expect(b.ever_changed_field_count).toBe(0);
    for (const t of b.admin_fields) {
      expect(t.ever_changed_count).toBe(0);
      for (const f of t.fields) expect(f.ever_changed).toBe(false);
    }
    expect(b.summary_zh).toContain("曾改0项");
  });
});
