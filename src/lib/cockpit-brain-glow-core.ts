// Cockpit brain-glow core — 中央发光大脑层 + 严格校验 (James
// 2026-12-23 奢侈又强大: 中间发光大脑; 2026-12-24 最新界面缺口:
// 发光大脑被设置面板遮住只透光 — 大脑须露出来, 光要透).
// Pure logic, no bindings: radius/intensity/pulse/hue/rings the CSS
// client applies as radial-gradient glow around the central brain.
// Facade is NOT finished: facade_ready pinned strictly false, any
// claim otherwise rejected — 未完成不冒充. accepted=false,
// price=null until Commander acceptance / James pricing. Not deployed.
export const BRAIN_GLOW_LIMITS = {
  radius_px_min: 0, radius_px_max: 320,
  intensity_min: 0, intensity_max: 1,
  pulse_hz_min: 0, pulse_hz_max: 4,
  hue_min: 0, hue_max: 360,
  rings_min: 0, rings_max: 8,
} as const;

export interface BrainGlowClaim {
  enabled: boolean;
  exposed: boolean;
  radius_px: number;
  intensity: number;
  pulse_hz: number;
  hue: number;
  rings: number;
  facade_ready: boolean;
  accepted: boolean;
  price: number | null;
}

export interface BrainGlowVerdict {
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
  "enabled", "exposed", "radius_px", "intensity", "pulse_hz",
  "hue", "rings", "facade_ready", "accepted", "price",
]);

function isFiniteNumber(v: unknown): v is number {
  return typeof v === "number" && Number.isFinite(v);
}

// Own-face snapshot: only own enumerable data descriptors count;
// inherited/hidden fields read absent, accessors never invoked,
// ghost/hidden/symbol keys named-reject the whole input. Values
// are read exactly once from descriptors, never via getters.
type OwnSnap =
  | { ok: true; fields: Map<string, unknown> }
  | { ok: false; badKeys: string[] };
function cleanKeyEcho(k: string): string {
  if (k.length > 64) return "oversized";
  for (let i = 0; i < k.length; i++) {
    const c = k.charCodeAt(i);
    if (c >= 0xd800 && c <= 0xdbff) {
      const n = k.charCodeAt(i + 1);
      if (!(n >= 0xdc00 && n <= 0xdfff)) return "unprintable";
      i++;
    } else if (c >= 0xdc00 && c <= 0xdfff) return "unprintable";
    else if (c < 0x20 || c === 0x7f || c === 0xfffd) return "unprintable";
  }
  return k;
}
function ownSnapshot(input: unknown, allowed: ReadonlySet<string>): OwnSnap {
  if (typeof input !== "object" || input === null || Array.isArray(input))
    return { ok: false, badKeys: [] };
  const fields = new Map<string, unknown>();
  const badKeys: string[] = [];
  for (const k of Reflect.ownKeys(input)) {
    if (typeof k !== "string") { badKeys.push("symbol"); continue; }
    const d = Object.getOwnPropertyDescriptor(input, k);
    if (!d || !d.enumerable || !("value" in d) || !allowed.has(k)) {
      badKeys.push(cleanKeyEcho(k));
      continue;
    }
    fields.set(k, d.value);
  }
  return badKeys.length ? { ok: false, badKeys } : { ok: true, fields };
}

/** 严格校验一份发光大脑声明. 精确键集 (多余/缺失/同形字含西里尔
 *  т·ԁ U+0501/零宽/全角伪装键一律拒, 折叠查重); enabled/exposed
 *  严格 boolean; radius_px 0..320 / intensity 0..1 / pulse_hz 0..4 /
 *  hue 0..360 有限数; rings 整数 0..8 (字符串数/NaN/Infinity/
 *  boolean/小数冒充数一律拒); 开着发光 (enabled 且 intensity>0)
 *  时大脑必须露出来 exposed=true, 被遮住冒充发光一律拒;
 *  facade_ready/accepted 恒严格 false; price 恒 null.
 *  Fail-closed, 不抛错. */
