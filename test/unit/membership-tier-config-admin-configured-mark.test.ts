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

describe("tier-config admin configured marks", () => {
  it("admin_fields mark changed vs still-default with default value; summary counts + price state", async () => {
    let stored: any = defaultTierConfig();
    const deps = {
      loadConfig: async () => stored,
      saveConfig: async (c: any) => { stored = c; },
      now: () => "2026-12-23T18:15:00+08:00",
    };
    const post = await handleTierConfigAdminRoute(req("POST", {
      changes: [
        { field: "medium:iot_device_quota", value: 8 },
        { field: "entry:monthly_cents", value: 1200 },
      ],
      reason: "生态扩容定价",
    }), admin, deps);
    expect(post.status).toBe(200);
    const b: any = await (await handleTierConfigAdminRoute(req("GET"), admin, deps)).json();
    const medium = b.admin_fields.find((t: any) => t.tier === "medium");
    const devices = medium.fields.find((f: any) => f.field === "iot_device_quota");
    expect(devices).toMatchObject({ value: 8, default_value: 5, configured: true, editable: true });
    const groups = medium.fields.find((f: any) => f.field === "group_quota");
    expect(groups).toMatchObject({ value: 1, default_value: 1, configured: false });
    expect(medium.configured_count).toBe(1);
    const entry = b.admin_fields.find((t: any) => t.tier === "entry");
    expect(entry.fields.find((f: any) => f.field === "monthly_cents"))
      .toMatchObject({ value: 1200, default_value: null, configured: true });
    expect(b.configured_field_count).toBe(2);
    expect(b.summary_zh).toContain("已改2项");
    // Price numeric set: summary must not claim 价格未定, still not on sale.
    expect(b.summary_zh).toContain("仍未开售");
    expect(b.summary_zh).not.toContain("价格未定");
    expect(b.price).toBeNull();
    expect(b.sellable).toBe(0);
  });

  it("all-default face: zero configured, summary says 价格未定", async () => {
    const deps = {
      loadConfig: async () => null,
      saveConfig: async () => {},
      now: () => "2026-12-23T18:15:00+08:00",
    };
    const b: any = await (await handleTierConfigAdminRoute(req("GET"), admin, deps)).json();
    expect(b.configured_field_count).toBe(0);
    for (const t of b.admin_fields) {
      expect(t.configured_count).toBe(0);
      for (const f of t.fields) expect(f.configured).toBe(false);
    }
    expect(b.summary_zh).toContain("已改0项");
    expect(b.summary_zh).toContain("价格未定不开售");
  });
});
