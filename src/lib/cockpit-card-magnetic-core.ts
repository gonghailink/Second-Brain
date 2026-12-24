// Cockpit card magnetic core — 卡片磁吸悬浮 + 严格校验 (James 2026-12-23
// 奢侈又强大/全息触摸动感; 2026-12-24 指挥官: 全息是堆砌出来的;
// batch10 光标星尘面: 星尘拖尾+卡片磁吸悬浮). Pure logic, no bindings:
// magnetic pull parameters the client applies to cockpit cards as the
// pointer nears them (translate toward cursor, capped, spring return).
// Facade is NOT finished: facade_ready pinned strictly false, any claim
// otherwise rejected — 未完成不冒充. accepted=false, price=null until
// Commander acceptance / James pricing. Not deployed.
export const CARD_MAGNETIC_EASINGS = [
  "ease", "ease-in-out", "cubic-bezier(0.22,1,0.36,1)",
  "cubic-bezier(0.34,1.56,0.64,1)", "linear",
] as const;
export type CardMagneticEasing = (typeof CARD_MAGNETIC_EASINGS)[number];

export const CARD_MAGNETIC_LIMITS = {
  radius_px_min: 0, radius_px_max: 480,
  pull_px_min: 0, pull_px_max: 24,
  strength_min: 0, strength_max: 1,
  scale_min: 1, scale_max: 1.08,
  return_ms_min: 0, return_ms_max: 1200,
} as const;

export interface CardMagneticClaim {
  enabled: boolean;
  radius_px: number;
  pull_px: number;
  strength: number;
  scale: number;
  return_ms: number;
  easing: string;
  facade_ready: boolean;
  accepted: boolean;
  price: number | null;
}

export interface CardMagneticVerdict {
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
  "enabled", "radius_px", "pull_px", "strength", "scale",
  "return_ms", "easing", "facade_ready", "accepted", "price",
]);

function isFiniteNumber(v: unknown): v is number {
  return typeof v === "number" && Number.isFinite(v);
}

/** 严格校验一份卡片磁吸声明. 精确键集 (多余/缺失/同形字/零宽/全角
 *  伪装键一律拒); enabled 严格 boolean; radius_px/pull_px/strength/
 *  scale 有限数且在限内, return_ms 整数且在限内 (字符串数/NaN/
 *  Infinity/boolean 冒充数一律拒); easing 须在白名单; 开着磁吸
 *  (enabled 且 strength>0) 时半径与拉力恒 >0, 静止冒充磁吸拒;
 *  facade_ready/accepted 恒严格 false; price 恒 null. Fail-closed,
 *  不抛错. */
