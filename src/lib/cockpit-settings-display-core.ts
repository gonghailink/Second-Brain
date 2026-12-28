// Cockpit settings-display core — 设置显示 + 严格校验 (2026-12-24
// 最新界面中栏: 设置显示 主题/星云/光流/控制-设置四节、显示设置
// 总入口、六格自设定、六模板 Crystal 默认、浓度 100%). Pure logic,
// no bindings: settings-display claim the settings client applies.
// Facade is NOT finished: facade_ready pinned strictly false, any
// claim otherwise rejected — 未完成不冒充. accepted=false,
// price=null until Commander acceptance / James pricing. Not deployed.
export const SETTINGS_DISPLAY_SECTIONS = [
  "theme", "nebula", "light-flow", "control",
] as const;
export type SettingsDisplaySection =
  (typeof SETTINGS_DISPLAY_SECTIONS)[number];

export const SETTINGS_DISPLAY_THEMES = [
  "nebula-dark", "crystal-light", "system",
] as const;
export type SettingsDisplayTheme =
  (typeof SETTINGS_DISPLAY_THEMES)[number];

// 六模板与 chart-pref / design-template 对齐, Crystal 为默认.
export const SETTINGS_DISPLAY_TEMPLATES = [
  "crystal", "clear", "glass", "nebula", "aurora", "solid",
] as const;
export type SettingsDisplayTemplate =
  (typeof SETTINGS_DISPLAY_TEMPLATES)[number];

export interface SettingsDisplayClaim {
  enabled: boolean;
  sections: string[];
  theme: string;
  template: string;
  concentration: number;
  nebula_enabled: boolean;
  light_flow_enabled: boolean;
  self_setting_enabled: boolean;
  reduced_motion: boolean;
  facade_ready: boolean;
  accepted: boolean;
  price: number | null;
}

export interface SettingsDisplayVerdict {
  ok: boolean;
  facade_ready: false;
  sellable: 0;
  defects: string[];
}

// 同形字折叠: 西里尔/希腊/全角/零宽伪装键名一律规范化后比对.
const FOLD: Record<string, string> = {
  "а": "a", "с": "c", "е": "e", "о": "o", "р": "p", "х": "x",
  "у": "y", "і": "i", "ј": "j", "ѕ": "s", "т": "t", "ԁ": "d",
};
function foldKey(k: string): string {
  let out = "";
  for (const ch of k.normalize("NFKC")) {
    if (ch === "​" || ch === "‌" || ch === "‍" || ch === "﻿") continue;
    out += FOLD[ch] ?? FOLD[ch.toLowerCase()] ?? ch;
  }
  return out.toLowerCase();
}

const ALLOWED_KEYS = new Set([
  "enabled", "sections", "theme", "template", "concentration",
  "nebula_enabled", "light_flow_enabled", "self_setting_enabled",
  "reduced_motion", "facade_ready", "accepted", "price",
]);

// Own-face snapshot: only own enumerable data descriptors count,
// read once. Inherited fields read absent (never impersonate a
// declared settings-display claim), accessors are never invoked,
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

// Sections pinned check on own data descriptors only: an accessor
// or inherited index must not impersonate a declared section, and
// a getter is never invoked. Extra own keys on the array reject.
function sectionsPinned(v: unknown): boolean {
  if (!Array.isArray(v)) return false;
  let keys: PropertyKey[];
  try {
    keys = Reflect.ownKeys(v);
  } catch {
    return false;
  }
  const allowed = new Set<string>([
    "length",
    ...SETTINGS_DISPLAY_SECTIONS.map((_, i) => String(i)),
  ]);
  for (const k of keys) {
    if (typeof k !== "string" || !allowed.has(k)) return false;
  }
  for (let i = 0; i < SETTINGS_DISPLAY_SECTIONS.length; i++) {
    let d: PropertyDescriptor | undefined;
    try {
      d = Object.getOwnPropertyDescriptor(v, String(i));
    } catch {
      return false;
    }
    if (!d || !d.enumerable || !("value" in d) ||
        d.value !== SETTINGS_DISPLAY_SECTIONS[i]) return false;
  }
  return v.length === SETTINGS_DISPLAY_SECTIONS.length;
}

function isTheme(v: unknown): v is SettingsDisplayTheme {
  return typeof v === "string" &&
    (SETTINGS_DISPLAY_THEMES as readonly string[]).includes(v);
}
function isTemplate(v: unknown): v is SettingsDisplayTemplate {
  return typeof v === "string" &&
    (SETTINGS_DISPLAY_TEMPLATES as readonly string[]).includes(v);
}

/** 严格校验一份设置显示声明. 精确键集 (多余/缺失/同形字/零宽/全角
 *  伪装键一律拒, 折叠查重); enabled/nebula_enabled/light_flow_enabled/
 *  self_setting_enabled/reduced_motion 严格 boolean; sections 恒为
 *  主题/星云/光流/控制-设置四节顺序钉死 (少节/乱序/改名全拒);
 *  theme 三值白名单、template 六模板白名单 (大小写敏感);
 *  concentration 整数 0..100 (字符串数/NaN/Infinity/boolean/小数
 *  冒充拒), enabled 时浓度不许为 0 (开了却全透冒充已显示);
 *  光流依星云底: light_flow_enabled 时 nebula_enabled 恒 true;
 *  reduced_motion 时光流恒关 (减动效不冒充流动); facade_ready/
 *  accepted 恒严格 false; price 恒 null. Fail-closed, 不抛错. */
