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
export function validateDesignTemplateClaim(
  input: unknown,
): DesignTemplateVerdict {
  const defects: string[] = [];
  const done = (): DesignTemplateVerdict => ({
    ok: defects.length === 0,
    facade_ready: false,
    defects,
  });
  if (typeof input !== "object" || input === null || Array.isArray(input)) {
    defects.push("not-object");
    return done();
  }
  const rec = input as Record<string, unknown>;
  const seen = new Set<string>();
  for (const k of Object.keys(rec)) {
    const folded = foldKey(k);
    if (k !== folded || !ALLOWED_KEYS.has(k)) defects.push(`bad-key:${k}`);
    if (seen.has(folded)) defects.push(`dup-key:${folded}`);
    seen.add(folded);
  }
  for (const k of ALLOWED_KEYS) {
    if (!Object.prototype.hasOwnProperty.call(rec, k)) {
      defects.push(`missing-key:${k}`);
    }
  }
  if (typeof rec.enabled !== "boolean") defects.push("enabled-not-boolean");
  if (typeof rec.dark_mode !== "boolean") {
    defects.push("dark-mode-not-boolean");
  }
  const templateOk = typeof rec.template === "string" &&
    (DESIGN_TEMPLATES as readonly string[]).includes(rec.template);
  if (!templateOk) defects.push("template-not-whitelisted");
  if (!isIntIn(rec.concentration,
      DESIGN_TEMPLATE_LIMITS.concentration_min,
      DESIGN_TEMPLATE_LIMITS.concentration_max)) {
    defects.push("concentration-out-of-range");
  }
  const glassOk = isFiniteIn(rec.glass_opacity,
    DESIGN_TEMPLATE_LIMITS.glass_opacity_min,
    DESIGN_TEMPLATE_LIMITS.glass_opacity_max);
  if (!glassOk) defects.push("glass-opacity-out-of-range");
  const blurOk = isFiniteIn(rec.blur_px,
    DESIGN_TEMPLATE_LIMITS.blur_px_min,
    DESIGN_TEMPLATE_LIMITS.blur_px_max);
  if (!blurOk) defects.push("blur-px-out-of-range");
  if (!isFiniteIn(rec.border_glow,
      DESIGN_TEMPLATE_LIMITS.border_glow_min,
      DESIGN_TEMPLATE_LIMITS.border_glow_max)) {
    defects.push("border-glow-out-of-range");
  }
  if (!isFiniteIn(rec.light_flow,
      DESIGN_TEMPLATE_LIMITS.light_flow_min,
      DESIGN_TEMPLATE_LIMITS.light_flow_max)) {
    defects.push("light-flow-out-of-range");
  }
  if (templateOk && rec.template === "solid") {
    if (glassOk && rec.glass_opacity !== 1) {
      defects.push("solid-glass-opacity-not-one");
    }
    if (blurOk && rec.blur_px !== 0) defects.push("solid-blur-not-zero");
  }
  if (rec.facade_ready !== false) defects.push("facade-ready-not-false");
  if (rec.accepted !== false) defects.push("accepted-not-false");
  if (rec.price !== null) defects.push("price-not-null");
  return done();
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
 *  (fail-closed 不假装换装). */
export function designTemplateCssVars(claim: unknown): string {
  const v = validateDesignTemplateClaim(claim);
  if (!v.ok) return "";
  const c = claim as DesignTemplateClaim;
  if (!c.enabled) return "";
  const glass = (c.glass_opacity * c.concentration) / 100;
  return [
    `--cockpit-template:${c.template}`,
    `--cockpit-glass-opacity:${glass}`,
    `--cockpit-blur:${c.blur_px}px`,
    `--cockpit-border-glow:${c.border_glow}`,
    `--cockpit-light-flow:${c.light_flow}`,
    `--cockpit-color-scheme:${c.dark_mode ? "dark" : "light"}`,
  ].join(";");
}

export interface DesignTemplatePlan {
  ok: boolean;
  facade_ready: false;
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
    ok: false, facade_ready: false, reason, css_vars: "", template: null,
  });
  if (typeof opts !== "object" || opts === null || Array.isArray(opts)) {
    return fail("not-object");
  }
  const rec = opts as Record<string, unknown>;
  for (const k of Object.keys(rec)) {
    if (!PLAN_KEYS.has(k)) return fail(`bad-key:${k}`);
  }
  if (!Object.prototype.hasOwnProperty.call(rec, "claim")) {
    return fail("missing-key:claim");
  }
  if ("reducedMotion" in rec && typeof rec.reducedMotion !== "boolean") {
    return fail("reducedMotion-not-boolean");
  }
  const v = validateDesignTemplateClaim(rec.claim);
  if (!v.ok) return fail(v.defects[0] ?? "invalid-claim");
  const c = rec.claim as DesignTemplateClaim;
  const effective = rec.reducedMotion === true
    ? { ...c, light_flow: 0 }
    : c;
  return {
    ok: true,
    facade_ready: false,
    reason: null,
    css_vars: designTemplateCssVars(effective),
    template: c.template,
  };
}
