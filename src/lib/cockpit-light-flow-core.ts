// Cockpit light flow core — 全息光流束层 + 严格校验 (James
// 2026-12-23 奢侈又强大; 2026-12-24 全息是堆砌出来的: 星云/玻璃/
// 光流/发光大脑/星点分层, 本核只管光束一层: 细光束沿边框/面板
// 流动, 与 color-flow 色相渐变区分). Pure logic, no bindings, no
// external assets. Facade is NOT finished: facade_ready pinned
// strictly false, any claim otherwise rejected — 未完成不冒充.
// accepted=false, price=null until Commander acceptance / James
// pricing. Not deployed.
export const LIGHT_FLOW_TINTS = [
  "deep-blue", "violet", "aurora", "crimson", "mono",
] as const;
export type LightFlowTint = (typeof LIGHT_FLOW_TINTS)[number];

export const LIGHT_FLOW_PATHS = [
  "frame", "diagonal", "horizontal", "vertical",
] as const;
export type LightFlowPath = (typeof LIGHT_FLOW_PATHS)[number];

export const LIGHT_FLOW_LIMITS = {
  streaks_min: 1, streaks_max: 12,
  speed_px_s_min: 0, speed_px_s_max: 600,
  width_px_min: 1, width_px_max: 24,
  blur_px_min: 0, blur_px_max: 48,
  trail_pct_min: 0, trail_pct_max: 100,
  angle_deg_min: 0, angle_deg_max: 360,
  opacity_min: 0, opacity_max: 1,
} as const;

export interface LightFlowClaim {
  enabled: boolean;
  streaks: number;
  speed_px_s: number;
  width_px: number;
  blur_px: number;
  trail_pct: number;
  angle_deg: number;
  opacity: number;
  tint: string;
  path: string;
  facade_ready: boolean;
  accepted: boolean;
  price: number | null;
}

export interface LightFlowVerdict {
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
  "enabled", "streaks", "speed_px_s", "width_px", "blur_px",
  "trail_pct", "angle_deg", "opacity", "tint", "path",
  "facade_ready", "accepted", "price",
]);

function isFiniteNumber(v: unknown): v is number {
  return typeof v === "number" && Number.isFinite(v);
}

/** 严格校验一份光流束声明. 精确键集 (多余/缺失/同形字含西里尔
 *  т·ԁ/零宽/全角伪装键一律拒, 折叠后查重); enabled 严格
 *  boolean; streaks 整数 1..12; speed_px_s 0..600 / width_px
 *  1..24 / blur_px 0..48 / trail_pct 0..100 / angle_deg 0..360 /
 *  opacity 0..1 有限数 (字符串数/NaN/Infinity/boolean 冒充拒);
 *  tint/path 白名单大小写敏感; 开着流动 (enabled 且 opacity>0)
 *  时 speed 须 >0, 静止冒充流动拒; facade_ready/accepted 恒
 *  严格 false; price 恒 null. Fail-closed, 不抛错. */
