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

// Admin face never-changed complement: the editing face marks
// configured + ever_changed per field, but which fields were
// truly never touched is only derivable by complementing in
// the consumer (20 - ever), easy to drift from the audit
// chain. Cockpit face already names never_changed; admin must
// too. A reverted field is ever-changed, not never-changed.
describe("tier-config admin never-changed marks", () => {
  it("reverted field is not never-changed; untouched fields are, counts + summary named", async () => {
    let stored: any = defaultTierConfig();
    const deps = {
      loadConfig: async () => stored,
      saveConfig: async (c: any) => { stored = c; },
      now: () => "2026-12-23T18:42:00+08:00",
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
    expect(devices).toMatchObject({ ever_changed: true, never_changed: false });
    const groups = medium.fields.find((f: any) => f.field === "group_quota");
    expect(groups).toMatchObject({ ever_changed: false, never_changed: true });
    expect(medium.ever_changed_count).toBe(1);
    expect(medium.never_changed_count).toBe(4);
    expect(b.ever_changed_field_count).toBe(1);
    expect(b.never_changed_field_count).toBe(19);
    expect(b.ever_changed_field_count + b.never_changed_field_count).toBe(20);
    expect(b.summary_zh).toContain("从未改19项");
    expect(b.price).toBeNull();
    expect(b.sellable).toBe(0);
  });

  it("all-default face: every field never-changed", async () => {
    const deps = {
      loadConfig: async () => null,
      saveConfig: async () => {},
      now: () => "2026-12-23T18:42:00+08:00",
    };
    const b: any = await (await handleTierConfigAdminRoute(req("GET"), admin, deps)).json();
    expect(b.never_changed_field_count).toBe(20);
    for (const t of b.admin_fields) {
      expect(t.never_changed_count).toBe(5);
      for (const f of t.fields) expect(f.never_changed).toBe(true);
    }
    expect(b.summary_zh).toContain("从未改20项");
  });
});
