import { describe, expect, it } from "vitest";
import {
  currentTrustedDeviceClaim, planCockpitTrustedDevice,
  trustedDeviceLayout, trustedDeviceSummary,
  validateTrustedDeviceClaim,
} from "../../src/lib/cockpit-trusted-device-core";

const clone = () => structuredClone(currentTrustedDeviceClaim()) as any;
const signedIn = () => {
  const c = clone();
  c.signed_in = true; c.tier = "entry";
  c.device_count = 3; c.trusted_device_count = 2;
  c.expired_trusted_count = 1; c.max_trusted_devices = 5;
  c.current_device_trusted = true;
  c.add_trusted_available = true; c.revoke_trusted_available = true;
  c.sections = c.sections.map((e: any) => ({ ...e, locked: false }));
  return c;
};

describe("cockpit-trusted-device-core", () => {
  it("当前访客声明合法/布局/摘要", () => {
    const c = currentTrustedDeviceClaim();
    expect(validateTrustedDeviceClaim(c)).toEqual({
      ok: true, facade_ready: false, defects: [],
    });
    expect(trustedDeviceLayout(c)).toEqual([
      ["trusted-list"], ["add-trusted"],
    ]);
    expect(trustedDeviceSummary(c)).toContain("暂无可信设备");
    expect(trustedDeviceSummary(signedIn())).toContain("可信2/5");
  });
  it("边界: 上限/期限/列/白名单/徽章", () => {
    const c = signedIn();
    c.max_trusted_devices = 999; c.trust_days = 365; c.columns = 4;
    c.whitelist_tool_count = 0; c.sections[0].badge_count = 999;
    expect(validateTrustedDeviceClaim(c).ok).toBe(true);
    for (const [k, v] of [["max_trusted_devices", 0],
      ["max_trusted_devices", 1000], ["trust_days", 0],
      ["trust_days", 366], ["columns", 0], ["columns", 5],
      ["whitelist_tool_count", 6], ["device_count", 1000]] as const) {
      const b = signedIn(); b[k] = v;
      expect(validateTrustedDeviceClaim(b).ok, `${k}=${v}`).toBe(false);
    }
    const b = signedIn(); b.sections[1].badge_count = -1;
    expect(validateTrustedDeviceClaim(b).ok).toBe(false);
  });
  it("冒充数拒", () => {
    for (const v of ["2", Number.NaN, Number.POSITIVE_INFINITY, true, 1.5]) {
      const b = signedIn(); b.trusted_device_count = v;
      expect(validateTrustedDeviceClaim(b).ok).toBe(false);
      const d = signedIn(); d.trust_days = v;
      expect(validateTrustedDeviceClaim(d).ok).toBe(false);
    }
  });
  it("计数对版", () => {
    const a = signedIn(); a.trusted_device_count = 4;
    expect(validateTrustedDeviceClaim(a).defects)
      .toContain("trusted-count-exceeds-device-count");
    const b = signedIn(); b.max_trusted_devices = 1;
    b.add_trusted_available = false;
    expect(validateTrustedDeviceClaim(b).defects)
      .toContain("trusted-count-exceeds-max-trusted");
    const d = signedIn(); d.expired_trusted_count = 3;
    expect(validateTrustedDeviceClaim(d).defects)
      .toContain("expired-count-exceeds-trusted-count");
    const e = signedIn(); e.trusted_device_count = 5; e.device_count = 5;
    expect(validateTrustedDeviceClaim(e).defects)
      .toContain("add-trusted-at-limit");
    const f = signedIn(); f.trusted_device_count = 0;
    f.expired_trusted_count = 0; f.current_device_trusted = false;
    expect(validateTrustedDeviceClaim(f).defects)
      .toContain("revoke-without-trusted-device");
    const g = signedIn(); g.trusted_device_count = 0;
    g.expired_trusted_count = 0; g.revoke_trusted_available = false;
    expect(validateTrustedDeviceClaim(g).defects)
      .toContain("current-trusted-not-counted");
  });
  it("访客冒充与已登录无设备拒", () => {
    for (const mut of [
      (c: any) => { c.device_count = 1; },
      (c: any) => { c.trusted_device_count = 1; },
      (c: any) => { c.expired_trusted_count = 1; },
      (c: any) => { c.tier = "mid"; },
      (c: any) => { c.active_section = "verification"; },
      (c: any) => { c.current_device_trusted = true; },
      (c: any) => { c.add_trusted_available = true; },
      (c: any) => { c.revoke_trusted_available = true; },
    ]) { const b = clone(); mut(b);
      expect(validateTrustedDeviceClaim(b).ok).toBe(false); }
    const a = signedIn(); a.device_count = 0;
    a.trusted_device_count = 0; a.expired_trusted_count = 0;
    a.current_device_trusted = false;
    a.add_trusted_available = false; a.revoke_trusted_available = false;
    expect(validateTrustedDeviceClaim(a).defects)
      .toContain("signed-in-without-device");
  });
  it("OAuth/scope/凭证/验证/永久/可配置钉死", () => {
    for (const [k, v] of [
      ["primary_method", "token"], ["scopes", ["mcp:read", "mcp:write"]],
      ["scopes", []], ["write_scope_enabled", true],
      ["stores_credential_value", true], ["shows_credential_value", true],
      ["stores_raw_fingerprint", true], ["configurable", false],
      ["user_verification_required", false], ["permanent_trust", true],
    ] as const) {
      const b = signedIn(); b[k] = v;
      expect(validateTrustedDeviceClaim(b).ok, k).toBe(false);
    }
  });
  it("非boolean与未知档/节/锁定active拒", () => {
    for (const [k, v] of [["enabled", 1], ["signed_in", "true"],
      ["current_device_trusted", 0], ["tier", "ENTRY"],
      ["tier", "vip"], ["active_section", "trusted"]] as const) {
      const b = signedIn(); b[k] = v;
      expect(validateTrustedDeviceClaim(b).ok, k).toBe(false);
    }
    const b = signedIn(); b.active_section = "revoke-trusted";
    b.sections[3].locked = true;
    expect(validateTrustedDeviceClaim(b).defects)
      .toContain("active-section-locked");
    const d = clone(); d.sections[0].locked = true;
    expect(validateTrustedDeviceClaim(d).defects)
      .toContain("trusted-list-claimed-locked");
  });
  it("facade/accepted/purchasable/price冒充拒", () => {
    for (const [k, v] of [["facade_ready", true], ["accepted", true],
      ["purchasable", true], ["price", 0], ["price", 99]] as const) {
      const b = clone(); b[k] = v;
      expect(validateTrustedDeviceClaim(b).ok, k).toBe(false);
    }
  });
  it("缺失多余同形字零宽全角Symbol键拒含条目级", () => {
    const a = clone(); delete a.tier;
    expect(validateTrustedDeviceClaim(a).ok).toBe(false);
    const b = clone(); b.extra = 1;
    expect(validateTrustedDeviceClaim(b).ok).toBe(false);
    const c = clone(); c["accepтed"] = false;
    expect(validateTrustedDeviceClaim(c).ok).toBe(false);
    const d = clone(); d["​enabled"] = true;
    expect(validateTrustedDeviceClaim(d).ok).toBe(false);
    const e = clone(); e["ｅｎａｂｌｅｄ"] = true;
    expect(validateTrustedDeviceClaim(e).ok).toBe(false);
    const f = clone(); f[Symbol("x")] = 1;
    expect(validateTrustedDeviceClaim(f).ok).toBe(false);
    const g = clone(); g.sections[0]["lockeԁ"] = false;
    expect(validateTrustedDeviceClaim(g).ok).toBe(false);
    const h = clone(); h.sections[0].extra = 1;
    expect(validateTrustedDeviceClaim(h).ok).toBe(false);
  });
  it("节顺序标签条数钉死", () => {
    const a = clone(); a.sections = a.sections.slice(0, 3);
    expect(validateTrustedDeviceClaim(a).ok).toBe(false);
    const b = clone();
    [b.sections[0], b.sections[1]] = [b.sections[1], b.sections[0]];
    expect(validateTrustedDeviceClaim(b).ok).toBe(false);
    const c = clone(); c.sections[2].label_zh = "验证";
    expect(validateTrustedDeviceClaim(c).ok).toBe(false);
  });
  it("非对象fail-closed与disabled空", () => {
    for (const v of [null, undefined, 42, "x", [], () => 1]) {
      expect(validateTrustedDeviceClaim(v).ok).toBe(false);
      expect(trustedDeviceLayout(v)).toEqual([]);
      expect(trustedDeviceSummary(v)).toBe("");
    }
    const c = clone(); c.enabled = false;
    expect(validateTrustedDeviceClaim(c).ok).toBe(true);
    expect(trustedDeviceLayout(c)).toEqual([]);
    expect(trustedDeviceSummary(c)).toBe("");
  });
  it("plan严格与reducedMotion", () => {
    const p = planCockpitTrustedDevice({
      signedIn: true, tier: "mid", maxTrustedDevices: 5,
      trustDays: 90, columns: 2,
    });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.claim.device_count).toBe(1);
      expect(p.price).toBeNull(); expect(p.purchasable).toBe(false);
      expect(p.summary_zh).toContain("期限90天");
    }
    expect(planCockpitTrustedDevice({ tier: "mid" }).ok).toBe(false);
    expect(planCockpitTrustedDevice({ trustDays: 0 }).ok).toBe(false);
    expect(planCockpitTrustedDevice({ signedIn: "yes" as any }).ok)
      .toBe(false);
    expect(planCockpitTrustedDevice({ bogus: 1 } as any).ok).toBe(false);
    const r = planCockpitTrustedDevice({ reducedMotion: true });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.summary_zh).toContain("静止");
  });
});
