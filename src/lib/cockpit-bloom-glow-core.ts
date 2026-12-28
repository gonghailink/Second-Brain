// Bloom glow layer (Bloom辉光层 2026-12-23, 素材融合序:
// Bloom辉光): Unreal-style bloom post-process over the
// glowing brain — bright-pass soft-knee threshold, mip
// downsample blur pyramid, additive composite back. Pure
// config core; canvas client captures the glow-brain canvas
// and composites. No earth, price=null, not deployed.
export type BloomDensity = "basic" | "luxury";
export interface BloomPass {
  level: number; scale: number; radius_px: number; weight: number;
}

// Own-face snapshot: only own enumerable data descriptors count;
// inherited/hidden fields read absent, accessors never invoked,
// ghost/hidden/symbol keys reject the whole input.
type OwnSnap = { ok: true; fields: Map<string, unknown> } | { ok: false };
function ownSnapshot(input: unknown, allowed: ReadonlySet<string>): OwnSnap {
  if (typeof input !== "object" || input === null || Array.isArray(input))
    return { ok: false };
  const fields = new Map<string, unknown>();
  for (const k of Reflect.ownKeys(input)) {
    if (typeof k !== "string" || !allowed.has(k)) return { ok: false };
    const d = Object.getOwnPropertyDescriptor(input, k);
    if (!d || !d.enumerable || !("value" in d)) return { ok: false };
    fields.set(k, d.value);
  }
  return { ok: true, fields };
}
const PASSES: Record<BloomDensity, number> = { basic: 3, luxury: 5 };
export function planCockpitBloomGlow(opts: {
  density?: BloomDensity; motion?: boolean; reducedMotion?: boolean;
} = {}) {
  const snap = ownSnapshot(opts, new Set(["density", "motion", "reducedMotion"]));
  if (!snap.ok)
    return { ok: false as const, reason: "invalid_bloom_glow_input", price: null };
  const densityIn = snap.fields.get("density");
  const motionIn = snap.fields.get("motion");
  const reducedIn = snap.fields.get("reducedMotion");
  const density = densityIn ?? "luxury";
  if (density !== "basic" && density !== "luxury")
    return { ok: false as const, reason: "unknown_density", price: null };
  if (motionIn !== undefined && typeof motionIn !== "boolean")
    return { ok: false as const, reason: "motion_must_be_boolean", price: null };
  if (reducedIn !== undefined && typeof reducedIn !== "boolean")
    return { ok: false as const, reason: "reduced_motion_must_be_boolean", price: null };
  const levels = PASSES[density];
  // Mip pyramid: each level half resolution, blur radius
  // doubles, weight decays — wide soft halo + tight core glow.
  const passes: BloomPass[] = Array.from({ length: levels }, (_, i) => ({
    level: i,
    scale: Math.round(Math.pow(0.5, i + 1) * 10000) / 10000,
    radius_px: 6 * Math.pow(2, i),
    weight: Math.round(Math.pow(0.72, i) * 1000) / 1000,
  }));
  const motionOn = motionIn !== false && !reducedIn;
  // Soft-knee bright pass: luminance below threshold-knee
  // contributes 0, above threshold+knee full, smooth between
  // (no hard clipping halo edge). Curve sampled for client.
  const threshold = density === "luxury" ? 0.62 : 0.68;
  const knee = 0.18;
  const curve = Array.from({ length: 9 }, (_, i) => {
    const lum = i / 8;
    const x = Math.min(1, Math.max(0, (lum - (threshold - knee)) / (2 * knee)));
    const soft = x * x * (3 - 2 * x);
    return { lum, factor: Math.round(soft * 1000) / 1000 };
  });
  return {
    ok: true as const, price: null, density,
    model: "bloom_glow" as const,
    source: "cockpit-glow-brain" as const, earth: false as const,
    bright_pass: { threshold, knee, curve },
    passes, pass_count: passes.length,
    composite: {
      mode: "lighter" as const,
      strength: density === "luxury" ? 0.55 : 0.4,
      // breathing sync with glow brain 4200ms: bloom swells
      // with the brain, never strobes. Reduced motion static.
      breathing: { period_ms: 4200, strength_amp: motionOn ? 0.1 : 0 },
      max_alpha: 0.6,
      // Mobile bloom cap: additive passes over a small
      // portrait frame wash white; phones composite at
      // most half desktop strength/alpha.
      mobile: {
        max_width_px: 640, no_washout: true as const,
        strength_cap: 0.3, max_alpha_cap: 0.35,
      },
    },
    tints: ["#67e8f9", "#22d3ee", "#a78bfa", "#fbbf24", "#f0abfc"],
    motion: motionOn,
  };
}

