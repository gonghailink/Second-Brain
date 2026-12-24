import { describe, expect, it } from "vitest";
import {
  CONTROL_DENSITY_MODES, controlSettingsToggles,
  currentControlSettingsClaim, planCockpitControlSettings,
  validateControlSettingsClaim,
} from "../../src/lib/cockpit-control-settings-core";

const good = () => ({ ...currentControlSettingsClaim() });

describe("cockpit-control-settings-core 严格校验", () => {
  it("当前声明过, 开关表矩阵+灰锁", () => {
    expect(validateControlSettingsClaim(good()).ok).toBe(true);
    const t = controlSettingsToggles(good());
    expect(t).toHaveLength(5);
    expect(t[4]).toEqual({ id: "matrix-plus", on: false, locked: true });
  });
  it("三档密度逐一过, 大小写/未知拒", () => {
    for (const m of CONTROL_DENSITY_MODES) {
      expect(validateControlSettingsClaim(
        { ...good(), density_mode: m }).ok).toBe(true);
    }
    for (const m of ["Comfortable", "dense", "", 1, null]) {
      expect(validateControlSettingsClaim(
        { ...good(), density_mode: m }).ok).toBe(false);
    }
  });
  it("八开关严 boolean, 1/0/'true' 冒充拒", () => {
    for (const k of ["enabled", "motion_enabled", "sound_enabled",
      "haptics_enabled", "chart_self_setting", "reduced_motion"]) {
      for (const v of [1, 0, "true", null]) {
        expect(validateControlSettingsClaim(
          { ...good(), [k]: v }).ok).toBe(false);
      }
    }
  });
  it("声音无手势门拒, 有门过", () => {
    expect(validateControlSettingsClaim({ ...good(),
      sound_enabled: true, sound_requires_gesture: false }).ok).toBe(false);
    expect(validateControlSettingsClaim({ ...good(),
      sound_enabled: true }).ok).toBe(true);
  });
  it("reduced_motion 动效开拒, 关过", () => {
    expect(validateControlSettingsClaim({ ...good(),
      reduced_motion: true }).ok).toBe(false);
    expect(validateControlSettingsClaim({ ...good(),
      reduced_motion: true, motion_enabled: false }).ok).toBe(true);
  });
  it("矩阵+声称开放/弹窗锚错位拒", () => {
    expect(validateControlSettingsClaim({ ...good(),
      matrix_plus_locked: false }).ok).toBe(false);
    for (const a of ["below-input", "center", "Above-Input"]) {
      expect(validateControlSettingsClaim({ ...good(),
        popup_anchor: a }).ok).toBe(false);
    }
  });
  it("facade/accepted/price 冒充拒", () => {
    for (const patch of [{ facade_ready: true }, { accepted: true },
      { price: 0 }, { price: "null" }, { facade_ready: 0 }]) {
      expect(validateControlSettingsClaim(
        { ...good(), ...patch }).ok).toBe(false);
    }
  });
  it("缺失/多余/同形字/零宽/全角键拒", () => {
    const { enabled: _e, ...missing } = good();
    expect(validateControlSettingsClaim(missing).ok).toBe(false);
    expect(validateControlSettingsClaim(
      { ...good(), purchasable: true }).ok).toBe(false);
    expect(validateControlSettingsClaim(
      { ...good(), "еnabled": true }).ok).toBe(false);
    expect(validateControlSettingsClaim(
      { ...good(), "enabled​": true }).ok).toBe(false);
    expect(validateControlSettingsClaim(
      { ...good(), "ｅｎａｂｌｅｄ": true }).ok).toBe(false);
  });
  it("非对象 fail-closed, disabled 开关表空", () => {
    for (const v of [null, [], "x", 42, undefined]) {
      expect(validateControlSettingsClaim(v).ok).toBe(false);
    }
    expect(controlSettingsToggles({ ...good(), enabled: false }))
      .toEqual([]);
    expect(controlSettingsToggles({ bad: 1 })).toEqual([]);
  });
  it("plan 严格: reducedMotion 关动效, 坏键/坏密度拒", () => {
    const p = planCockpitControlSettings({ reducedMotion: true });
    expect(p.ok).toBe(true);
    if (p.ok) expect(p.claim.motion_enabled).toBe(false);
    expect(planCockpitControlSettings(
      { densityMode: "dense" }).ok).toBe(false);
    expect(planCockpitControlSettings(
      // @ts-expect-error 坏键
      { sound: true }).ok).toBe(false);
    expect(planCockpitControlSettings(
      // @ts-expect-error 非 boolean
      { soundEnabled: 1 }).ok).toBe(false);
  });
});
