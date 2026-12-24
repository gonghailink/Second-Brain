// Cockpit control-settings core — 控制-设置 + 严格校验 (2026-12-24
// 最新界面设置显示第四节 控制-设置: 动效/声音/触感开关、密度、
// 六格自设定、矩阵+灰锁、弹窗锚定). Pure logic, no bindings.
// Facade NOT finished: facade_ready pinned strictly false — 未完成
// 不冒充. accepted=false, price=null. Not deployed.
export const CONTROL_DENSITY_MODES = [
  "compact", "comfortable", "spacious",
] as const;
export type ControlDensityMode = (typeof CONTROL_DENSITY_MODES)[number];

export interface ControlSettingsClaim {
  enabled: boolean;
  motion_enabled: boolean;
  sound_enabled: boolean;
  sound_requires_gesture: boolean;
  haptics_enabled: boolean;
  density_mode: string;
  chart_self_setting: boolean;
  matrix_plus_locked: boolean;
  popup_anchor: string;
  reduced_motion: boolean;
  facade_ready: boolean;
  accepted: boolean;
  price: number | null;
}
export interface ControlSettingsVerdict {
  ok: boolean; facade_ready: false; defects: string[];
}
const FOLD: Record<string, string> = {
  "а": "a", "с": "c", "е": "e", "о": "o", "р": "p", "х": "x",
  "у": "y", "і": "i", "ј": "j", "ѕ": "s", "т": "t", "ԁ": "d",
};
function foldKey(k: string): string {
  let out = "";
  for (const ch of k.normalize("NFKC")) {
    if ("​‌‍﻿".includes(ch)) continue;
    out += FOLD[ch] ?? FOLD[ch.toLowerCase()] ?? ch;
  }
  return out.toLowerCase();
}
const ALLOWED_KEYS = new Set([
  "enabled", "motion_enabled", "sound_enabled", "sound_requires_gesture",
  "haptics_enabled", "density_mode", "chart_self_setting",
  "matrix_plus_locked", "popup_anchor", "reduced_motion",
  "facade_ready", "accepted", "price",
]);
const BOOL_KEYS = [
  "enabled", "motion_enabled", "sound_enabled", "sound_requires_gesture",
  "haptics_enabled", "chart_self_setting", "matrix_plus_locked",
  "reduced_motion",
];

/** 严格校验控制-设置声明. 精确键集 (多余/缺失/同形字含西里尔
 *  т·ԁ/零宽/全角伪装键拒, 折叠查重); 八开关严格 boolean;
 *  density_mode 三档白名单 (大小写敏感); 声音开必须手势门
 *  (无手势不冒充能响); reduced_motion 时动效恒关; 矩阵+恒灰锁
 *  (未开放不冒充); popup_anchor 恒 above-input (弹窗输入框上方
 *  不遮输入/按钮); facade_ready/accepted 恒严格 false, price 恒
 *  null. Fail-closed, 不抛错. */
export function validateControlSettingsClaim(
  input: unknown,
): ControlSettingsVerdict {
  const defects: string[] = [];
  const done = (): ControlSettingsVerdict =>
    ({ ok: defects.length === 0, facade_ready: false, defects });
  if (typeof input !== "object" || input === null || Array.isArray(input)) {
    defects.push("not-object"); return done();
  }
  const rec = input as Record<string, unknown>;
  const seen = new Set<string>();
  for (const k of Object.keys(rec)) {
    const folded = foldKey(k);
    if (k !== folded || !ALLOWED_KEYS.has(k)) defects.push(`bad-key:${k}`);
    if (seen.has(folded)) defects.push(`dup-key:${folded}`);
    seen.add(folded);
  }
  for (const k of ALLOWED_KEYS) if (!(k in rec)) defects.push(`missing:${k}`);
  for (const k of BOOL_KEYS) {
    if (k in rec && typeof rec[k] !== "boolean") {
      defects.push(`${k}-not-boolean`);
    }
  }
  if ("density_mode" in rec &&
      !(CONTROL_DENSITY_MODES as readonly string[])
        .includes(rec.density_mode as string)) {
    defects.push("density-mode-not-allowed");
  }
  if (rec.sound_enabled === true && rec.sound_requires_gesture !== true) {
    defects.push("sound-without-gesture-gate");
  }
  if (rec.reduced_motion === true && rec.motion_enabled === true) {
    defects.push("motion-while-reduced-motion");
  }
  if ("matrix_plus_locked" in rec && rec.matrix_plus_locked !== true) {
    defects.push("matrix-plus-claimed-open");
  }
  if ("popup_anchor" in rec && rec.popup_anchor !== "above-input") {
    defects.push("popup-anchor-not-above-input");
  }
  if ("facade_ready" in rec && rec.facade_ready !== false) {
    defects.push("facade-claimed-ready");
  }
  if ("accepted" in rec && rec.accepted !== false) {
    defects.push("accepted-claimed");
  }
  if ("price" in rec && rec.price !== null) defects.push("price-claimed");
  return done();
}

