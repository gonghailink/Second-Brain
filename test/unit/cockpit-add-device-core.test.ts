import { describe, expect, it } from "vitest";
import {
  addDeviceLayout, addDeviceSummary, currentAddDeviceClaim,
  planCockpitAddDevice, validateAddDeviceClaim,
} from "../../src/lib/cockpit-add-device-core";

const clone = () => structuredClone(currentAddDeviceClaim()) as any;
const signedIn = () => {
  const c = clone();
  c.signed_in = true; c.tier = "entry";
  c.device_count = 2; c.max_devices = 5;
  c.pending_pairing_count = 1; c.added_device_count = 1;
  c.add_available = true; c.scan_available = true; c.code_available = true;
  c.sections = c.sections.map((e: any) => ({ ...e, locked: false }));
  return c;
};

describe("cockpit-add-device-core", () => {
  it("当前访客声明合法/布局/摘要", () => {
    const c = currentAddDeviceClaim();
    expect(validateAddDeviceClaim(c)).toEqual({
      ok: true, facade_ready: false, defects: [],
    });
    expect(addDeviceLayout(c)).toEqual([["add-device"], ["scan-pair"]]);
    expect(addDeviceSummary(c)).toContain("暂无可添加设备");
    expect(addDeviceSummary(signedIn())).toContain("设备2/5");
    expect(addDeviceSummary(signedIn())).toContain("配对1待确认");
  });
  it("边界: 上限/有效期/尝试/列/白名单/徽章", () => {
    const c = signedIn();
    c.max_devices = 999; c.pairing_ttl_minutes = 60; c.max_attempts = 10;
    c.columns = 4; c.whitelist_tool_count = 0;
    c.sections[0].badge_count = 999;
    expect(validateAddDeviceClaim(c).ok).toBe(true);
    for (const [k, v] of [["max_devices", 0], ["max_devices", 1000],
      ["pairing_ttl_minutes", 0], ["pairing_ttl_minutes", 61],
      ["max_attempts", 0], ["max_attempts", 11], ["columns", 0],
      ["columns", 5], ["whitelist_tool_count", 6],
      ["device_count", 1000]] as const) {
      const bad = signedIn(); bad[k] = v;
      expect(validateAddDeviceClaim(bad).ok, `${k}=${v}`).toBe(false);
    }
  });
  it("冒充数与非 boolean 拒", () => {
    for (const v of ["2", Number.NaN, Number.POSITIVE_INFINITY, true, 1.5]) {
      const c = signedIn(); c.device_count = v;
      expect(validateAddDeviceClaim(c).ok).toBe(false);
    }
    for (const k of ["enabled", "signed_in", "add_available",
      "scan_available", "code_available"]) {
      const c = signedIn(); c[k] = 1;
      expect(validateAddDeviceClaim(c).ok, k).toBe(false);
    }
  });
  it("计数对版: 超上限/added 超 device/pending 无方法", () => {
    const over = signedIn(); over.device_count = 6;
    expect(validateAddDeviceClaim(over).defects)
      .toContain("device-count-exceeds-max-devices");
    const added = signedIn(); added.added_device_count = 3;
    expect(validateAddDeviceClaim(added).defects)
      .toContain("added-count-exceeds-device-count");
    const pending = signedIn();
    pending.scan_available = false; pending.code_available = false;
    expect(validateAddDeviceClaim(pending).defects)
      .toContain("pending-pairing-without-method");
    const oneMethod = signedIn(); oneMethod.code_available = false;
    expect(validateAddDeviceClaim(oneMethod).ok).toBe(true);
  });
  it("访客冒充与已登录无设备/达上限添加拒", () => {
    for (const mutate of [
      (c: any) => { c.device_count = 1; },
      (c: any) => { c.pending_pairing_count = 1; c.scan_available = true; },
      (c: any) => { c.add_available = true; },
      (c: any) => { c.tier = "entry"; },
      (c: any) => { c.active_section = "scan-pair"; },
    ]) {
      const c = clone(); mutate(c);
      expect(validateAddDeviceClaim(c).ok).toBe(false);
    }
    const noDevice = signedIn();
    noDevice.device_count = 0; noDevice.added_device_count = 0;
    expect(validateAddDeviceClaim(noDevice).defects)
      .toContain("signed-in-without-device");
    const atLimit = signedIn(); atLimit.device_count = 5;
    expect(validateAddDeviceClaim(atLimit).defects)
      .toContain("add-at-device-limit");
    const scanOnly = signedIn();
    scanOnly.add_available = false; scanOnly.pending_pairing_count = 0;
    expect(validateAddDeviceClaim(scanOnly).defects)
      .toContain("scan-available-without-add");
  });
  it("OAuth/scope/凭证/验证/单次/自动信任钉死", () => {
    for (const [k, v] of [["primary_method", "token"],
      ["scopes", ["mcp:read", "mcp:write"]],
      ["write_scope_enabled", true],
      ["stores_credential_value", true],
      ["shows_credential_value", true],
      ["stores_raw_fingerprint", true],
      ["stores_pairing_code", true],
      ["configurable", false],
      ["user_verification_required", false],
      ["both_sides_confirmation_required", false],
      ["pairing_code_single_use", false],
      ["auto_trust_on_add", true],
      ["permanent_trust", true]] as const) {
      const c = signedIn(); c[k] = v;
      expect(validateAddDeviceClaim(c).ok, k).toBe(false);
    }
  });
  it("facade/accepted/purchasable/price 冒充拒", () => {
    for (const [k, v] of [["facade_ready", true], ["accepted", true],
      ["purchasable", true], ["price", 0]] as const) {
      const c = clone(); c[k] = v;
      expect(validateAddDeviceClaim(c).ok, k).toBe(false);
    }
  });
  it("缺失多余同形字零宽全角 Symbol 键拒 (含条目级)", () => {
    const missing = clone(); delete missing.accepted;
    expect(validateAddDeviceClaim(missing).ok).toBe(false);
    const extra = clone(); extra.extra_key = 1;
    expect(validateAddDeviceClaim(extra).ok).toBe(false);
    // 西里尔 т (U+0442) 伪装 accepted 的 t
    const homoglyph = clone();
    homoglyph["accep\u0442ed"] = false; delete homoglyph.accepted;
    expect(validateAddDeviceClaim(homoglyph).ok).toBe(false);
    // 西里尔 ԁ (U+0501) 伪装 add_available 的 d
    const homoglyph2 = clone();
    homoglyph2["a\u0501d_available"] = false; delete homoglyph2.add_available;
    expect(validateAddDeviceClaim(homoglyph2).ok).toBe(false);
    const zeroWidth = clone();
    zeroWidth["accep​ted"] = false; delete zeroWidth.accepted;
    expect(validateAddDeviceClaim(zeroWidth).ok).toBe(false);
    const fullwidth = clone();
    fullwidth["ａccepted"] = false; delete fullwidth.accepted;
    expect(validateAddDeviceClaim(fullwidth).ok).toBe(false);
    const symbol = clone(); symbol[Symbol("x")] = 1;
    expect(validateAddDeviceClaim(symbol).ok).toBe(false);
    const entryBad = clone(); entryBad.sections[0].extra = 1;
    expect(validateAddDeviceClaim(entryBad).ok).toBe(false);
    const entryHomo = clone();
    entryHomo.sections[0]["badge_coun\u0442"] = 0;
    delete entryHomo.sections[0].badge_count;
    expect(validateAddDeviceClaim(entryHomo).ok).toBe(false);
  });
  it("节顺序标签条数钉死与添加节未锁定/active 锁定拒", () => {
    const swapped = clone();
    [swapped.sections[1], swapped.sections[2]] =
      [swapped.sections[2], swapped.sections[1]];
    expect(validateAddDeviceClaim(swapped).ok).toBe(false);
    const relabel = clone(); relabel.sections[0].label_zh = "新增设备";
    expect(validateAddDeviceClaim(relabel).ok).toBe(false);
    const short = clone(); short.sections = short.sections.slice(0, 3);
    expect(validateAddDeviceClaim(short).ok).toBe(false);
    const lockedFirst = clone(); lockedFirst.sections[0].locked = true;
    expect(validateAddDeviceClaim(lockedFirst).defects)
      .toContain("add-device-claimed-locked");
    const activeLocked = signedIn();
    activeLocked.active_section = "pair-code";
    activeLocked.sections[2].locked = true;
    expect(validateAddDeviceClaim(activeLocked).defects)
      .toContain("active-section-locked");
    const unknownTier = signedIn(); unknownTier.tier = "ENTRY";
    expect(validateAddDeviceClaim(unknownTier).ok).toBe(false);
  });
  it("非对象 fail-closed 与 disabled 空", () => {
    for (const v of [null, undefined, 42, "x", [], () => 1]) {
      expect(validateAddDeviceClaim(v).ok).toBe(false);
      expect(addDeviceLayout(v)).toEqual([]);
      expect(addDeviceSummary(v)).toBe("");
    }
    const off = clone(); off.enabled = false;
    expect(validateAddDeviceClaim(off).ok).toBe(true);
    expect(addDeviceLayout(off)).toEqual([]);
    expect(addDeviceSummary(off)).toBe("");
  });
  it("plan 严格与 signedIn 解锁/达上限/reducedMotion", () => {
    const guest = planCockpitAddDevice();
    expect(guest.ok).toBe(true);
    if (guest.ok) {
      expect(guest.claim.add_available).toBe(false);
      expect(guest.layout).toEqual([["add-device"], ["scan-pair"]]);
    }
    const user = planCockpitAddDevice({
      signedIn: true, tier: "mid", maxDevices: 5, columns: 2,
    });
    expect(user.ok).toBe(true);
    if (user.ok) {
      expect(user.claim.device_count).toBe(1);
      expect(user.claim.add_available).toBe(true);
      expect(user.claim.scan_available).toBe(true);
      expect(user.layout).toEqual([
        ["add-device", "scan-pair"], ["pair-code", "add-history"],
      ]);
      expect(user.summary_zh).toContain("设备1/5");
    }
    const atLimit = planCockpitAddDevice({ signedIn: true, maxDevices: 1 });
    expect(atLimit.ok).toBe(true);
    if (atLimit.ok) expect(atLimit.claim.add_available).toBe(false);
    expect(planCockpitAddDevice({ signedIn: true, tier: "free" }).ok)
      .toBe(true);
    expect(planCockpitAddDevice({ tier: "entry" }).ok).toBe(false);
    expect(planCockpitAddDevice({ maxDevices: 0 }).ok).toBe(false);
    expect(planCockpitAddDevice({ pairingTtlMinutes: 61 }).ok).toBe(false);
    expect(planCockpitAddDevice({ bogus: 1 } as any).ok).toBe(false);
    expect(planCockpitAddDevice(
      { ["activeSection".replace("t", "\u0442")]: "scan-pair" } as any).ok)
      .toBe(false);
    expect(planCockpitAddDevice({ signedIn: 1 } as any).ok).toBe(false);
    const quiet = planCockpitAddDevice({ reducedMotion: true });
    expect(quiet.ok).toBe(true);
    if (quiet.ok) {
      expect(quiet.claim.enabled).toBe(false);
      expect(quiet.layout).toEqual([]);
    }
  });
});
