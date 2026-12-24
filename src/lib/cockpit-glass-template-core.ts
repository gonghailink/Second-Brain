// Cockpit glass template core — 六玻璃模板 + 严格校验 (2026-12-24
// 最新界面: 六模板 Crystal 默认, 浓度 100%). Pure logic, no bindings.
// Facade NOT finished: facade_ready pinned strictly false — 未完成不冒充.
// accepted=false, price=null until Commander acceptance / James pricing.
export const GLASS_TEMPLATES = [
  "crystal", "clear", "glass", "nebula", "aurora", "solid",
] as const;
export type GlassTemplate = (typeof GLASS_TEMPLATES)[number];

export const GLASS_TEMPLATE_LIMITS = {
  concentration_min: 0, concentration_max: 100,
  blur_px_min: 0, blur_px_max: 48,
  opacity_min: 0, opacity_max: 1,
  border_opacity_min: 0, border_opacity_max: 1,
} as const;

export interface GlassTemplateClaim {
  enabled: boolean;
  template: string;
  concentration: number;
  blur_px: number;
  opacity: number;
  border_opacity: number;
  facade_ready: boolean;
  accepted: boolean;
  price: number | null;
}

export interface GlassTemplateVerdict {
  ok: boolean;
  facade_ready: false;
  defects: string[];
}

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
  "enabled", "template", "concentration", "blur_px", "opacity",
  "border_opacity", "facade_ready", "accepted", "price",
]);

function isFiniteNumber(v: unknown): v is number {
  return typeof v === "number" && Number.isFinite(v);
}

/** 严格校验: 精确键集 (多余/缺失/同形字/零宽/全角伪装键拒);
 *  enabled 严格 boolean; template 六模板白名单; concentration 整数
 *  0..100; blur_px 0..48; opacity/border_opacity 0..1 (字符串数/
 *  NaN/Infinity/boolean 冒充拒); facade_ready/accepted 恒严格
 *  false; price 恒 null. Fail-closed, 不抛错. */
export function validateGlassTemplateClaim(input: unknown): GlassTemplateVerdict {
  const defects: string[] = [];
  const done = (): GlassTemplateVerdict => ({
    ok: defects.length === 0, facade_ready: false, defects,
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
    if (!(k in rec)) defects.push(`missing:${k}`);
  }
  if ("enabled" in rec && typeof rec.enabled !== "boolean") {
    defects.push("enabled-not-boolean");
  }
  if ("template" in rec &&
      !(GLASS_TEMPLATES as readonly string[]).includes(rec.template as string)) {
    defects.push("template-not-allowed");
  }
  if ("concentration" in rec) {
    const v = rec.concentration;
    if (!isFiniteNumber(v) || !Number.isInteger(v) ||
        v < GLASS_TEMPLATE_LIMITS.concentration_min ||
        v > GLASS_TEMPLATE_LIMITS.concentration_max) {
      defects.push("concentration-out-of-range");
    }
  }
  const ranged: Array<[string, number, number]> = [
    ["blur_px", GLASS_TEMPLATE_LIMITS.blur_px_min, GLASS_TEMPLATE_LIMITS.blur_px_max],
    ["opacity", GLASS_TEMPLATE_LIMITS.opacity_min, GLASS_TEMPLATE_LIMITS.opacity_max],
    ["border_opacity", GLASS_TEMPLATE_LIMITS.border_opacity_min, GLASS_TEMPLATE_LIMITS.border_opacity_max],
  ];
  for (const [k, lo, hi] of ranged) {
    if (k in rec && (!isFiniteNumber(rec[k]) || rec[k] < lo || rec[k] > hi)) {
      defects.push(`${k}-out-of-range`);
    }
  }
  if ("facade_ready" in rec && rec.facade_ready !== false) defects.push("facade-claimed-ready");
  if ("accepted" in rec && rec.accepted !== false) defects.push("accepted-claimed");
  if ("price" in rec && rec.price !== null) defects.push("price-claimed");
  return done();
}

export function currentGlassTemplateClaim(): GlassTemplateClaim {
  return {
    enabled: true, template: "crystal", concentration: 100,
    blur_px: 18, opacity: 0.72, border_opacity: 0.35,
    facade_ready: false, accepted: false, price: null,
  };
}

const TEMPLATE_RGB: Record<string, [number, number, number]> = {
  crystal: [125, 211, 252], clear: [226, 232, 240], glass: [148, 197, 255],
  nebula: [167, 139, 250], aurora: [94, 234, 212], solid: [15, 23, 42],
};

/** 玻璃面 CSS: 背景 rgba 按浓度缩放 + backdrop blur + 边框.
 *  非法/disabled/opacity0 返回空串 (fail-closed). */
export function glassTemplateCss(claim: unknown): string {
  if (!validateGlassTemplateClaim(claim).ok) return "";
  const c = claim as GlassTemplateClaim;
  if (!c.enabled || c.opacity === 0 || c.concentration === 0) return "";
  const [r, g, b] = TEMPLATE_RGB[c.template];
  const alpha = c.opacity * (c.concentration / 100);
  return `background:rgba(${r},${g},${b},${alpha.toFixed(4)});` +
    `backdrop-filter:blur(${c.blur_px}px);` +
    `border:1px solid rgba(${r},${g},${b},${c.border_opacity.toFixed(4)})`;
}

export function planCockpitGlassTemplate(opts: {
  template?: string; concentration?: number; blurPx?: number;
  opacity?: number; borderOpacity?: number; reducedMotion?: boolean;
} = {}) {
  const fail = (reason: string) =>
    ({ ok: false as const, reason, facade_ready: false as const, price: null });
  if (typeof opts !== "object" || opts === null || Array.isArray(opts)) {
    return fail("opts-not-object");
  }
  const allowed = new Set([
    "template", "concentration", "blurPx", "opacity", "borderOpacity", "reducedMotion",
  ]);
  for (const k of Object.keys(opts)) {
    if (k.toLowerCase() !== foldKey(k) || !allowed.has(k)) return fail(`bad-key:${k}`);
  }
  if (opts.reducedMotion !== undefined && typeof opts.reducedMotion !== "boolean") {
    return fail("reducedMotion-must-be-boolean");
  }
  const claim: GlassTemplateClaim = {
    ...currentGlassTemplateClaim(),
    ...(opts.template !== undefined ? { template: opts.template } : {}),
    ...(opts.concentration !== undefined ? { concentration: opts.concentration } : {}),
    ...(opts.blurPx !== undefined ? { blur_px: opts.blurPx } : {}),
    ...(opts.opacity !== undefined ? { opacity: opts.opacity } : {}),
    ...(opts.borderOpacity !== undefined ? { border_opacity: opts.borderOpacity } : {}),
  };
  const verdict = validateGlassTemplateClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const, claim, css: glassTemplateCss(claim),
    facade_ready: false as const, accepted: false as const,
    price: null, purchasable: false,
    summary_zh: `玻璃模板 ${claim.template} · 浓度 ${claim.concentration}% · 模糊 ${claim.blur_px}px`,
  };
}
