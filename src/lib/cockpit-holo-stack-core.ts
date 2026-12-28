// Cockpit holo-stack core — 全息堆叠层 + 严格校验 (James 2026-12-23
// 奢侈又强大; 2026-12-24 指挥官: 全息是堆砌出来的 — 星云/玻璃/光流/
// 发光大脑/星点层层叠, 叠对是奢侈, 叠错是糊; 大脑须露出来, 光要透).
// Pure logic, no bindings: layer count/gap/perspective/tilt/blend the
// CSS client applies as preserve-3d translateZ layers. Facade is NOT
// finished: facade_ready pinned strictly false, any claim otherwise
// rejected — 未完成不冒充. accepted=false, price=null until Commander
// acceptance / James pricing. Not deployed.
export const HOLO_BLENDS = ["normal", "screen", "overlay", "soft-light"] as const;
export type HoloBlend = (typeof HOLO_BLENDS)[number];

export const HOLO_STACK_LIMITS = {
  layers_min: 1, layers_max: 8,
  layer_gap_px_min: 0, layer_gap_px_max: 64,
  perspective_px_min: 200, perspective_px_max: 2000,
  tilt_deg_min: 0, tilt_deg_max: 30,
  opacity_min: 0, opacity_max: 1,
} as const;

export interface HoloStackClaim {
  enabled: boolean;
  layers: number;
  layer_gap_px: number;
  perspective_px: number;
  tilt_deg: number;
  opacity: number;
  blend: string;
  facade_ready: boolean;
  accepted: boolean;
  price: number | null;
}

export interface HoloStackVerdict {
  ok: boolean;
  facade_ready: false;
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
  "enabled", "layers", "layer_gap_px", "perspective_px", "tilt_deg",
  "opacity", "blend", "facade_ready", "accepted", "price",
]);


// Own-face snapshot: only own enumerable data descriptors count;
// inherited/hidden fields read absent, accessors never invoked,
// ghost/hidden/symbol keys named bad. Read once, no flip.
function ownFields(input: object): { fields: Map<string, unknown>; bad: string[] } {
  const fields = new Map<string, unknown>(); const bad: string[] = [];
  for (const k of Reflect.ownKeys(input)) {
    if (typeof k !== "string") { bad.push("bad-key:symbol"); continue; }
    const d = Object.getOwnPropertyDescriptor(input, k);
    if (!d || !d.enumerable || !("value" in d)) { bad.push(`bad-key:${k}`); continue; }
    fields.set(k, d.value);
  }
  return { fields, bad };
}

function isFiniteNumber(v: unknown): v is number {
  return typeof v === "number" && Number.isFinite(v);
}

/** 严格校验一份全息堆叠声明. 精确键集 (多余/缺失/同形字/零宽/全角
 *  伪装键一律拒); enabled 严格 boolean; layers 整数 1..8;
 *  perspective_px 整数 200..2000; layer_gap_px 0..64 / tilt_deg 0..30 /
 *  opacity 0..1 有限数 (字符串数/NaN/Infinity/boolean 冒充数一律拒);
 *  blend 四值白名单 (大小写敏感); 单层不许冒充堆叠: layers=1 时
 *  layer_gap_px 与 tilt_deg 恒 0; facade_ready/accepted 恒严格
 *  false; price 恒 null. Fail-closed, 不抛错. */