export function validateBrainGlowClaim(input: unknown): BrainGlowVerdict {
  const defects: string[] = [];
  const done = (): BrainGlowVerdict => ({
    ok: defects.length === 0,
    facade_ready: false,
    defects,
  });
  if (typeof input !== "object" || input === null || Array.isArray(input)) {
    defects.push("not-object");
    return done();
  }
  const snap = ownSnapshot(input, ALLOWED_KEYS);
  if (!snap.ok) {
    for (const k of snap.badKeys) defects.push(`bad-key:${k}`);
    return done();
  }
  const rec: Record<string, unknown> = Object.create(null);
  const seen = new Set<string>();
  for (const [k, v] of snap.fields) {
    const folded = foldKey(k);
    if (k !== folded) defects.push(`bad-key:${cleanKeyEcho(k)}`);
    if (seen.has(folded)) defects.push(`dup-key:${folded}`);
    seen.add(folded);
    rec[k] = v;
  }
  for (const k of ALLOWED_KEYS) {
    if (!snap.fields.has(k)) defects.push(`missing:${k}`);
  }
  for (const k of ["enabled", "exposed"]) {
    if (snap.fields.has(k) && typeof rec[k] !== "boolean") {
      defects.push(`${k}-not-boolean`);
    }
  }
  const ranged: Array<[string, number, number]> = [
    ["radius_px", BRAIN_GLOW_LIMITS.radius_px_min, BRAIN_GLOW_LIMITS.radius_px_max],
    ["intensity", BRAIN_GLOW_LIMITS.intensity_min, BRAIN_GLOW_LIMITS.intensity_max],
    ["pulse_hz", BRAIN_GLOW_LIMITS.pulse_hz_min, BRAIN_GLOW_LIMITS.pulse_hz_max],
    ["hue", BRAIN_GLOW_LIMITS.hue_min, BRAIN_GLOW_LIMITS.hue_max],
  ];
  for (const [k, lo, hi] of ranged) {
    if (snap.fields.has(k) && (!isFiniteNumber(rec[k]) || rec[k] < lo || rec[k] > hi)) {
      defects.push(`${k}-out-of-range`);
    }
  }
  if (snap.fields.has("rings") && (!isFiniteNumber(rec.rings) ||
      !Number.isInteger(rec.rings) ||
      rec.rings < BRAIN_GLOW_LIMITS.rings_min ||
      rec.rings > BRAIN_GLOW_LIMITS.rings_max)) {
    defects.push("rings-out-of-range");
  }
  // 大脑被遮住只透光不算发光大脑: 开着且有强度就必须露出来.
  if (rec.enabled === true && isFiniteNumber(rec.intensity) &&
      rec.intensity > 0 && rec.exposed !== true) {
    defects.push("brain-occluded-glow-claimed");
  }
  if (snap.fields.has("facade_ready") && rec.facade_ready !== false) {
    defects.push("facade-claimed-ready");
  }
  if (snap.fields.has("accepted") && rec.accepted !== false) {
    defects.push("accepted-claimed");
  }
  if (snap.fields.has("price") && rec.price !== null) {
    defects.push("price-claimed");
  }
  return done();
}

/** 当前默认声明: 大脑露出来, 光晕半径 160px, 强度 0.85,
 *  脉冲 0.6Hz, 深蓝紫色相 262, 三圈光环. */
export function currentBrainGlowClaim(): BrainGlowClaim {
  return {
    enabled: true,
    exposed: true,
    radius_px: 160,
    intensity: 0.85,
    pulse_hz: 0.6,
    hue: 262,
    rings: 3,
    facade_ready: false,
    accepted: false,
    price: null,
  };
}

/** 发光大脑 CSS: 中心径向渐变 + 逐圈光环 (半径递增, 透明度逐圈
 *  衰减, 光透不糊). 输入先过严格校验, 不合法/disabled/强度 0/
 *  半径 0 返回空串 (fail-closed, 不假装发光). */
export function brainGlowCss(claim: unknown): string {
  if (!validateBrainGlowClaim(claim).ok) return "";
  const snap = ownSnapshot(claim, ALLOWED_KEYS);
  if (!snap.ok) return "";
  const c = Object.fromEntries(snap.fields) as unknown as BrainGlowClaim;
  if (!c.enabled || c.intensity === 0 || c.radius_px === 0) return "";
  const layers: string[] = [
    `radial-gradient(circle ${c.radius_px}px at 50% 50%, ` +
    `hsla(${c.hue}, 90%, 72%, ${c.intensity}) 0%, ` +
    `hsla(${c.hue}, 90%, 60%, ${Number((c.intensity * 0.45).toFixed(4))}) 55%, ` +
    `transparent 100%)`,
  ];
  for (let i = 1; i <= c.rings; i++) {
    const r = Math.round(c.radius_px * (1 + i * 0.45));
    const a = Number((c.intensity * Math.pow(0.55, i)).toFixed(4));
    layers.push(
      `radial-gradient(circle ${r}px at 50% 50%, transparent 78%, ` +
      `hsla(${c.hue}, 85%, 68%, ${a}) 92%, transparent 100%)`,
    );
  }
  return layers.join(", ");
}

/** 规划发光大脑: opts 精确键集严格校验, reducedMotion 关脉冲.
 *  非法输入返回 ok=false + reason, 不抛错, price 恒 null. */
export function planCockpitBrainGlow(opts: {
  intensity?: number; reducedMotion?: boolean;
} = {}) {
  const fail = (reason: string) =>
    ({ ok: false as const, reason, facade_ready: false as const, price: null });
  if (typeof opts !== "object" || opts === null || Array.isArray(opts)) {
    return fail("opts-not-object");
  }
  const snap = ownSnapshot(opts, new Set(["intensity", "reducedMotion"]));
  if (!snap.ok) return fail("invalid_brain_glow_input");
  const intensity = snap.fields.get("intensity");
  const reducedMotion = snap.fields.get("reducedMotion");
  if (reducedMotion !== undefined && typeof reducedMotion !== "boolean") {
    return fail("reducedMotion-must-be-boolean");
  }
  const claim = currentBrainGlowClaim();
  if (intensity !== undefined) claim.intensity = intensity as number;
  if (reducedMotion) claim.pulse_hz = 0;
  const verdict = validateBrainGlowClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const,
    claim,
    css: brainGlowCss(claim),
    facade_ready: false as const,
    accepted: false as const,
    price: null,
    purchasable: false,
    summary_zh: `发光大脑 半径 ${claim.radius_px}px · 强度 ${claim.intensity} · ${claim.rings} 圈光环`,
  };
}
