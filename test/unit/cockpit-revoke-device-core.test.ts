import { describe, expect, it } from "vitest";
import {
  currentRevokeDeviceClaim, planCockpitRevokeDevice,
  revokeDeviceLayout, revokeDeviceSummary,
  validateRevokeDeviceClaim,
} from "../../src/lib/cockpit-revoke-device-core";

const clone = () => structuredClone(currentRevokeDeviceClaim()) as any;
const signedIn = () => {
  const c = clone();
  c.signed_in = true; c.tier = "entry";
  c.device_count = 4; c.revocable_device_count = 3;
  c.revoked_device_count = 1; c.pending_revoke_count = 1;
  c.revoke_one_available = true; c.revoke_all_available = true;
  c.sections = c.sections.map((e: any) => ({ ...e, locked: false }));
  return c;
};

describe("cockpit-revoke-device-core", () => {
  it("当前访客声明合法/布局/摘要", () => {
    const c = currentRevokeDeviceClaim();
    expect(validateRevokeDeviceClaim(c)).toEqual({
      ok: true, facade_ready: false, defects: [],
    });
    expect(revokeDeviceLayout(c)).toEqual([["revoke-list"]]);
    expect(revokeDeviceSummary(c)).toContain("暂无可撤销设备");
    expect(revokeDeviceSummary(signedIn())).toContain("可撤销3/4");
  });
  it("边界: 列/白名单/徽章/计数", () => {
    const c = signedIn();
    c.columns = 4; c.whitelist_tool_count = 0;
    c.sections[0].badge_count = 999;
    expect(validateRevokeDeviceClaim(c).ok).toBe(true);
    for (const [k, v] of [["columns", 0], ["columns", 5],
      ["whitelist_tool_count", 6], ["whitelist_tool_count", -1],
      ["device_count", 1000], ["revoked_device_count", -1]] as const) {
      const b = signedIn(); b[k] = v;
      expect(validateRevokeDeviceClaim(b).ok, `${k}=${v}`).toBe(false);
    }
    const b = signedIn(); b.sections[1].badge_count = 1000;
    expect(validateRevokeDeviceClaim(b).ok).toBe(false);
  });
  it("冒充数拒", () => {
    for (const v of ["2", Number.NaN, Number.POSITIVE_INFINITY, true, 1.5]) {
      const b = signedIn(); b.revocable_device_count = v;
      expect(validateRevokeDeviceClaim(b).ok).toBe(false);
      const d = signedIn(); d.columns = v;
      expect(validateRevokeDeviceClaim(d).ok).toBe(false);
    }
  });
  it("计数对版: 可撤销不超总数/本机/待撤销不超可撤销", () => {
    const a = signedIn(); a.revocable_device_count = 5;
    expect(validateRevokeDeviceClaim(a).defects)
      .toContain("revocable-count-exceeds-device-count");
    const b = signedIn(); b.revocable_device_count = 4;
    expect(validateRevokeDeviceClaim(b).defects)
      .toContain("revocable-count-includes-current-device");
    const d = signedIn(); d.pending_revoke_count = 4;
    expect(validateRevokeDeviceClaim(d).defects)
      .toContain("pending-count-exceeds-revocable-count");
  });
  it("访客冒充与已登录无设备拒", () => {
    for (const [k, v] of [["device_count", 1],
      ["revocable_device_count", 1], ["revoked_device_count", 1],
      ["pending_revoke_count", 1], ["revoke_one_available", true],
      ["revoke_all_available", true], ["tier", "entry"],
      ["active_section", "revoke-one"]] as const) {
      const b = clone(); b[k] = v;
      expect(validateRevokeDeviceClaim(b).ok, `${k}`).toBe(false);
    }
    const b = signedIn();
    b.device_count = 0; b.revocable_device_count = 0;
    b.pending_revoke_count = 0;
    b.revoke_one_available = false; b.revoke_all_available = false;
    expect(validateRevokeDeviceClaim(b).defects)
      .toContain("signed-in-without-device");
  });
  it("可用性等价: 单台>0/全部>1", () => {
    const a = signedIn(); a.revoke_one_available = false;
    expect(validateRevokeDeviceClaim(a).defects)
      .toContain("revoke-one-availability-mismatch");
    const b = signedIn();
    b.device_count = 2; b.revocable_device_count = 1;
    b.pending_revoke_count = 0; b.revoke_all_available = true;
    expect(validateRevokeDeviceClaim(b).defects)
      .toContain("revoke-all-availability-mismatch");
    b.revoke_all_available = false;
    expect(validateRevokeDeviceClaim(b).ok).toBe(true);
    const d = signedIn();
    d.revocable_device_count = 0; d.pending_revoke_count = 0;
    d.revoke_one_available = true; d.revoke_all_available = false;
    expect(validateRevokeDeviceClaim(d).ok).toBe(false);
  });
  it("OAuth/scope/凭证/本机/验证/立即生效钉死", () => {
    for (const [k, v] of [["primary_method", "token"],
      ["scopes", ["mcp:read", "mcp:write"]], ["scopes", []],
      ["write_scope_enabled", true],
      ["stores_credential_value", true],
      ["shows_credential_value", true],
      ["stores_raw_fingerprint", true],
      ["current_device_revocable", true],
      ["configurable", false],
      ["user_verification_required", false],
      ["immediate_effect", false]] as const) {
      const b = signedIn(); b[k] = v;
      expect(validateRevokeDeviceClaim(b).ok, `${k}`).toBe(false);
    }
  });
  it("非 boolean 与未知档节锁定 active 拒", () => {
    for (const k of ["enabled", "signed_in", "revoke_one_available",
      "revoke_all_available"]) {
      const b = signedIn(); b[k] = "true";
      expect(validateRevokeDeviceClaim(b).ok, k).toBe(false);
    }
    const a = signedIn(); a.tier = "ENTRY";
    expect(validateRevokeDeviceClaim(a).ok).toBe(false);
    const b = signedIn(); b.active_section = "revoke";
    expect(validateRevokeDeviceClaim(b).ok).toBe(false);
    const d = signedIn();
    d.active_section = "revoke-all"; d.sections[2].locked = true;
    expect(validateRevokeDeviceClaim(d).defects)
      .toContain("active-section-locked");
    const e = clone(); e.sections[0].locked = true;
    expect(validateRevokeDeviceClaim(e).defects)
      .toContain("revoke-list-claimed-locked");
  });
  it("facade/accepted/purchasable/price 冒充拒", () => {
    for (const [k, v] of [["facade_ready", true], ["accepted", true],
      ["purchasable", true], ["price", 0], ["price", 99]] as const) {
      const b = clone(); b[k] = v;
      expect(validateRevokeDeviceClaim(b).ok, k).toBe(false);
    }
  });
  it("缺失多余同形字零宽全角 Symbol 键拒含条目级", () => {
    const a = clone(); delete a.tier;
    expect(validateRevokeDeviceClaim(a).ok).toBe(false);
    const b = clone(); b.extra = 1;
    expect(validateRevokeDeviceClaim(b).ok).toBe(false);
    const d = clone(); d["tіer"] = d.tier; delete d.tier;
    expect(validateRevokeDeviceClaim(d).ok).toBe(false);
    const e = clone(); e["revoke_one_availabIe"] = true;
    expect(validateRevokeDeviceClaim(e).ok).toBe(false);
    const f = clone(); f["​tier"] = "free";
    expect(validateRevokeDeviceClaim(f).ok).toBe(false);
    const g = clone(); g["ｔier"] = "free";
    expect(validateRevokeDeviceClaim(g).ok).toBe(false);
    const h = clone(); h[Symbol("x")] = 1;
    expect(validateRevokeDeviceClaim(h).ok).toBe(false);
    const i = clone(); i.sections[0]["badge_counт"] = 0;
    expect(validateRevokeDeviceClaim(i).ok).toBe(false);
    const j = clone(); j.sections[0].id = "revoke-one";
    expect(validateRevokeDeviceClaim(j).ok).toBe(false);
    const k = clone(); k.sections[0].label_zh = "撤销设备";
    expect(validateRevokeDeviceClaim(k).ok).toBe(false);
    const l = clone(); l.sections = l.sections.slice(0, 3);
    expect(validateRevokeDeviceClaim(l).ok).toBe(false);
  });
  it("非对象 fail-closed 与 disabled 空", () => {
    for (const v of [null, undefined, 42, "x", [], true]) {
      expect(validateRevokeDeviceClaim(v).ok).toBe(false);
      expect(revokeDeviceLayout(v)).toEqual([]);
      expect(revokeDeviceSummary(v)).toBe("");
    }
    const c = clone(); c.enabled = false;
    expect(validateRevokeDeviceClaim(c).ok).toBe(true);
    expect(revokeDeviceLayout(c)).toEqual([]);
    expect(revokeDeviceSummary(c)).toBe("");
  });
  it("plan 严格与 reducedMotion", () => {
    const p = planCockpitRevokeDevice({
      signedIn: true, tier: "mid", deviceCount: 4,
      revocableDeviceCount: 3, revokedDeviceCount: 1, columns: 2,
    });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.claim.revoke_one_available).toBe(true);
      expect(p.claim.revoke_all_available).toBe(true);
      expect(p.layout).toEqual([
        ["revoke-list", "revoke-one"], ["revoke-all", "revoke-history"],
      ]);
      expect(p.summary_zh).toContain("可撤销3/4");
      expect(p.facade_ready).toBe(false);
      expect(p.price).toBeNull();
    }
    const guest = planCockpitRevokeDevice({ revocableDeviceCount: 2 });
    expect(guest.ok).toBe(true);
    if (guest.ok) expect(guest.claim.revocable_device_count).toBe(0);
    const still = planCockpitRevokeDevice({ reducedMotion: true });
    expect(still.ok).toBe(true);
    if (still.ok) {
      expect(still.claim.enabled).toBe(false);
      expect(still.layout).toEqual([]);
    }
    expect(planCockpitRevokeDevice({ signedIn: "yes" } as any).ok)
      .toBe(false);
    expect(planCockpitRevokeDevice({ bad: 1 } as any).ok).toBe(false);
    expect(planCockpitRevokeDevice(
      { signedIn: true, deviceCount: 1, revocableDeviceCount: 1 }).ok)
      .toBe(false);
    expect(planCockpitRevokeDevice({ tier: "gold" }).ok).toBe(false);
  });
});