export function validateCardMagneticClaim(input: unknown): CardMagneticVerdict {
  const defects: string[] = [];
  const done = (): CardMagneticVerdict => ({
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
    if (!(k in rec)) defects.push(`missing:${k}`);
  }
  if ("enabled" in rec && typeof rec.enabled !== "boolean") {
    defects.push("enabled-not-boolean");
  }
  const ranged: Array<[string, number, number]> = [
    ["radius_px", CARD_MAGNETIC_LIMITS.radius_px_min, CARD_MAGNETIC_LIMITS.radius_px_max],
    ["pull_px", CARD_MAGNETIC_LIMITS.pull_px_min, CARD_MAGNETIC_LIMITS.pull_px_max],
    ["strength", CARD_MAGNETIC_LIMITS.strength_min, CARD_MAGNETIC_LIMITS.strength_max],
    ["scale", CARD_MAGNETIC_LIMITS.scale_min, CARD_MAGNETIC_LIMITS.scale_max],
  ];
  for (const [k, lo, hi] of ranged) {
    if (k in rec && (!isFiniteNumber(rec[k]) || rec[k] < lo || rec[k] > hi)) {
      defects.push(`${k}-out-of-range`);
    }
  }
  if ("return_ms" in rec) {
    const v = rec.return_ms;
    if (!isFiniteNumber(v) || !Number.isInteger(v) ||
        v < CARD_MAGNETIC_LIMITS.return_ms_min ||
        v > CARD_MAGNETIC_LIMITS.return_ms_max) {
      defects.push("return_ms-out-of-range");
    }
  }
  if ("easing" in rec &&
      !(CARD_MAGNETIC_EASINGS as readonly string[]).includes(rec.easing as string)) {
    defects.push("easing-not-allowed");
  }
  // 开着磁吸却零半径/零拉力 = 静止冒充磁吸; 关着/零强度不误杀.
  if (rec.enabled === true && isFiniteNumber(rec.strength) && rec.strength > 0 &&
      isFiniteNumber(rec.radius_px) && isFiniteNumber(rec.pull_px) &&
      (rec.radius_px === 0 || rec.pull_px === 0)) {
    defects.push("static-claimed-magnetic");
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

/** 当前实盘默认声明: 唯一合法形状, 供组装后过 validateCardMagneticClaim. */
export function currentCardMagneticClaim(): CardMagneticClaim {
  return {
    enabled: true,
    radius_px: 160,
    pull_px: 8,
    strength: 0.35,
    scale: 1.02,
    return_ms: 320,
    easing: CARD_MAGNETIC_EASINGS[2],
    facade_ready: false,
    accepted: false,
    price: null,
  };
}

/** 磁吸位移: 指针距卡心 (dx,dy), 半径内按距离衰减拉向指针, 位移
 *  封顶 pull_px; 半径外/不合法/禁用返回零位移 (fail-closed). */
export function cardMagneticOffset(
  claim: unknown, dx: number, dy: number,
): { x: number; y: number; scale: number } {
  const still = { x: 0, y: 0, scale: 1 };
  if (!validateCardMagneticClaim(claim).ok) return still;
  const c = claim as CardMagneticClaim;
  if (!c.enabled || c.strength === 0) return still;
  if (!isFiniteNumber(dx) || !isFiniteNumber(dy)) return still;
  const dist = Math.hypot(dx, dy);
  if (dist === 0 || dist >= c.radius_px) return still;
  const falloff = 1 - dist / c.radius_px;
  const pull = Math.min(c.pull_px, dist * c.strength * falloff);
  const unit = pull / dist;
  return {
    x: Math.round(dx * unit * 100) / 100,
    y: Math.round(dy * unit * 100) / 100,
    scale: Math.round((1 + (c.scale - 1) * falloff) * 1000) / 1000,
  };
}

/** 磁吸回弹 CSS: transform transition 串. 输入先过严格校验, 不合法
 *  或 enabled=false 返回静止值 (fail-closed). */
export function cardMagneticCss(claim: unknown): { transition: string } {
  if (!validateCardMagneticClaim(claim).ok) return { transition: "none" };
  const c = claim as CardMagneticClaim;
  if (!c.enabled || c.strength === 0 || c.return_ms === 0) {
    return { transition: "none" };
  }
  return { transition: `transform ${c.return_ms}ms ${c.easing}` };
}

/** 规划磁吸: opts 精确键集严格校验, reducedMotion 关磁吸.
 *  非法输入返回 ok=false + reason, 不抛错, price 恒 null. */
export function planCockpitCardMagnetic(opts: {
  radiusPx?: number; pullPx?: number; strength?: number;
  scale?: number; returnMs?: number; easing?: string;
  reducedMotion?: boolean;
} = {}) {
  const fail = (reason: string) =>
    ({ ok: false as const, reason, facade_ready: false as const, price: null });
  if (typeof opts !== "object" || opts === null || Array.isArray(opts)) {
    return fail("opts-not-object");
  }
  const allowed = new Set([
    "radiusPx", "pullPx", "strength", "scale", "returnMs",
    "easing", "reducedMotion",
  ]);
  for (const k of Object.keys(opts)) {
    // camelCase 合法键只比小写折叠形, 同形字/零宽/全角仍被挡
    if (k.toLowerCase() !== foldKey(k) || !allowed.has(k)) {
      return fail(`bad-key:${k}`);
    }
  }
  if (opts.reducedMotion !== undefined &&
      typeof opts.reducedMotion !== "boolean") {
    return fail("reducedMotion-must-be-boolean");
  }
  const claim: CardMagneticClaim = {
    ...currentCardMagneticClaim(),
    enabled: !(opts.reducedMotion ?? false),
    ...(opts.radiusPx !== undefined ? { radius_px: opts.radiusPx } : {}),
    ...(opts.pullPx !== undefined ? { pull_px: opts.pullPx } : {}),
    ...(opts.strength !== undefined ? { strength: opts.strength } : {}),
    ...(opts.scale !== undefined ? { scale: opts.scale } : {}),
    ...(opts.returnMs !== undefined ? { return_ms: opts.returnMs } : {}),
    ...(opts.easing !== undefined ? { easing: opts.easing } : {}),
  };
  const verdict = validateCardMagneticClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const,
    claim,
    css: cardMagneticCss(claim),
    facade_ready: false as const,
    accepted: false as const,
    price: null,
    purchasable: false,
    summary_zh: claim.enabled
      ? `卡片磁吸 半径 ${claim.radius_px}px · 拉力 ${claim.pull_px}px · 强度 ${claim.strength}`
      : "磁吸静止（减少动态）",
  };
}
