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
  sellable: 0;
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

// Own-face snapshot: only own enumerable data descriptors count,
// read once. Inherited fields read absent (never impersonate a
// declared glass-template claim), accessors are never invoked,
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

/** 严格校验: 精确键集 (多余/缺失/同形字/零宽/全角伪装键拒);
 *  enabled 严格 boolean; template 六模板白名单; concentration 整数
 *  0..100; blur_px 0..48; opacity/border_opacity 0..1 (字符串数/
 *  NaN/Infinity/boolean 冒充拒); facade_ready/accepted 恒严格
 *  false; price 恒 null. Fail-closed, 不抛错. */
function validateWithFields(input: unknown): {
  verdict: GlassTemplateVerdict;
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
  if (rec.has("enabled") && typeof rec.get("enabled") !== "boolean") {
    defects.push("enabled-not-boolean");
  }
  if (rec.has("template") &&
      !(GLASS_TEMPLATES as readonly string[]).includes(
        rec.get("template") as string)) {
    defects.push("template-not-allowed");
  }
  if (rec.has("concentration")) {
    const v = rec.get("concentration");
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
    const v = rec.get(k);
    if (rec.has(k) && (!isFiniteNumber(v) || v < lo || v > hi)) {
      defects.push(`${k}-out-of-range`);
    }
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

export function validateGlassTemplateClaim(
  input: unknown,
): GlassTemplateVerdict {
  return validateWithFields(input).verdict;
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
 *  非法/disabled/opacity0 返回空串 (fail-closed). 只吃校验同一
 *  快照, 不再回读原对象. */
export function glassTemplateCss(claim: unknown): string {
  const { verdict, fields } = validateWithFields(claim);
  if (!verdict.ok) return "";
  const enabled = fields.get("enabled") as boolean;
  const opacity = fields.get("opacity") as number;
  const concentration = fields.get("concentration") as number;
  if (!enabled || opacity === 0 || concentration === 0) return "";
  const [r, g, b] = TEMPLATE_RGB[fields.get("template") as string];
  const alpha = opacity * (concentration / 100);
  const borderOpacity = fields.get("border_opacity") as number;
  return `background:rgba(${r},${g},${b},${alpha.toFixed(4)});` +
    `backdrop-filter:blur(${fields.get("blur_px")}px);` +
    `border:1px solid rgba(${r},${g},${b},${borderOpacity.toFixed(4)})`;
}

export function planCockpitGlassTemplate(opts: {
  template?: string; concentration?: number; blurPx?: number;
  opacity?: number; borderOpacity?: number; reducedMotion?: boolean;
} = {}) {
  const fail = (reason: string) => ({
    ok: false as const, reason, facade_ready: false as const,
    sellable: 0 as const, price: null,
  });
  const allowed = new Set([
    "template", "concentration", "blurPx", "opacity", "borderOpacity", "reducedMotion",
  ]);
  const snap = ownSnapshot(opts, allowed, false);
  if (!snap) return fail("opts-not-object");
  if (snap.defects.length > 0) return fail(snap.defects[0]);
  const opt = (key: string) => snap.fields.get(key);
  if (opt("reducedMotion") !== undefined &&
      typeof opt("reducedMotion") !== "boolean") {
    return fail("reducedMotion-must-be-boolean");
  }
  const claim: GlassTemplateClaim = {
    ...currentGlassTemplateClaim(),
    ...(opt("template") !== undefined
      ? { template: opt("template") as string } : {}),
    ...(opt("concentration") !== undefined
      ? { concentration: opt("concentration") as number } : {}),
    ...(opt("blurPx") !== undefined
      ? { blur_px: opt("blurPx") as number } : {}),
    ...(opt("opacity") !== undefined
      ? { opacity: opt("opacity") as number } : {}),
    ...(opt("borderOpacity") !== undefined
      ? { border_opacity: opt("borderOpacity") as number } : {}),
  };
  const verdict = validateGlassTemplateClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const, claim, css: glassTemplateCss(claim),
    facade_ready: false as const, accepted: false as const,
    sellable: 0 as const,
    price: null, purchasable: false,
    summary_zh: `玻璃模板 ${claim.template} · 浓度 ${claim.concentration}% · 模糊 ${claim.blur_px}px`,
  };
}
