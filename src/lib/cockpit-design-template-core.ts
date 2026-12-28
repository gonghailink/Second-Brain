// Cockpit design template core — 驾驶舱设计模板严格校验 (James
// 2026-12-24 最新界面: 设置显示六模板 Crystal 默认/浓度100%;
// 全息堆叠=星云+玻璃+光流+发光大脑+星点).
// Pure logic, no bindings: validates a design-template claim the
// cockpit renders. Facade is NOT finished: facade_ready pinned
// strictly false, any claim otherwise rejected — 未完成不冒充.
// accepted=false, price=null until Commander acceptance / James pricing.
// Not deployed.
export const DESIGN_TEMPLATES = [
  "crystal", "clear", "glass", "nebula", "aurora", "solid",
] as const;
export type DesignTemplate = (typeof DESIGN_TEMPLATES)[number];

export const DESIGN_TEMPLATE_LIMITS = {
  concentration_min: 0, concentration_max: 100,
  glass_opacity_min: 0, glass_opacity_max: 1,
  blur_px_min: 0, blur_px_max: 48,
  border_glow_min: 0, border_glow_max: 1,
  light_flow_min: 0, light_flow_max: 1,
} as const;

export interface DesignTemplateClaim {
  enabled: boolean;
  template: DesignTemplate;
  concentration: number;
  glass_opacity: number;
  blur_px: number;
  border_glow: number;
  light_flow: number;
  dark_mode: boolean;
  facade_ready: boolean;
  accepted: boolean;
  price: number | null;
}

export interface DesignTemplateVerdict {
  ok: boolean;
  facade_ready: false;
  sellable: 0;
  defects: string[];
}

// 同形字折叠: 西里尔/全角/零宽伪装键名一律规范化后比对.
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
  "enabled", "template", "concentration", "glass_opacity", "blur_px",
  "border_glow", "light_flow", "dark_mode",
  "facade_ready", "accepted", "price",
]);

// Own-face snapshot: only own enumerable data descriptors count,
// read once. Inherited fields read absent (never impersonate a
// declared design-template claim), accessors are never invoked,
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

function isFiniteIn(v: unknown, lo: number, hi: number): boolean {
  return typeof v === "number" && Number.isFinite(v) && v >= lo && v <= hi;
}
function isIntIn(v: unknown, lo: number, hi: number): boolean {
  return typeof v === "number" && Number.isInteger(v) && v >= lo && v <= hi;
}

/** 严格校验一份设计模板声明. 精确键集 (多余/缺失/同形字含西里尔
 *  т·ԁ/零宽/全角伪装键一律拒, 折叠查重); enabled/dark_mode 严格
 *  boolean; template 六模板白名单 (crystal/clear/glass/nebula/
 *  aurora/solid, 大小写敏感); concentration 整数 0..100;
 *  glass_opacity/border_glow/light_flow 有限数 0..1;
 *  blur_px 有限数 0..48; solid 模板不许冒充玻璃: glass_opacity
 *  必须为 1 且 blur_px 必须为 0; 字符串数/NaN/Infinity/boolean
 *  冒充数一律拒; facade_ready/accepted 恒严格 false; price 恒 null.
 *  Fail-closed, 不抛错. */
function validateWithFields(input: unknown): {
  verdict: DesignTemplateVerdict;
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
      defects.push(`missing-key:${k}`);
    }
  }
  if (rec.has("enabled") && typeof rec.get("enabled") !== "boolean") {
    defects.push("enabled-not-boolean");
  }
  if (rec.has("dark_mode") &&
      typeof rec.get("dark_mode") !== "boolean") {
    defects.push("dark-mode-not-boolean");
  }
  const templateOk = rec.has("template") &&
    typeof rec.get("template") === "string" &&
    (DESIGN_TEMPLATES as readonly string[]).includes(
      rec.get("template") as string);
  if (rec.has("template") && !templateOk) {
    defects.push("template-not-whitelisted");
  }
  if (rec.has("concentration") && !isIntIn(rec.get("concentration"),
      DESIGN_TEMPLATE_LIMITS.concentration_min,
      DESIGN_TEMPLATE_LIMITS.concentration_max)) {
    defects.push("concentration-out-of-range");
  }
  const glassOk = rec.has("glass_opacity") &&
    isFiniteIn(rec.get("glass_opacity"),
      DESIGN_TEMPLATE_LIMITS.glass_opacity_min,
      DESIGN_TEMPLATE_LIMITS.glass_opacity_max);
  if (rec.has("glass_opacity") && !glassOk) {
    defects.push("glass-opacity-out-of-range");
  }
  const blurOk = rec.has("blur_px") && isFiniteIn(rec.get("blur_px"),
    DESIGN_TEMPLATE_LIMITS.blur_px_min,
    DESIGN_TEMPLATE_LIMITS.blur_px_max);
  if (rec.has("blur_px") && !blurOk) {
    defects.push("blur-px-out-of-range");
  }
  if (rec.has("border_glow") && !isFiniteIn(rec.get("border_glow"),
      DESIGN_TEMPLATE_LIMITS.border_glow_min,
      DESIGN_TEMPLATE_LIMITS.border_glow_max)) {
    defects.push("border-glow-out-of-range");
  }
  if (rec.has("light_flow") && !isFiniteIn(rec.get("light_flow"),
      DESIGN_TEMPLATE_LIMITS.light_flow_min,
      DESIGN_TEMPLATE_LIMITS.light_flow_max)) {
    defects.push("light-flow-out-of-range");
  }
  if (templateOk && rec.get("template") === "solid") {
    if (glassOk && rec.get("glass_opacity") !== 1) {
      defects.push("solid-glass-opacity-not-one");
    }
    if (blurOk && rec.get("blur_px") !== 0) {
      defects.push("solid-blur-not-zero");
    }
  }
  if (rec.has("facade_ready") && rec.get("facade_ready") !== false) {
    defects.push("facade-ready-not-false");
  }
  if (rec.has("accepted") && rec.get("accepted") !== false) {
    defects.push("accepted-not-false");
  }
  if (rec.has("price") && rec.get("price") !== null) {
    defects.push("price-not-null");
  }
  return done();
}