// ---- merged increment (liudi-merge-push2-1224): strict-validation core appended, origin implementation above preserved ----
// Cockpit bloom glow core — 全息辉光堆叠 + 严格校验 (James 2026-12-23
// 奢侈又强大; 2026-12-24 指挥官: 全息是堆砌出来的). Pure logic, no
// bindings: layered drop-shadow stack the canvas/CSS client renders.
// Facade is NOT finished: facade_ready pinned strictly false, any claim
// otherwise rejected — 未完成不冒充. accepted=false, price=null until
// Commander acceptance / James pricing. Not deployed.
export const BLOOM_GLOW_TINTS = [
  "#22d3ee", "#67e8f9", "#a5f3fc", "#818cf8", "#fbbf24",
] as const;
export type BloomGlowTint = (typeof BLOOM_GLOW_TINTS)[number];

export const BLOOM_GLOW_LIMITS = {
  layers_min: 1, layers_max: 5,
  radius_px_min: 0, radius_px_max: 64,
  intensity_min: 0, intensity_max: 1,
  opacity_min: 0, opacity_max: 1,
} as const;

export interface BloomGlowClaim {
  enabled: boolean;
  layers: number;
  radius_px: number;
  intensity: number;
  opacity: number;
  tint: string;
  facade_ready: boolean;
  accepted: boolean;
  price: number | null;
}

export interface BloomGlowVerdict {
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
  "enabled", "layers", "radius_px", "intensity", "opacity", "tint",
  "facade_ready", "accepted", "price",
]);

function isFiniteNumber(v: unknown): v is number {
  return typeof v === "number" && Number.isFinite(v);
}

/** 严格校验一份辉光声明. 精确键集 (多余/缺失/同形字/零宽/全角伪装
 *  键一律拒); enabled 严格 boolean; layers 整数 1..5; radius_px 有限
 *  数 0..64; intensity/opacity 有限数 0..1 (字符串数/NaN/Infinity/
 *  boolean 冒充数一律拒); tint 须在白名单; facade_ready/accepted 恒
 *  严格 false; price 恒 null. Fail-closed, 不抛错. */
export function validateBloomGlowClaim(input: unknown): BloomGlowVerdict {
  const defects: string[] = [];
  const done = (): BloomGlowVerdict => ({
    ok: defects.length === 0,
    facade_ready: false,
    defects,
  });
  if (typeof input !== "object" || input === null || Array.isArray(input)) {
    defects.push("not-object");
    return done();
  }
  const rec: Record<string, unknown> = Object.create(null);
  const seen = new Set<string>();
  for (const k of Reflect.ownKeys(input)) {
    if (typeof k !== "string") { defects.push("bad-key:symbol"); continue; }
    const d = Object.getOwnPropertyDescriptor(input, k);
    const folded = foldKey(k);
    if (!d || !d.enumerable || !("value" in d) || k !== folded || !ALLOWED_KEYS.has(k)) {
      defects.push(`bad-key:${k}`);
    } else {
      rec[k] = d.value;
    }
    if (seen.has(folded)) defects.push(`dup-key:${folded}`);
    seen.add(folded);
  }
  for (const k of ALLOWED_KEYS) {
    if (!(k in rec)) defects.push(`missing:${k}`);
  }
  if ("enabled" in rec && typeof rec.enabled !== "boolean") {
    defects.push("enabled-not-boolean");
  }
  if ("layers" in rec) {
    const v = rec.layers;
    if (!isFiniteNumber(v) || !Number.isInteger(v) ||
        v < BLOOM_GLOW_LIMITS.layers_min || v > BLOOM_GLOW_LIMITS.layers_max) {
      defects.push("layers-out-of-range");
    }
  }
  const ranged: Array<[string, number, number]> = [
    ["radius_px", BLOOM_GLOW_LIMITS.radius_px_min, BLOOM_GLOW_LIMITS.radius_px_max],
    ["intensity", BLOOM_GLOW_LIMITS.intensity_min, BLOOM_GLOW_LIMITS.intensity_max],
    ["opacity", BLOOM_GLOW_LIMITS.opacity_min, BLOOM_GLOW_LIMITS.opacity_max],
  ];
  for (const [k, lo, hi] of ranged) {
    if (k in rec && (!isFiniteNumber(rec[k]) || rec[k] < lo || rec[k] > hi)) {
      defects.push(`${k}-out-of-range`);
    }
  }
  if ("tint" in rec &&
      !(BLOOM_GLOW_TINTS as readonly string[]).includes(rec.tint as string)) {
    defects.push("tint-not-allowed");
  }
  if ("facade_ready" in rec && rec.facade_ready !== false) {
    defects.push("facade-claimed-ready");
  }
  if ("accepted" in rec && rec.accepted !== false) {
    defects.push("accepted-claimed");
  }
  if ("price" in rec && rec.price !== null) {
    defects.push("price-claimed");
  }
  return done();
}