export function validateHoloStackClaim(input: unknown): HoloStackVerdict {
  const defects: string[] = [];
  const done = (): HoloStackVerdict => ({
    ok: defects.length === 0,
    facade_ready: false,
    defects,
  });
  if (typeof input !== "object" || input === null || Array.isArray(input)) {
    defects.push("not-object");
    return done();
  }
  const { fields, bad } = ownFields(input);
  defects.push(...bad);
  const rec = Object.fromEntries(fields) as Record<string, unknown>;
  const seen = new Set<string>();
  for (const k of fields.keys()) {
    const folded = foldKey(k);
    if (k !== folded || !ALLOWED_KEYS.has(k)) defects.push(`bad-key:${k}`);
    if (seen.has(folded)) defects.push(`dup-key:${folded}`);
    seen.add(folded);
  }
  for (const k of ALLOWED_KEYS) {
    if (!fields.has(k)) defects.push(`missing:${k}`);
  }
  if (fields.has("enabled") && typeof rec.enabled !== "boolean") {
    defects.push("enabled-not-boolean");
  }
  const intRanged: Array<[string, number, number]> = [
    ["layers", HOLO_STACK_LIMITS.layers_min, HOLO_STACK_LIMITS.layers_max],
    ["perspective_px", HOLO_STACK_LIMITS.perspective_px_min, HOLO_STACK_LIMITS.perspective_px_max],
  ];
  for (const [k, lo, hi] of intRanged) {
    if (fields.has(k) && (!isFiniteNumber(rec[k]) || !Number.isInteger(rec[k]) ||
        rec[k] < lo || rec[k] > hi)) {
      defects.push(`${k}-out-of-range`);
    }
  }
  const ranged: Array<[string, number, number]> = [
    ["layer_gap_px", HOLO_STACK_LIMITS.layer_gap_px_min, HOLO_STACK_LIMITS.layer_gap_px_max],
    ["tilt_deg", HOLO_STACK_LIMITS.tilt_deg_min, HOLO_STACK_LIMITS.tilt_deg_max],
    ["opacity", HOLO_STACK_LIMITS.opacity_min, HOLO_STACK_LIMITS.opacity_max],
  ];
  for (const [k, lo, hi] of ranged) {
    if (fields.has(k) && (!isFiniteNumber(rec[k]) || rec[k] < lo || rec[k] > hi)) {
      defects.push(`${k}-out-of-range`);
    }
  }
  if (fields.has("blend") &&
      !(HOLO_BLENDS as readonly string[]).includes(rec.blend as string)) {
    defects.push("blend-not-allowed");
  }
  // 单层无堆叠可言: 间距/倾斜冒充全息深度一律拒.
  if (rec.layers === 1) {
    if (isFiniteNumber(rec.layer_gap_px) && rec.layer_gap_px !== 0) {
      defects.push("single-layer-gap-claimed");
    }
    if (isFiniteNumber(rec.tilt_deg) && rec.tilt_deg !== 0) {
      defects.push("single-layer-tilt-claimed");
    }
  }
  if (fields.has("facade_ready") && rec.facade_ready !== false) {
    defects.push("facade-claimed-ready");
  }
  if (fields.has("accepted") && rec.accepted !== false) {
    defects.push("accepted-claimed");
  }
  if (fields.has("price") && rec.price !== null) {
    defects.push("price-claimed");
  }
  return done();
}

/** 当前默认声明: 五层 (星云/玻璃/光流/大脑/星点), 层距 18px,
 *  透视 900px, 倾斜 6°, screen 叠加让光透出来. */
export function currentHoloStackClaim(): HoloStackClaim {
  return {
    enabled: true,
    layers: 5,
    layer_gap_px: 18,
    perspective_px: 900,
    tilt_deg: 6,
    opacity: 0.9,
    blend: "screen",
    facade_ready: false,
    accepted: false,
    price: null,
  };
}

/** 逐层堆叠表: 第 i 层 translateZ = i*layer_gap_px, 不透明度逐层
 *  衰减 (越靠前越透, 大脑不被糊住). 输入先过严格校验, 不合法或
 *  enabled=false 或 opacity=0 返回空数组 (fail-closed, 不假装全息). */
export function holoStackLayers(claim: unknown): Array<{
  index: number; translate_z_px: number; opacity: number; blend: string;
}> {
  if (!validateHoloStackClaim(claim).ok) return [];
  const c = Object.fromEntries(ownFields(claim as object).fields) as unknown as HoloStackClaim;
  if (!c.enabled || c.opacity === 0) return [];
  return Array.from({ length: c.layers }, (_, i) => ({
    index: i,
    translate_z_px: i * c.layer_gap_px,
    opacity: Number((c.opacity * Math.pow(0.85, i)).toFixed(4)),
    blend: c.blend,
  }));
}

/** 规划全息堆叠: opts 精确键集严格校验, reducedMotion 关倾斜.
 *  非法输入返回 ok=false + reason, 不抛错, price 恒 null. */
export function planCockpitHoloStack(opts: {
  layers?: number; reducedMotion?: boolean;
} = {}) {
  const fail = (reason: string) =>
    ({ ok: false as const, reason, facade_ready: false as const, price: null });
  if (typeof opts !== "object" || opts === null || Array.isArray(opts)) {
    return fail("opts-not-object");
  }
  const allowed = new Set(["layers", "reducedMotion"]);
  const { fields, bad } = ownFields(opts);
  if (bad.length) return fail("invalid_holo_stack_input");
  for (const k of fields.keys()) {
    if (k.toLowerCase() !== foldKey(k) || !allowed.has(k)) {
      return fail(`bad-key:${k}`);
    }
  }
  const reducedMotion = fields.get("reducedMotion");
  if (reducedMotion !== undefined && typeof reducedMotion !== "boolean") {
    return fail("reducedMotion-must-be-boolean");
  }
  const claim = currentHoloStackClaim();
  const layers = fields.get("layers");
  if (layers !== undefined) claim.layers = layers as number;
  if (reducedMotion) claim.tilt_deg = 0;
  if (claim.layers === 1) { claim.layer_gap_px = 0; claim.tilt_deg = 0; }
  const verdict = validateHoloStackClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const,
    claim,
    stack: holoStackLayers(claim),
    facade_ready: false as const,
    accepted: false as const,
    price: null,
    purchasable: false,
    summary_zh: `全息堆叠 ${claim.layers} 层 · 层距 ${claim.layer_gap_px}px · 倾斜 ${claim.tilt_deg}°`,
  };
}