export function validateDesignTemplateClaim(
  input: unknown,
): DesignTemplateVerdict {
  return validateWithFields(input).verdict;
}

/** 当前默认设计模板声明: Crystal 模板/浓度100/深色 (与 2026-12-24
 *  最新界面设置显示对齐). */
export function currentDesignTemplateClaim(): DesignTemplateClaim {
  return {
    enabled: true,
    template: "crystal",
    concentration: 100,
    glass_opacity: 0.72,
    blur_px: 18,
    border_glow: 0.8,
    light_flow: 0.6,
    dark_mode: true,
    facade_ready: false,
    accepted: false,
    price: null,
  };
}

/** 模板 CSS 变量串: 合法且 enabled 出玻璃/模糊/辉光/光流变量,
 *  浓度按百分比缩放玻璃不透明度; 非法/禁用返回空串
 *  (fail-closed 不假装换装). 只吃校验同一快照, 不再回读原对象. */
export function designTemplateCssVars(claim: unknown): string {
  const { verdict, fields } = validateWithFields(claim);
  if (!verdict.ok) return "";
  if (fields.get("enabled") !== true) return "";
  const glass = ((fields.get("glass_opacity") as number) *
    (fields.get("concentration") as number)) / 100;
  return [
    `--cockpit-template:${fields.get("template")}`,
    `--cockpit-glass-opacity:${glass}`,
    `--cockpit-blur:${fields.get("blur_px")}px`,
    `--cockpit-border-glow:${fields.get("border_glow")}`,
    `--cockpit-light-flow:${fields.get("light_flow")}`,
    `--cockpit-color-scheme:${fields.get("dark_mode") ? "dark" : "light"}`,
  ].join(";");
}

export interface DesignTemplatePlan {
  ok: boolean;
  facade_ready: false;
  sellable: 0;
  reason: string | null;
  css_vars: string;
  template: DesignTemplate | null;
}

const PLAN_KEYS = new Set(["claim", "reducedMotion"]);

/** 规划设计模板: opts 精确键集 {claim, reducedMotion?} 严格校验
 *  (同形字键仍挡); reducedMotion 关光流 (light_flow 归零出变量);
 *  非法返回 ok=false+reason, 不施工不冒充. */
export function planCockpitDesignTemplate(
  opts: unknown,
): DesignTemplatePlan {
  const fail = (reason: string): DesignTemplatePlan => ({
    ok: false, facade_ready: false, sellable: 0,
    reason, css_vars: "", template: null,
  });
  const snap = ownSnapshot(opts, PLAN_KEYS, false);
  if (!snap) return fail("not-object");
  if (snap.defects.length > 0) return fail(snap.defects[0]);
  if (!snap.fields.has("claim")) return fail("missing-key:claim");
  if (snap.fields.has("reducedMotion") &&
      typeof snap.fields.get("reducedMotion") !== "boolean") {
    return fail("reducedMotion-not-boolean");
  }
  const claimInput = snap.fields.get("claim");
  const { verdict, fields } = validateWithFields(claimInput);
  if (!verdict.ok) return fail(verdict.defects[0] ?? "invalid-claim");
  const claim: Record<string, unknown> = {};
  for (const k of ALLOWED_KEYS) claim[k] = fields.get(k);
  if (snap.fields.get("reducedMotion") === true) {
    claim.light_flow = 0;
  }
  return {
    ok: true,
    facade_ready: false,
    sellable: 0,
    reason: null,
    css_vars: designTemplateCssVars(claim),
    template: fields.get("template") as DesignTemplate,
  };
}