/** 当前实盘默认声明: 唯一合法形状, 供组装后过 validateBloomGlowClaim. */
export function currentBloomGlowClaim(): BloomGlowClaim {
  return {
    enabled: true,
    layers: 3,
    radius_px: 18,
    intensity: 0.65,
    opacity: 0.8,
    tint: BLOOM_GLOW_TINTS[0],
    facade_ready: false,
    accepted: false,
    price: null,
  };
}

function hexToRgb(hex: string): [number, number, number] {
  return [
    parseInt(hex.slice(1, 3), 16),
    parseInt(hex.slice(3, 5), 16),
    parseInt(hex.slice(5, 7), 16),
  ];
}

/** 堆叠辉光: 每层半径翻倍、透明度衰减, 返回 CSS drop-shadow 串.
 *  输入先过严格校验, 不合法或 enabled=false 返回空串 (fail-closed). */
export function bloomGlowStack(claim: unknown): string {
  if (!validateBloomGlowClaim(claim).ok) return "";
  const snap = ownSnapshot(claim, ALLOWED_KEYS);
  if (!snap.ok) return "";
  const c = Object.fromEntries(snap.fields) as unknown as BloomGlowClaim;
  if (!c.enabled || c.intensity === 0 || c.opacity === 0 || c.radius_px === 0) {
    return "";
  }
  const [r, g, b] = hexToRgb(c.tint);
  const parts: string[] = [];
  for (let i = 0; i < c.layers; i++) {
    const radius = c.radius_px * Math.pow(2, i);
    const alpha = c.opacity * c.intensity * Math.pow(0.55, i);
    parts.push(
      `drop-shadow(0 0 ${radius}px rgba(${r},${g},${b},${alpha.toFixed(4)}))`,
    );
  }
  return parts.join(" ");
}

/** 规划辉光: opts 精确键集严格校验, reducedMotion 关辉光.
 *  非法输入返回 ok=false + reason, 不抛错, price 恒 null. */
export function planCockpitBloomGlowStrict(opts: {
  layers?: number; radiusPx?: number; intensity?: number;
  opacity?: number; tint?: string; reducedMotion?: boolean;
} = {}) {
  const fail = (reason: string) =>
    ({ ok: false as const, reason, facade_ready: false as const, price: null });
  if (typeof opts !== "object" || opts === null || Array.isArray(opts)) {
    return fail("opts-not-object");
  }
  const allowed = new Set([
    "layers", "radiusPx", "intensity", "opacity", "tint", "reducedMotion",
  ]);
  for (const k of Reflect.ownKeys(opts)) {
    // camelCase 合法键只比小写折叠形, 同形字/零宽/全角仍被挡;
    // 隐藏/symbol/accessor 键同样整单拒, getter 永不调用
    if (typeof k !== "string") return fail("bad-key:symbol");
    const d = Object.getOwnPropertyDescriptor(opts, k);
    if (!d || !d.enumerable || !("value" in d) ||
        k.toLowerCase() !== foldKey(k) || !allowed.has(k)) {
      return fail(`bad-key:${k}`);
    }
  }
  const snap = ownSnapshot(opts, allowed);
  if (!snap.ok) return fail("opts-not-object");
  const get = (k: string) => snap.fields.get(k);
  const reducedMotion = get("reducedMotion");
  if (reducedMotion !== undefined && typeof reducedMotion !== "boolean") {
    return fail("reducedMotion-must-be-boolean");
  }
  const claim: BloomGlowClaim = {
    ...currentBloomGlowClaim(),
    enabled: !(reducedMotion ?? false),
    ...(get("layers") !== undefined ? { layers: get("layers") as number } : {}),
    ...(get("radiusPx") !== undefined ? { radius_px: get("radiusPx") as number } : {}),
    ...(get("intensity") !== undefined ? { intensity: get("intensity") as number } : {}),
    ...(get("opacity") !== undefined ? { opacity: get("opacity") as number } : {}),
    ...(get("tint") !== undefined ? { tint: get("tint") as string } : {}),
  };
  const verdict = validateBloomGlowClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const,
    claim,
    stack: bloomGlowStack(claim),
    facade_ready: false as const,
    accepted: false as const,
    price: null,
    purchasable: false,
    summary_zh: claim.enabled
      ? `全息辉光堆叠 ${claim.layers} 层 · 半径 ${claim.radius_px}px · 强度 ${claim.intensity}`
      : "辉光静止（减少动态）",
  };
}
