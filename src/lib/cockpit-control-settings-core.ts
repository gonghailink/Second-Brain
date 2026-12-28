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
  ok: boolean; facade_ready: false; sellable: 0; defects: string[];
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

// Own-face snapshot: only own enumerable data descriptors count,
// read once. Inherited fields read absent (never impersonate a
// declared control-settings claim), accessors are never invoked,
// and hidden/symbol/ghost keys reject by name.
type OwnSnap = {
  fields: Map<string, unknown>;
  defects: string[];
};
function ownSnapshot(
  input: unknown, allowed: ReadonlySet<string>,
  exactCase = true,
): OwnSnap | null {
  if (typeof input !== "object" || input === null ||
      Array.isArray(input)) return null;
  const fields = new Map<string, unknown>();
  const defects: string[] = [];
  const seen = new Set<string>();
  let keys: PropertyKey[];
  try {
    keys = Reflect.ownKeys(input);
  } catch {
    return { fields, defects: ["snapshot-failed"] };
  }
  for (const k of keys) {
    if (typeof k !== "string") {
      defects.push(`bad-key:${String(k)}`);
      continue;
    }
    const folded = foldKey(k);
    const canonical = exactCase ? k === folded
      : k.toLowerCase() === folded;
    if (!canonical || !allowed.has(k)) {
      defects.push(`bad-key:${k}`);
    }
    if (seen.has(folded)) defects.push(`dup-key:${folded}`);
    seen.add(folded);
    let d: PropertyDescriptor | undefined;
    try {
      d = Object.getOwnPropertyDescriptor(input, k);
    } catch {
      defects.push(`bad-key:${k}`);
      continue;
    }
    if (!d || !d.enumerable) {
      defects.push(`bad-key:${k}`);
      continue;
    }
    if (!("value" in d)) {
      defects.push(`accessor:${k}`);
      continue;
    }
    if (allowed.has(k) && canonical) fields.set(k, d.value);
  }
  return { fields, defects };
}

/** 严格校验控制-设置声明. 精确键集 (多余/缺失/同形字含西里尔
 *  т·ԁ/零宽/全角伪装键拒, 折叠查重); 八开关严格 boolean;
 *  density_mode 三档白名单 (大小写敏感); 声音开必须手势门
 *  (无手势不冒充能响); reduced_motion 时动效恒关; 矩阵+恒灰锁
 *  (未开放不冒充); popup_anchor 恒 above-input (弹窗输入框上方
 *  不遮输入/按钮); facade_ready/accepted 恒严格 false, price 恒
 *  null. Fail-closed, 不抛错. */
function validateWithFields(input: unknown): {
  verdict: ControlSettingsVerdict;
  fields: Map<string, unknown>;
} {
  const snap = ownSnapshot(input, ALLOWED_KEYS);
  if (!snap) {
    return {
      verdict: {
        ok: false, facade_ready: false, sellable: 0,
        defects: ["not-object"],
      },
      fields: new Map(),
    };
  }
  const defects = [...snap.defects];
  const rec = snap.fields;
  const done = () => ({
    verdict: {
      ok: defects.length === 0,
      facade_ready: false as const,
      sellable: 0 as const,
      defects,
    },
    fields: rec,
  });
  for (const k of ALLOWED_KEYS) {
    if (!rec.has(k) && !defects.includes(`accessor:${k}`)) {
      defects.push(`missing:${k}`);
    }
  }
  for (const k of BOOL_KEYS) {
    if (rec.has(k) && typeof rec.get(k) !== "boolean") {
      defects.push(`${k}-not-boolean`);
    }
  }
  if (rec.has("density_mode") &&
      !(CONTROL_DENSITY_MODES as readonly string[])
        .includes(rec.get("density_mode") as string)) {
    defects.push("density-mode-not-allowed");
  }
  if (rec.get("sound_enabled") === true &&
      rec.get("sound_requires_gesture") !== true) {
    defects.push("sound-without-gesture-gate");
  }
  if (rec.get("reduced_motion") === true &&
      rec.get("motion_enabled") === true) {
    defects.push("motion-while-reduced-motion");
  }
  if (rec.has("matrix_plus_locked") &&
      rec.get("matrix_plus_locked") !== true) {
    defects.push("matrix-plus-claimed-open");
  }
  if (rec.has("popup_anchor") &&
      rec.get("popup_anchor") !== "above-input") {
    defects.push("popup-anchor-not-above-input");
  }
  if (rec.has("facade_ready") && rec.get("facade_ready") !== false) {
    defects.push("facade-claimed-ready");
  }
  if (rec.has("accepted") && rec.get("accepted") !== false) {
    defects.push("accepted-claimed");
  }
  if (rec.has("price") && rec.get("price") !== null) {
    defects.push("price-claimed");
  }
  return done();
}

export function validateControlSettingsClaim(
  input: unknown,
): ControlSettingsVerdict {
  return validateWithFields(input).verdict;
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
  // 只吃校验同一快照, 不再回读原对象 (防校验后二次读 TOCTOU).
  const { verdict, fields } = validateWithFields(claim);
  if (!verdict.ok) return [];
  if (fields.get("enabled") !== true) return [];
  return [
    { id: "motion", on: fields.get("motion_enabled") as boolean, locked: false },
    { id: "sound", on: fields.get("sound_enabled") as boolean, locked: false },
    { id: "haptics", on: fields.get("haptics_enabled") as boolean, locked: false },
    { id: "chart-self-setting", on: fields.get("chart_self_setting") as boolean, locked: false },
    { id: "matrix-plus", on: false, locked: true },
  ];
}

/** 规划控制-设置: opts 精确键集严格校验, reducedMotion 关动效,
 *  soundEnabled 开声音 (手势门恒开). 非法 ok=false+reason. */
export function planCockpitControlSettings(opts: {
  densityMode?: string; reducedMotion?: boolean; soundEnabled?: boolean;
} = {}) {
  const fail = (reason: string) =>
    ({
      ok: false as const, reason, facade_ready: false as const,
      sellable: 0 as const, price: null,
    });
  const allowed = new Set(["densityMode", "reducedMotion", "soundEnabled"]);
  // camelCase 合法键只比小写折叠形, 同形字/零宽/全角仍被挡;
  // 继承字段读缺席, accessor/hidden/symbol/ghost 整单拒.
  const snap = ownSnapshot(opts, allowed, false);
  if (!snap) return fail("opts-not-object");
  if (snap.defects.length > 0) return fail(snap.defects[0]);
  for (const k of ["reducedMotion", "soundEnabled"] as const) {
    const v = snap.fields.get(k);
    if (v !== undefined && typeof v !== "boolean") {
      return fail(`${k}-must-be-boolean`);
    }
  }
  const reducedMotion = snap.fields.get("reducedMotion") as
    boolean | undefined;
  const claim: ControlSettingsClaim = {
    ...currentControlSettingsClaim(),
    density_mode: (snap.fields.get("densityMode") as string | undefined)
      ?? "comfortable",
    reduced_motion: reducedMotion ?? false,
    motion_enabled: !(reducedMotion ?? false),
    sound_enabled: (snap.fields.get("soundEnabled") as boolean | undefined)
      ?? false,
  };
  const verdict = validateControlSettingsClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const, claim,
    toggles: controlSettingsToggles(claim),
    facade_ready: false as const, sellable: 0 as const,
    accepted: false as const,
    price: null, purchasable: false,
    summary_zh: `控制-设置 密度 ${claim.density_mode} · 动效 ${claim.motion_enabled ? "开" : "关"} · 矩阵+灰锁`,
  };
}