function validateWithFields(input: unknown): {
  verdict: SettingsDisplayVerdict;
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
  for (const k of [
    "enabled", "nebula_enabled", "light_flow_enabled",
    "self_setting_enabled", "reduced_motion",
  ]) {
    if (rec.has(k) && typeof rec.get(k) !== "boolean") {
      defects.push(`${k}-not-boolean`);
    }
  }
  if (rec.has("sections") && !sectionsPinned(rec.get("sections"))) {
    defects.push("sections-not-pinned");
  }
  if (rec.has("theme") && !isTheme(rec.get("theme"))) {
    defects.push("theme-not-allowed");
  }
  if (rec.has("template") && !isTemplate(rec.get("template"))) {
    defects.push("template-not-allowed");
  }
  if (rec.has("concentration")) {
    const v = rec.get("concentration");
    if (typeof v !== "number" || !Number.isInteger(v) ||
        v < 0 || v > 100) {
      defects.push("concentration-out-of-range");
    } else if (rec.get("enabled") === true && v === 0) {
      defects.push("concentration-zero-while-enabled");
    }
  }
  if (rec.get("light_flow_enabled") === true &&
      rec.get("nebula_enabled") !== true) {
    defects.push("light-flow-without-nebula");
  }
  if (rec.get("reduced_motion") === true &&
      rec.get("light_flow_enabled") === true) {
    defects.push("light-flow-while-reduced-motion");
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

export function validateSettingsDisplayClaim(
  input: unknown,
): SettingsDisplayVerdict {
  return validateWithFields(input).verdict;
}

/** 当前实盘默认声明: 四节齐、星云深色主题、Crystal 模板、浓度
 *  100、星云+光流开、六格自设定开, 供组装后过严格校验. */
export function currentSettingsDisplayClaim(): SettingsDisplayClaim {
  return {
    enabled: true,
    sections: [...SETTINGS_DISPLAY_SECTIONS],
    theme: "nebula-dark",
    template: "crystal",
    concentration: 100,
    nebula_enabled: true,
    light_flow_enabled: true,
    self_setting_enabled: true,
    reduced_motion: false,
    facade_ready: false,
    accepted: false,
    price: null,
  };
}

/** 设置显示 CSS 变量: 声明先过严格校验, 不合法/disabled 返回空串
 *  (fail-closed, 不假装已套主题); 合法出主题/模板/浓度变量,
 *  浓度按百分比缩放玻璃不透明度. 只吃校验同一快照, 不再
 *  回读原对象. */
export function settingsDisplayCssVars(claim: unknown): string {
  const { verdict, fields } = validateWithFields(claim);
  if (!verdict.ok) return "";
  if (fields.get("enabled") !== true) return "";
  const concentration = fields.get("concentration") as number;
  const alpha = (concentration / 100).toFixed(2);
  return [
    `--settings-theme:${fields.get("theme")}`,
    `--settings-template:${fields.get("template")}`,
    `--settings-concentration:${concentration}%`,
    `--settings-glass-alpha:${alpha}`,
    `--settings-nebula:${fields.get("nebula_enabled") ? "on" : "off"}`,
    `--settings-light-flow:${fields.get("light_flow_enabled") ? "on" : "off"}`,
  ].join(";");
}

/** 规划设置显示: opts 精确键集严格校验, template/concentration
 *  决定模板与浓度 (六模板白名单/整数 0..100), reducedMotion 关
 *  光流. 非法输入返回 ok=false + reason, 不抛错, price 恒 null. */
export function planCockpitSettingsDisplay(opts: {
  template?: string; concentration?: number; reducedMotion?: boolean;
} = {}) {
  const fail = (reason: string) =>
    ({
      ok: false as const, reason, facade_ready: false as const,
      sellable: 0 as const, price: null,
    });
  const allowed = new Set(["template", "concentration", "reducedMotion"]);
  // camelCase 合法键只比小写折叠形, 同形字/零宽/全角仍被挡;
  // 继承字段读缺席, accessor/hidden/symbol/ghost 整单拒.
  const snap = ownSnapshot(opts, allowed, false);
  if (!snap) return fail("opts-not-object");
  if (snap.defects.length > 0) return fail(snap.defects[0]);
  const reducedMotion = snap.fields.get("reducedMotion");
  if (reducedMotion !== undefined &&
      typeof reducedMotion !== "boolean") {
    return fail("reducedMotion-must-be-boolean");
  }
  const template: unknown = snap.fields.get("template") ?? "crystal";
  const concentration: unknown =
    snap.fields.get("concentration") ?? 100;
  const claim: SettingsDisplayClaim = {
    ...currentSettingsDisplayClaim(),
    template: template as string,
    concentration: concentration as number,
    reduced_motion: reducedMotion ?? false,
    light_flow_enabled: !(reducedMotion ?? false),
  };
  const verdict = validateSettingsDisplayClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const,
    claim,
    css_vars: settingsDisplayCssVars(claim),
    facade_ready: false as const,
    sellable: 0 as const,
    accepted: false as const,
    price: null,
    purchasable: false,
    summary_zh:
      `设置显示 ${claim.theme} · ${claim.template} · 浓度 ${claim.concentration}% · 四节齐`,
  };
}