export function validateLightFlowClaim(input: unknown): LightFlowVerdict {
  const defects: string[] = [];
  const done = (): LightFlowVerdict => ({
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
  if ("streaks" in rec && (!isFiniteNumber(rec.streaks) ||
      !Number.isInteger(rec.streaks) ||
      rec.streaks < LIGHT_FLOW_LIMITS.streaks_min ||
      rec.streaks > LIGHT_FLOW_LIMITS.streaks_max)) {
    defects.push("streaks-out-of-range");
  }
  const ranged: Array<[string, number, number]> = [
    ["speed_px_s", LIGHT_FLOW_LIMITS.speed_px_s_min,
      LIGHT_FLOW_LIMITS.speed_px_s_max],
    ["width_px", LIGHT_FLOW_LIMITS.width_px_min,
      LIGHT_FLOW_LIMITS.width_px_max],
    ["blur_px", LIGHT_FLOW_LIMITS.blur_px_min,
      LIGHT_FLOW_LIMITS.blur_px_max],
    ["trail_pct", LIGHT_FLOW_LIMITS.trail_pct_min,
      LIGHT_FLOW_LIMITS.trail_pct_max],
    ["angle_deg", LIGHT_FLOW_LIMITS.angle_deg_min,
      LIGHT_FLOW_LIMITS.angle_deg_max],
    ["opacity", LIGHT_FLOW_LIMITS.opacity_min,
      LIGHT_FLOW_LIMITS.opacity_max],
  ];
  for (const [k, lo, hi] of ranged) {
    if (k in rec && (!isFiniteNumber(rec[k]) || rec[k] < lo || rec[k] > hi)) {
      defects.push(`${k}-out-of-range`);
    }
  }
  if ("tint" in rec &&
      !(LIGHT_FLOW_TINTS as readonly string[]).includes(rec.tint as string)) {
    defects.push("tint-not-allowed");
  }
  if ("path" in rec &&
      !(LIGHT_FLOW_PATHS as readonly string[]).includes(rec.path as string)) {
    defects.push("path-not-allowed");
  }
  if (rec.enabled === true && isFiniteNumber(rec.opacity) &&
      rec.opacity > 0 && isFiniteNumber(rec.speed_px_s) &&
      rec.speed_px_s === 0) {
    defects.push("static-claimed-flowing");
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

/** 当前默认声明: 深蓝光束沿边框缓流, 唯一合法形状. */
export function currentLightFlowClaim(): LightFlowClaim {
  return {
    enabled: true,
    streaks: 3,
    speed_px_s: 120,
    width_px: 3,
    blur_px: 12,
    trail_pct: 35,
    angle_deg: 45,
    opacity: 0.7,
    tint: "deep-blue",
    path: "frame",
    facade_ready: false,
    accepted: false,
    price: null,
  };
}

const TINT_RGB: Record<string, string> = {
  "deep-blue": "80,160,255",
  "violet": "170,120,255",
  "aurora": "80,255,200",
  "crimson": "255,90,120",
  "mono": "220,230,245",
};

/** 光束 CSS 串: 输入先过严格校验; 未启用/opacity=0/非法返回
 *  空串 (fail-closed, 不假装有光). 每束一条 linear-gradient
 *  光带 (拖尾 trail_pct 渐隐), 束间相位均布, blur 出辉光. */
export function lightFlowCss(claim: unknown): string {
  if (!validateLightFlowClaim(claim).ok) return "";
  const c = claim as LightFlowClaim;
  if (!c.enabled || c.opacity === 0) return "";
  const rgb = TINT_RGB[c.tint];
  const layers: string[] = [];
  for (let i = 0; i < c.streaks; i++) {
    const phase = Math.round((i / c.streaks) * 10000) / 100;
    const head = Math.min(100, phase + c.trail_pct);
    layers.push(
      `linear-gradient(${c.angle_deg}deg, transparent ${phase}%, ` +
      `rgba(${rgb},${c.opacity}) ${head}%, transparent 100%)`);
  }
  return `background:${layers.join(",")};` +
    `filter:blur(${c.blur_px}px);` +
    `--light-flow-width:${c.width_px}px;` +
    `--light-flow-speed:${c.speed_px_s}px/s;` +
    `--light-flow-path:${c.path}`;
}

/** 规划光流束: opts 精确键集严格校验. reducedMotion=true 关
 *  流动 (enabled 落 false, 不冒充静止也流动); 非法输入返回
 *  ok=false + reason, 不抛错, price 恒 null. */
export function planCockpitLightFlow(opts: {
  enabled?: boolean; streaks?: number; speedPxS?: number;
  widthPx?: number; blurPx?: number; trailPct?: number;
  angleDeg?: number; opacity?: number; tint?: string; path?: string;
  reducedMotion?: boolean;
} = {}) {
  const fail = (reason: string) =>
    ({ ok: false as const, reason, facade_ready: false as const, price: null });
  if (typeof opts !== "object" || opts === null || Array.isArray(opts)) {
    return fail("opts-not-object");
  }
  const allowed = new Set([
    "enabled", "streaks", "speedPxS", "widthPx", "blurPx", "trailPct",
    "angleDeg", "opacity", "tint", "path", "reducedMotion",
  ]);
  for (const k of Object.keys(opts)) {
    // camelCase 合法键只比小写折叠形, 同形字/零宽/全角仍被挡
    if (k.toLowerCase() !== foldKey(k) || !allowed.has(k)) {
      return fail(`bad-key:${k}`);
    }
  }
  if (opts.enabled !== undefined && typeof opts.enabled !== "boolean") {
    return fail("enabled-must-be-boolean");
  }
  if (opts.reducedMotion !== undefined &&
      typeof opts.reducedMotion !== "boolean") {
    return fail("reducedMotion-must-be-boolean");
  }
  const claim: LightFlowClaim = {
    ...currentLightFlowClaim(),
    ...(opts.enabled !== undefined ? { enabled: opts.enabled } : {}),
    ...(opts.streaks !== undefined ? { streaks: opts.streaks } : {}),
    ...(opts.speedPxS !== undefined ? { speed_px_s: opts.speedPxS } : {}),
    ...(opts.widthPx !== undefined ? { width_px: opts.widthPx } : {}),
    ...(opts.blurPx !== undefined ? { blur_px: opts.blurPx } : {}),
    ...(opts.trailPct !== undefined ? { trail_pct: opts.trailPct } : {}),
    ...(opts.angleDeg !== undefined ? { angle_deg: opts.angleDeg } : {}),
    ...(opts.opacity !== undefined ? { opacity: opts.opacity } : {}),
    ...(opts.tint !== undefined ? { tint: opts.tint } : {}),
    ...(opts.path !== undefined ? { path: opts.path } : {}),
    ...(opts.reducedMotion === true ? { enabled: false } : {}),
  };
  const verdict = validateLightFlowClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const,
    claim,
    css: lightFlowCss(claim),
    facade_ready: false as const,
    accepted: false as const,
    price: null,
    purchasable: false,
    summary_zh: claim.enabled
      ? `光流束开 · ${claim.streaks} 束 · ${claim.path} · ${claim.speed_px_s}px/s`
      : "光流束关（静止，不冒充流动）",
  };
}
