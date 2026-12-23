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
    get stored() { return stored; },
    deps: {
      loadConfig: async () => stored,
      saveConfig: async (c: any) => { saves.push(c); stored = c; },
      now: () => "2026-12-23T17:45:00+08:00",
    },
  };
}
const req = (body: unknown) =>
  new Request(`https://mother.example${TIER_CONFIG_ADMIN_PATH}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });

describe("tier-config single-value preview + applied receipt", () => {
  it("preview shows zh diff/direction, saves nothing, version unchanged", async () => {
    const h = harness();
    const r = await handleTierConfigAdminRoute(
      req({ field: "medium:iot_device_quota", value: 8, reason: "生态扩容", expected_version: 0, preview: true }),
      admin, h.deps);
    expect(r.status).toBe(200);
    const b: any = await r.json();
    expect(b.preview.saved).toBe(false);
    expect(b.preview.applied).toBe(false);
    expect(b.preview.config_version).toBe(0);
    expect(b.preview.change).toMatchObject({
      field: "medium:iot_device_quota", old_value: 5, new_value: 8,
      tier_zh: "中级档", field_zh: "物联设备台数",
    });
    expect(b.preview.summary_zh).toContain("未生效");
    expect(b.preview.summary_zh).toContain("未保存");
    expect(b.preview.summary_zh).toContain("调高3");
    expect(b.price).toBeNull();
    expect(b.sellable).toBe(0);
    expect(h.saves).toHaveLength(0);
    expect(h.stored.version).toBe(0);
    expect(h.stored.tiers.medium.iot_device_quota).toBe(5);
  });

  it("preview refuses invalid/no-op/stale/non-boolean fail-closed, no save", async () => {
    const h = harness();
    for (const body of [
      { field: "medium:iot_device_quota", value: 5, reason: "x", preview: true },
      { field: "medium:iot_device_quota", value: -1, reason: "x", preview: true },
      { field: "free:monthly_cents", value: 100, reason: "x", preview: true },
      { field: "medium:iot_device_quota", value: 8, reason: "x", preview: "yes" },
      { field: "medium:iot_device_quota", value: 8, reason: "x", preview: true, actor: "evil" },
    ]) {
      const r = await handleTierConfigAdminRoute(req(body), admin, h.deps);
      expect(r.status, JSON.stringify(body)).toBeGreaterThanOrEqual(400);
    }
    const stale = await handleTierConfigAdminRoute(
      req({ field: "medium:iot_device_quota", value: 8, reason: "x", expected_version: 7, preview: true }),
      admin, h.deps);
    expect(stale.status).toBe(409);
    expect(h.saves).toHaveLength(0);
  });

  it("apply returns single applied zh receipt matching audit tail", async () => {
    const h = harness();
    const r = await handleTierConfigAdminRoute(
      req({ field: "medium:iot_device_quota", value: 8, reason: "生态扩容", preview: false }),
      admin, h.deps);
    expect(r.status).toBe(200);
    const b: any = await r.json();
    expect(b.applied.change_count).toBe(1);
    expect(b.applied.changes[0]).toMatchObject({
      field: "medium:iot_device_quota", old_value: 5, new_value: 8,
    });
    expect(b.applied.summary_zh).toContain("已生效");
    expect(b.applied.summary_zh).toContain("调高3");
    expect(b.config.audit.at(-1).field).toBe(b.applied.changes[0].field);
    expect(h.saves).toHaveLength(1);
  });
});
