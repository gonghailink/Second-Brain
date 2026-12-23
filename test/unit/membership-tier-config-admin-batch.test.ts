import { describe, expect, it } from "vitest";
import {
  handleTierConfigAdminRoute,
  TIER_CONFIG_ADMIN_PATH,
} from "../../src/lib/membership-tier-config-admin-core";
import { defaultTierConfig } from "../../src/lib/membership-tier-config-core";

const admin = { userId: "owner", role: "admin" as const, exp: 9999999999 };
const member = { userId: "u1", role: "member" as const, exp: 9999999999 };

function harness() {
  let stored: any = defaultTierConfig();
  const saves: any[] = [];
  const deps = {
    loadConfig: async () => stored,
    saveConfig: async (c: any) => { saves.push(c); stored = c; },
    now: () => "2026-12-23T16:50:00+08:00",
  };
  return { deps, saves, get stored() { return stored; } };
}
const req = (body: unknown) =>
  new Request(`https://mother.example${TIER_CONFIG_ADMIN_PATH}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
const batch = {
  changes: [
    { field: "medium:iot_device_quota", value: 8 },
    { field: "entry:group_quota", value: 1 },
  ],
  reason: "运营批量调数值",
  expected_version: 0,
};

describe("membership tier-config admin batch route", () => {
  it("preview returns diff, saves nothing, price=null", async () => {
    const h = harness();
    const r = await handleTierConfigAdminRoute(req({ ...batch, preview: true }), admin, h.deps);
    expect(r.status).toBe(200);
    const b: any = await r.json();
    expect(b.preview.change_count).toBe(2);
    expect(b.preview.changes[0]).toMatchObject({ old_value: 5, new_value: 8 });
    expect(b.price).toBeNull();
    expect(b.sellable).toBe(0);
    expect(h.saves).toHaveLength(0);
    expect(h.stored.version).toBe(0);
  });

  it("applies batch atomically, one save, audit per change", async () => {
    const h = harness();
    const r = await handleTierConfigAdminRoute(req(batch), admin, h.deps);
    expect(r.status).toBe(200);
    const b: any = await r.json();
    expect(b.config.tiers.medium.iot_device_quota).toBe(8);
    expect(b.config.version).toBe(2);
    expect(b.config.audit).toHaveLength(2);
    expect(h.saves).toHaveLength(1);
  });

  it("any invalid change refuses whole batch, nothing saved", async () => {
    const h = harness();
    const r = await handleTierConfigAdminRoute(req({
      ...batch,
      changes: [...batch.changes, { field: "free:monthly_cents", value: 100 }],
    }), admin, h.deps);
    expect(r.status).toBe(400);
    expect(h.saves).toHaveLength(0);
    expect(h.stored.tiers.medium.iot_device_quota).toBe(5);
  });

  it("stale version 409, member 403, forged actor refused", async () => {
    const h = harness();
    expect((await handleTierConfigAdminRoute(
      req({ ...batch, expected_version: 9 }), admin, h.deps)).status).toBe(409);
    expect((await handleTierConfigAdminRoute(req(batch), member, h.deps)).status).toBe(403);
    expect((await handleTierConfigAdminRoute(
      req({ ...batch, actor: "evil" }), admin, h.deps)).status).toBe(400);
    expect(h.saves).toHaveLength(0);
  });
});