/** 当前默认: 动效开、声音关 (用户开关才响)、触感开、舒适密度、
 *  六格自设定开、矩阵+灰锁、弹窗上方锚定. */
export function currentControlSettingsClaim(): ControlSettingsClaim {
  return {
    enabled: true, motion_enabled: true, sound_enabled: false,
    sound_requires_gesture: true, haptics_enabled: true,
    density_mode: "comfortable", chart_self_setting: true,
    matrix_plus_locked: true, popup_anchor: "above-input",
    reduced_motion: false, facade_ready: false, accepted: false,
    price: null,
  };
}

/** 控制开关清单: 合法启用才出开关状态表, 非法/disabled 返空数组
 *  (fail-closed, 不假装开关已生效); 矩阵+恒 locked. */
export function controlSettingsToggles(claim: unknown) {
  if (!validateControlSettingsClaim(claim).ok) return [];
  const c = claim as ControlSettingsClaim;
  if (!c.enabled) return [];
  return [
    { id: "motion", on: c.motion_enabled, locked: false },
    { id: "sound", on: c.sound_enabled, locked: false },
    { id: "haptics", on: c.haptics_enabled, locked: false },
    { id: "chart-self-setting", on: c.chart_self_setting, locked: false },
    { id: "matrix-plus", on: false, locked: true },
  ];
}

/** 规划控制-设置: opts 精确键集严格校验, reducedMotion 关动效,
 *  soundEnabled 开声音 (手势门恒开). 非法 ok=false+reason. */
export function planCockpitControlSettings(opts: {
  densityMode?: string; reducedMotion?: boolean; soundEnabled?: boolean;
} = {}) {
  const fail = (reason: string) =>
    ({ ok: false as const, reason, facade_ready: false as const, price: null });
  if (typeof opts !== "object" || opts === null || Array.isArray(opts)) {
    return fail("opts-not-object");
  }
  const allowed = new Set(["densityMode", "reducedMotion", "soundEnabled"]);
  for (const k of Object.keys(opts)) {
    if (k.toLowerCase() !== foldKey(k) || !allowed.has(k)) {
      return fail(`bad-key:${k}`);
    }
  }
  for (const k of ["reducedMotion", "soundEnabled"] as const) {
    if (opts[k] !== undefined && typeof opts[k] !== "boolean") {
      return fail(`${k}-must-be-boolean`);
    }
  }
  const claim: ControlSettingsClaim = {
    ...currentControlSettingsClaim(),
    density_mode: opts.densityMode ?? "comfortable",
    reduced_motion: opts.reducedMotion ?? false,
    motion_enabled: !(opts.reducedMotion ?? false),
    sound_enabled: opts.soundEnabled ?? false,
  };
  const verdict = validateControlSettingsClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const, claim,
    toggles: controlSettingsToggles(claim),
    facade_ready: false as const, accepted: false as const,
    price: null, purchasable: false,
    summary_zh: `控制-设置 密度 ${claim.density_mode} · 动效 ${claim.motion_enabled ? "开" : "关"} · 矩阵+灰锁`,
  };
}
