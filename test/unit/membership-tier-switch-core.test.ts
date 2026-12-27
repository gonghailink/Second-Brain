import { describe, expect, it } from "vitest";
import {
  adminSetTierSwitches,
  defaultTierSwitchConfig,
  validateTierSwitchConfig,
} from "../../src/lib/membership-tier-switch-core";
import { handleTierSwitchAdminRoute } from "../../src/lib/membership-tier-switch-admin-core";

const AT = "2026-12-27T06:40:00.000Z";
const addAll = (extra: string) =>
  ["free", "entry", "medium", "advanced"].map((tier) => ({
    tier,
    switches: [
      ...defaultTierSwitchConfig().tiers[tier as "free"], extra,
    ],
  }));

describe("tier switch config (canvas save face)", () => {
  it("defaults validate and mirror catalogue superset", () => {
    const c = defaultTierSwitchConfig();
    expect(validateTierSwitchConfig(c).ok).toBe(true);
    expect(c.sellable).toBe(0);
    expect(c.tiers.advanced).toContain("data_api");
    expect(c.tiers.advanced).not.toContain("matrix_group_chat");
  });
  it("batch add across tiers lands atomically with audit", () => {
    const r = adminSetTierSwitches(defaultTierSwitchConfig(), {
      actor_is_admin: true, actor: "root", changes: addAll("task_center"),
      at: AT, reason: "可视化画布改开关",
    });
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.config.version).toBe(4);
      expect(r.config.tiers.free).toContain("task_center");
      expect(validateTierSwitchConfig(r.config).ok).toBe(true);
    }
  });
  it("unregistered switch names refused (namespace alignment)", () => {
    const r = adminSetTierSwitches(defaultTierSwitchConfig(), {
      actor_is_admin: true, actor: "root", changes: addAll("invented_switch"),
      at: AT, reason: "x",
    });
    expect(r).toEqual({ ok: false, reason: "switches_invalid" });
  });
  it("reserved switches refused, nothing lands", () => {
    for (const bad of ["matrix", "call", "strategist_api", "matrix_social", "matrix_group_chat"]) {
      const r = adminSetTierSwitches(defaultTierSwitchConfig(), {
        actor_is_admin: true, actor: "root", changes: addAll(bad),
        at: AT, reason: "x",
      });
      expect(r).toEqual({ ok: false, reason: "reserved_switch" });
    }
  });
  it("superset break refused", () => {
    const c = defaultTierSwitchConfig();
    const r = adminSetTierSwitches(c, {
      actor_is_admin: true, actor: "root",
      changes: [{ tier: "free", switches: [...c.tiers.free, "task_center"] }],
      at: AT, reason: "x",
    });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toBe("superset_broken");
  });
  it("non-admin, no-op, duplicate tier refused", () => {
    const c = defaultTierSwitchConfig();
    expect(adminSetTierSwitches(c, {
      actor_is_admin: false, actor: "u", changes: addAll("x1"),
      at: AT, reason: "x",
    }).ok).toBe(false);
    expect(adminSetTierSwitches(c, {
      actor_is_admin: true, actor: "root",
      changes: [{ tier: "free", switches: [...c.tiers.free] }],
      at: AT, reason: "x",
    })).toEqual({ ok: false, reason: "no_op" });
    expect(adminSetTierSwitches(c, {
      actor_is_admin: true, actor: "root",
      changes: [...addAll("x1"), ...addAll("x2")].slice(0, 5),
      at: AT, reason: "x",
    }).ok).toBe(false);
  });
  it("tampered stored tiers fail audit replay", () => {
    const r = adminSetTierSwitches(defaultTierSwitchConfig(), {
      actor_is_admin: true, actor: "root", changes: addAll("task_center"),
      at: AT, reason: "x",
    });
    if (!r.ok) throw new Error("setup");
    const tampered = structuredClone(r.config);
    tampered.tiers.advanced.push("sneaky");
    expect(validateTierSwitchConfig(tampered).ok).toBe(false);
  });
  it("admin route: member refused without leak, admin saves", async () => {
    let saved: unknown = null;
    const deps = {
      loadConfig: async () => null,
      saveConfig: async (cfg: unknown) => { saved = cfg; },
      now: () => AT,
    };
    const req = () => new Request(
      "https://x/cockpit/admin/api/membership/tier-switches",
      { method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ changes: addAll("task_center"), reason: "画布" }) },
    );
    const member = await handleTierSwitchAdminRoute(
      req(), { userId: "u1", role: "member", exp: 0 } as never, deps as never);
    expect(member.status).toBe(403);
    expect(saved).toBeNull();
    const admin = await handleTierSwitchAdminRoute(
      req(), { userId: "root", role: "admin", exp: 0 } as never, deps as never);
    expect(admin.status).toBe(200);
    const body = await admin.json() as { sellable: number; price: null };
    expect(body.sellable).toBe(0);
    expect(body.price).toBeNull();
    expect(saved).not.toBeNull();
  });
});
