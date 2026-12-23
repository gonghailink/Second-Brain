import { describe, expect, it } from "vitest";
import {
  handleTierConfigAdminRoute,
  TIER_CONFIG_ADMIN_PATH,
} from "../../src/lib/membership-tier-config-admin-core";
import { defaultTierConfig } from "../../src/lib/membership-tier-config-core";

const admin = { userId: "owner", role: "admin" as const, exp: 9999999999 };
const member = { userId: "u1", role: "member" as const, exp: 9999999999 };

function harness(initial: any = defaultTierConfig()) {
  let stored = initial;
  const saves: any[] = [];
  const deps = {
    loadConfig: async () => stored,
    saveConfig: async (c: any) => { saves.push(c); stored = c; },
    now: () => "2026-12-23T16:45:00+08:00",
  };
  return { deps, saves, get stored() { return stored; } };
}
const req = (method: string, body?: unknown) =>
  new Request(`https://mother.example${TIER_CONFIG_ADMIN_PATH}`, {
    method,
    headers: { "content-type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });

describe("membership tier-config admin backend", () => {
  it("admin GET returns config + plan, price=null sellable=0", async () => {
    const h = harness();
    const r = await handleTierConfigAdminRoute(req("GET"), admin, h.deps);
    expect(r.status).toBe(200);
    const b: any = await r.json();
    expect(b.config.tiers.medium.iot_device_quota).toBe(5);
    expect(b.config.version).toBe(0);
    expect(b.plan.price).toBeNull();
    expect(b.plan.purchasable).toBe(false);
    expect(b.sellable).toBe(0);
    expect(r.headers.get("cache-control")).toContain("no-store");
  });

  it("member and anonymous refused, nothing saved", async () => {
    const h = harness();
    expect((await handleTierConfigAdminRoute(req("GET"), member, h.deps)).status).toBe(403);
    expect((await handleTierConfigAdminRoute(req("GET"), null, h.deps)).status).toBe(401);
    const r = await handleTierConfigAdminRoute(
      req("POST", { field: "medium:iot_device_quota", value: 8, reason: "x" }), member, h.deps);
    expect(r.status).toBe(403);
    expect(h.saves).toHaveLength(0);
  });

  it("admin POST sets value server-signed, audited, saved once", async () => {
    const h = harness();
    const r = await handleTierConfigAdminRoute(
      req("POST", { field: "medium:iot_device_quota", value: 8, reason: "生态扩容", expected_version: 0 }),
      admin, h.deps);
    expect(r.status).toBe(200);
    const b: any = await r.json();
    expect(b.config.tiers.medium.iot_device_quota).toBe(8);
    expect(b.config.version).toBe(1);
    expect(b.config.audit[0]).toMatchObject({
      actor: "owner", field: "medium:iot_device_quota",
      old_value: 5, new_value: 8, at: "2026-12-23T16:45:00+08:00",
    });
    expect(b.price).toBeNull();
    expect(h.saves).toHaveLength(1);
  });

  it("stale expected_version conflicts 409, no save (no silent overwrite)", async () => {
    const h = harness();
    const r = await handleTierConfigAdminRoute(
      req("POST", { field: "medium:iot_device_quota", value: 8, reason: "x", expected_version: 7 }),
      admin, h.deps);
    expect(r.status).toBe(409);
    expect(h.saves).toHaveLength(0);
  });

  it("forged actor/at/extra keys and bad values refused fail-closed", async () => {
    const h = harness();
    for (const body of [
      { field: "medium:iot_device_quota", value: 8, reason: "x", actor: "evil" },
      { field: "medium:iot_device_quota", value: 8, reason: "x", at: "2020-01-01T00:00:00Z" },
      { field: "medium:iot_device_quota", value: -1, reason: "x" },
      { field: "medium:nope", value: 8, reason: "x" },
      { field: "free:monthly_cents", value: 100, reason: "x" },
      { field: "medium:iot_device_quota", value: 8 },
      { field: "medium:iot_device_quota", value: "8", reason: "x" },
    ]) {
      const r = await handleTierConfigAdminRoute(req("POST", body), admin, h.deps);
      expect(r.status, JSON.stringify(body)).toBeGreaterThanOrEqual(400);
    }
    expect(h.saves).toHaveLength(0);
  });

  it("corrupt stored config: GET/POST 503, never overwritten", async () => {
    const bad = defaultTierConfig() as any;
    bad.tiers.medium.iot_device_quota = 99; // silent edit, audit mismatch
    const h = harness(bad);
    expect((await handleTierConfigAdminRoute(req("GET"), admin, h.deps)).status).toBe(503);
    const r = await handleTierConfigAdminRoute(
      req("POST", { field: "medium:iot_device_quota", value: 8, reason: "x" }), admin, h.deps);
    expect(r.status).toBe(503);
    expect(h.saves).toHaveLength(0);
  });

  it("wrong method 405; unset stored config falls back to defaults on GET", async () => {
    const h = harness(null);
    expect((await handleTierConfigAdminRoute(req("DELETE"), admin, h.deps)).status).toBe(405);
    const r = await handleTierConfigAdminRoute(req("GET"), admin, h.deps);
    expect(r.status).toBe(200);
    const b: any = await r.json();
    expect(b.config.tiers.advanced.storage_quota_bytes).toBe(10 * 1024 * 1024 * 1024);
    expect(b.config_source).toBe("default");
  });
});

describe("tier-config admin face zh fields (frontend need not hardcode)", () => {
  it("GET face carries zh-labelled editable fields per tier + audit summary", async () => {
    const h = harness();
    const b: any = await (await handleTierConfigAdminRoute(req("GET"), admin, h.deps)).json();
    expect(b.admin_fields.map((t: any) => t.label_zh)).toEqual(["免费档", "入门档", "中级档", "高级档"]);
    const devices = b.admin_fields[2].fields.find((f: any) => f.field === "iot_device_quota");
    expect(devices).toMatchObject({ label_zh: "物联设备台数", value: 5, editable: true });
    const freePrice = b.admin_fields[0].fields.find((f: any) => f.field === "monthly_cents");
    expect(freePrice).toMatchObject({ value: 0, editable: false });
    expect(b.audit_count).toBe(0);
    expect(b.audit_latest).toBeNull();
    expect(b.summary_zh).toContain("数值可设置");
  });

  it("POST face reflects new value and latest audit entry", async () => {
    const h = harness();
    const r = await handleTierConfigAdminRoute(
      req("POST", { field: "medium:iot_device_quota", value: 8, reason: "生态扩容", expected_version: 0 }),
      admin, h.deps);
    const b: any = await r.json();
    expect(b.admin_fields[2].fields.find((f: any) => f.field === "iot_device_quota").value).toBe(8);
    expect(b.audit_count).toBe(1);
    expect(b.audit_latest).toMatchObject({ field: "medium:iot_device_quota", old_value: 5, new_value: 8 });
  });
});

describe("tier-config admin backend zh errors (no english-only reasons)", () => {
  it("every refusal carries reason_zh chinese, reason code kept", async () => {
    const h = harness();
    const cases: Array<[Response, string]> = [
      [await handleTierConfigAdminRoute(req("GET"), null, h.deps), "未登录"],
      [await handleTierConfigAdminRoute(req("GET"), member, h.deps), "管理员"],
      [await handleTierConfigAdminRoute(req("DELETE"), admin, h.deps), "方法"],
      [await handleTierConfigAdminRoute(req("POST", { field: "medium:iot_device_quota", value: 8, reason: "x", expected_version: 7 }), admin, h.deps), "版本"],
      [await handleTierConfigAdminRoute(req("POST", { field: "medium:nope", value: 8, reason: "x" }), admin, h.deps), "字段"],
      [await handleTierConfigAdminRoute(req("POST", { field: "free:monthly_cents", value: 100, reason: "x" }), admin, h.deps), "免费档"],
      [await handleTierConfigAdminRoute(req("POST", { field: "medium:iot_device_quota", value: 5, reason: "x" }), admin, h.deps), "未变化"],
    ];
    for (const [r, word] of cases) {
      const b: any = await r.json();
      expect(b.ok).toBe(false);
      expect(typeof b.reason).toBe("string");
      expect(b.reason_zh, b.reason).toContain(word);
      expect(b.reason_zh).not.toMatch(/[a-z_]{4,}/);
    }
    expect(h.saves).toHaveLength(0);
  });

  it("face carries config_source_zh and audit_latest summary_zh in chinese", async () => {
    const h = harness(null);
    const b0: any = await (await handleTierConfigAdminRoute(req("GET"), admin, h.deps)).json();
    expect(b0.config_source_zh).toContain("默认");
    const r = await handleTierConfigAdminRoute(
      req("POST", { field: "medium:iot_device_quota", value: 8, reason: "生态扩容", expected_version: 0 }),
      admin, h.deps);
    const b: any = await r.json();
    expect(b.config_source_zh).toContain("已保存");
    expect(b.audit_latest.summary_zh).toContain("中级档");
    expect(b.audit_latest.summary_zh).toContain("物联设备台数");
    expect(b.audit_latest.summary_zh).toContain("5");
    expect(b.audit_latest.summary_zh).toContain("8");
    expect(b.audit_latest.summary_zh).not.toContain("iot_device_quota");
    expect(b.price).toBeNull();
  });
});

describe("tier config admin: server clock failure", () => {
  it("throwing clock refuses 503 and never saves", async () => {
    const h = harness();
    const deps = { ...h.deps, now: () => { throw new Error("clock down"); } };
    const r = await handleTierConfigAdminRoute(
      req("POST", { field: "medium:iot_device_quota", value: 8, reason: "x" }),
      admin, deps as any,
    );
    expect(r.status).toBe(503);
    expect((await r.json() as any).reason).toBe("clock_unavailable");
    expect(h.saves.length).toBe(0);
  });
});
