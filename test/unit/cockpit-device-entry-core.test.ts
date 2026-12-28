import { describe, expect, it } from "vitest";
import {
  currentDeviceEntryClaim,
  deviceEntryLayout,
  deviceEntrySummary,
  planCockpitDeviceEntry,
  validateDeviceEntryClaim,
} from "../../src/lib/cockpit-device-entry-core";

const clone = () => structuredClone(currentDeviceEntryClaim()) as any;
const signedIn = () => {
  const c = clone();
  c.signed_in = true;
  c.tier = "entry";
  c.device_count = 2;
  c.active_device_count = 1;
  c.trusted_device_count = 1;
  c.max_devices = 2;
  c.remove_device_available = true;
  c.sections = c.sections.map((e: any) => ({ ...e, locked: false }));
  return c;
};

describe("cockpit-device-entry-core", () => {
  it("当前访客声明合法/布局/摘要", () => {
    const c = currentDeviceEntryClaim();
    expect(validateDeviceEntryClaim(c)).toEqual({
      ok: true, facade_ready: false, sellable: 0, defects: [],
    });
    expect(deviceEntryLayout(c)).toEqual([
      ["current-device"], ["signed-in-devices"],
    ]);
    expect(deviceEntrySummary(c)).toContain("暂无设备");
    expect(deviceEntrySummary(signedIn())).toContain("活跃1/2");
  });

  it("边界: 上限/列/白名单/徽章", () => {
    const c = signedIn();
    c.max_devices = 999; c.columns = 4; c.whitelist_tool_count = 0;
    c.sections[0].badge_count = 999;
    expect(validateDeviceEntryClaim(c).ok).toBe(true);
    for (const [k, v] of [["max_devices", 0], ["max_devices", 1000],
      ["columns", 0], ["columns", 5], ["whitelist_tool_count", 6],
      ["device_count", 1000]] as const) {
      const b = signedIn(); b[k] = v;
      expect(validateDeviceEntryClaim(b).ok, `${k}=${v}`).toBe(false);
    }
    const b = signedIn(); b.sections[1].badge_count = -1;
    expect(validateDeviceEntryClaim(b).ok).toBe(false);
  });

  it("越界非整数非有限冒充数拒", () => {
    for (const v of ["2", Number.NaN, Number.POSITIVE_INFINITY, true, 1.5]) {
      const b = signedIn(); b.device_count = v;
      expect(validateDeviceEntryClaim(b).ok).toBe(false);
      const d = signedIn(); d.max_devices = v;
      expect(validateDeviceEntryClaim(d).ok).toBe(false);
    }
  });

  it("计数对版: active/trusted/上限", () => {
    const a = signedIn(); a.active_device_count = 3;
    expect(validateDeviceEntryClaim(a).defects)
      .toContain("active-device-count-exceeds-device-count");
    const b = signedIn(); b.trusted_device_count = 3;
    expect(validateDeviceEntryClaim(b).defects)
      .toContain("trusted-device-count-exceeds-device-count");
    const d = signedIn(); d.device_count = 3;
    expect(validateDeviceEntryClaim(d).defects)
      .toContain("device-count-exceeds-max-devices");
  });

  it("访客冒充与已登录无设备拒", () => {
    for (const mut of [
      (c: any) => { c.device_count = 1; },
      (c: any) => { c.active_device_count = 1; },
      (c: any) => { c.trusted_device_count = 1; },
      (c: any) => { c.tier = "mid"; },
      (c: any) => { c.active_section = "device-limit"; },
      (c: any) => { c.remove_device_available = true; },
    ]) {
      const b = clone(); mut(b);
      expect(validateDeviceEntryClaim(b).ok).toBe(false);
    }
    const a = signedIn();
    a.device_count = 0; a.active_device_count = 0;
    a.trusted_device_count = 0; a.remove_device_available = false;
    expect(validateDeviceEntryClaim(a).defects)
      .toContain("signed-in-without-device");
    const b = signedIn(); b.active_device_count = 0;
    expect(validateDeviceEntryClaim(b).defects)
      .toContain("signed-in-without-active-device");
    const d = signedIn();
    d.device_count = 1; d.trusted_device_count = 0;
    expect(validateDeviceEntryClaim(d).defects)
      .toContain("remove-device-without-other-device");
  });

  it("OAuth主路/scope只读/凭证指纹/可配置/本机移除钉死", () => {
    for (const [k, v] of [
      ["primary_method", "token"], ["scopes", ["mcp:read", "mcp:write"]],
      ["scopes", []], ["write_scope_enabled", true],
      ["stores_credential_value", true], ["shows_credential_value", true],
      ["stores_raw_fingerprint", true], ["configurable", false],
      ["current_device_removable", true],
    ] as const) {
      const b = signedIn(); b[k] = v;
      expect(validateDeviceEntryClaim(b).ok, k).toBe(false);
    }
  });

  it("非boolean与未知档/节/锁定active拒", () => {
    for (const [k, v] of [["enabled", 1], ["signed_in", "true"],
      ["remove_device_available", 0], ["tier", "ENTRY"],
      ["tier", "vip"], ["active_section", "devices"]] as const) {
      const b = signedIn(); b[k] = v;
      expect(validateDeviceEntryClaim(b).ok, k).toBe(false);
    }
    const b = signedIn();
    b.active_section = "remove-device"; b.sections[3].locked = true;
    expect(validateDeviceEntryClaim(b).defects)
      .toContain("active-section-locked");
    const d = clone(); d.sections[0].locked = true;
    expect(validateDeviceEntryClaim(d).defects)
      .toContain("current-device-claimed-locked");
  });

  it("facade/accepted/purchasable/price冒充拒", () => {
    for (const [k, v] of [["facade_ready", true], ["accepted", true],
      ["purchasable", true], ["price", 0], ["price", 99]] as const) {
      const b = clone(); b[k] = v;
      expect(validateDeviceEntryClaim(b).ok, k).toBe(false);
    }
  });

  it("缺失多余同形字零宽全角Symbol键拒含条目级", () => {
    const a = clone(); delete a.tier;
    expect(validateDeviceEntryClaim(a).ok).toBe(false);
    const b = clone(); b.extra = 1;
    expect(validateDeviceEntryClaim(b).ok).toBe(false);
    const c = clone(); c["facade_ready".replace("t", "т")] = false;
    // facade_ready 无字母 t, 改用 accepted 的 t
    delete c["facade_ready".replace("t", "т")];
    c["accepтed"] = false;
    expect(validateDeviceEntryClaim(c).ok).toBe(false);
    const d = clone(); d["​enabled"] = true;
    expect(validateDeviceEntryClaim(d).ok).toBe(false);
    const e = clone(); e["ｅｎａｂｌｅｄ"] = true;
    expect(validateDeviceEntryClaim(e).ok).toBe(false);
    const f = clone(); f[Symbol("x")] = 1;
    expect(validateDeviceEntryClaim(f).ok).toBe(false);
    const g = clone(); g.sections[0]["lockeԁ"] = false;
    expect(validateDeviceEntryClaim(g).ok).toBe(false);
    const h = clone(); h.sections[0].extra = 1;
    expect(validateDeviceEntryClaim(h).ok).toBe(false);
  });

  it("节顺序标签条数钉死", () => {
    const a = clone(); a.sections = a.sections.slice(0, 3);
    expect(validateDeviceEntryClaim(a).ok).toBe(false);
    const b = clone();
    [b.sections[0], b.sections[1]] = [b.sections[1], b.sections[0]];
    expect(validateDeviceEntryClaim(b).ok).toBe(false);
    const c = clone(); c.sections[2].label_zh = "上限";
    expect(validateDeviceEntryClaim(c).ok).toBe(false);
  });

  it("非对象fail-closed与disabled空", () => {
    for (const v of [null, undefined, 42, "x", [], () => 1]) {
      expect(validateDeviceEntryClaim(v).ok).toBe(false);
      expect(deviceEntryLayout(v)).toEqual([]);
      expect(deviceEntrySummary(v)).toBe("");
    }
    const c = clone(); c.enabled = false;
    expect(validateDeviceEntryClaim(c).ok).toBe(true);
    expect(deviceEntryLayout(c)).toEqual([]);
    expect(deviceEntrySummary(c)).toBe("");
  });

  it("plan严格与reducedMotion", () => {
    const p = planCockpitDeviceEntry({ signedIn: true, tier: "mid", maxDevices: 5, columns: 2 });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.claim.device_count).toBe(1);
      expect(p.price).toBeNull();
      expect(p.purchasable).toBe(false);
      expect(p.summary_zh).toContain("上限5");
    }
    expect(planCockpitDeviceEntry({ tier: "mid" }).ok).toBe(false);
    expect(planCockpitDeviceEntry({ maxDevices: 0 }).ok).toBe(false);
    expect(planCockpitDeviceEntry({ signedIn: "yes" as any }).ok).toBe(false);
    expect(planCockpitDeviceEntry({ bogus: 1 } as any).ok).toBe(false);
    const r = planCockpitDeviceEntry({ reducedMotion: true });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.summary_zh).toContain("静止");
  });
});
