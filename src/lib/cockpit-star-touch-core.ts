// Cockpit star-touch core — 星点触摸层 + 严格校验 (James 2026-12-23
// 奢侈又强大: 闪光点是用户知识库图谱, 触摸星点打开知识库, 手机
// 按钮可全息点击; 2026-12-24 最新界面知识节点/链接星图). Pure
// logic, no bindings. Facade is NOT finished: facade_ready pinned
// strictly false, any claim otherwise rejected — 未完成不冒充.
// accepted=false, price=null until Commander acceptance / James
// pricing. Not deployed.
export const STAR_TOUCH_TINTS = [
  "deep-blue", "violet", "aurora", "crimson", "mono",
] as const;

export const STAR_TOUCH_LIMITS = {
  star_count_min: 0, star_count_max: 4096,
  hit_radius_px_min: 22, hit_radius_px_max: 96,
  glow_radius_px_min: 0, glow_radius_px_max: 64,
  pulse_hz_min: 0, pulse_hz_max: 4,
  label_max_chars: 64,
} as const;

export interface StarTouchClaim {
  enabled: boolean;
  star_count: number;
  hit_radius_px: number;
  glow_radius_px: number;
  pulse_hz: number;
  tint: string;
  selected_star_id: string | null;
  label_visible: boolean;
  facade_ready: boolean;
  accepted: boolean;
  price: number | null;
}

export interface StarTouchVerdict {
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
  "enabled", "star_count", "hit_radius_px", "glow_radius_px",
  "pulse_hz", "tint", "selected_star_id", "label_visible",
  "facade_ready", "accepted", "price",
]);

const STAR_ID_RE = /^[a-z][a-z0-9_-]{0,63}$/;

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

/** 严格校验一份星点触摸声明. 精确键集 (多余/缺失/同形字/零宽/全角
 *  伪装键一律拒); enabled/label_visible 严格 boolean; star_count
 *  整数 0..4096; hit_radius_px 22..96 (触摸命中半径不许小于 22px,
 *  小星点冒充可点拒); glow_radius_px 0..64; pulse_hz 0..4
 *  (字符串数/NaN/Infinity/boolean 冒充数一律拒); tint 五色白名单
 *  (大小写敏感); selected_star_id 恒 null 或小写模式 id, 且无星
 *  (star_count=0) 时恒 null 不冒充已选中; 未启用时不许带选中星;
 *  facade_ready/accepted 恒严格 false; price 恒 null.
 *  Fail-closed, 不抛错. */
export function validateStarTouchClaim(input: unknown): StarTouchVerdict {
  const defects: string[] = [];
  const done = (): StarTouchVerdict => ({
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
  for (const k of ["enabled", "label_visible"]) {
    if (fields.has(k) && typeof rec[k] !== "boolean") {
      defects.push(`${k}-not-boolean`);
    }
  }
  if (fields.has("star_count") &&
      (!isFiniteNumber(rec.star_count) ||
        !Number.isInteger(rec.star_count) ||
        rec.star_count < STAR_TOUCH_LIMITS.star_count_min ||
        rec.star_count > STAR_TOUCH_LIMITS.star_count_max)) {
    defects.push("star_count-out-of-range");
  }
  const ranged: Array<[string, number, number]> = [
    ["hit_radius_px", STAR_TOUCH_LIMITS.hit_radius_px_min,
      STAR_TOUCH_LIMITS.hit_radius_px_max],
    ["glow_radius_px", STAR_TOUCH_LIMITS.glow_radius_px_min,
      STAR_TOUCH_LIMITS.glow_radius_px_max],
    ["pulse_hz", STAR_TOUCH_LIMITS.pulse_hz_min,
      STAR_TOUCH_LIMITS.pulse_hz_max],
  ];
  for (const [k, lo, hi] of ranged) {
    if (fields.has(k) && (!isFiniteNumber(rec[k]) || rec[k] < lo || rec[k] > hi)) {
      defects.push(`${k}-out-of-range`);
    }
  }
  if (fields.has("tint") &&
      !(STAR_TOUCH_TINTS as readonly string[]).includes(rec.tint as string)) {
    defects.push("tint-not-allowed");
  }
  if (fields.has("selected_star_id")) {
    const id = rec.selected_star_id;
    if (id !== null &&
        (typeof id !== "string" || !STAR_ID_RE.test(id))) {
      defects.push("selected_star_id-not-allowed");
    }
    if (id !== null && rec.star_count === 0) {
      defects.push("selected-without-stars");
    }
    if (id !== null && rec.enabled === false) {
      defects.push("selected-while-disabled");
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

/** 当前默认声明: 星点触摸开, 示例星数不冒充真数 (star_count 为
 *  占位上限内示例, 真数走大脑直读), 命中半径 28px, 未选中. */
export function currentStarTouchClaim(): StarTouchClaim {
  return {
    enabled: true,
    star_count: 128,
    hit_radius_px: 28,
    glow_radius_px: 18,
    pulse_hz: 1.2,
    tint: "deep-blue",
    selected_star_id: null,
    label_visible: true,
    facade_ready: false,
    accepted: false,
    price: null,
  };
}

/** 星点触摸 CSS: 合法且 enabled 且有星才出命中区+辉光串,
 *  非法/禁用/无星返回空串 (fail-closed, 不假装可点). */
export function starTouchCss(claim: unknown): string {
  if (!validateStarTouchClaim(claim).ok) return "";
  const c = Object.fromEntries(ownFields(claim as object).fields) as unknown as StarTouchClaim;
  if (!c.enabled || c.star_count === 0) return "";
  const d = c.hit_radius_px * 2;
  return `width:${d}px;height:${d}px;border-radius:50%;` +
    `box-shadow:0 0 ${c.glow_radius_px}px currentColor;` +
    `touch-action:manipulation;cursor:pointer;`;
}

/** 星点命中判定: 触点距星心距离先过声明校验; 未启用/无星/坏坐标
 *  返回 false; 距离 <= hit_radius_px 才算触中 (打开该知识库). */
export function resolveStarTouch(
  claim: unknown, dx: unknown, dy: unknown,
): boolean {
  if (!validateStarTouchClaim(claim).ok) return false;
  const c = Object.fromEntries(ownFields(claim as object).fields) as unknown as StarTouchClaim;
  if (!c.enabled || c.star_count === 0) return false;
  if (!isFiniteNumber(dx) || !isFiniteNumber(dy)) return false;
  return Math.hypot(dx, dy) <= c.hit_radius_px;
}

/** 规划星点触摸: opts 精确键集严格校验; reducedMotion 关脉冲
 *  (pulse_hz=0), 非法返回 ok=false+reason, 不抛错, price 恒 null. */
export function planCockpitStarTouch(opts: {
  enabled?: boolean; hitRadiusPx?: number; tint?: string;
  selectedStarId?: string | null; reducedMotion?: boolean;
} = {}) {
  const fail = (reason: string) =>
    ({ ok: false as const, reason, facade_ready: false as const, price: null });
  if (typeof opts !== "object" || opts === null || Array.isArray(opts)) {
    return fail("opts-not-object");
  }
  const allowed = new Set([
    "enabled", "hitRadiusPx", "tint", "selectedStarId", "reducedMotion",
  ]);
  const { fields, bad } = ownFields(opts);
  if (bad.length) return fail("invalid_star_touch_input");
  for (const k of fields.keys()) {
    if (k.toLowerCase() !== foldKey(k) || !allowed.has(k)) {
      return fail(`bad-key:${k}`);
    }
  }
  const o = Object.fromEntries(fields) as typeof opts;
  if (o.enabled !== undefined && typeof o.enabled !== "boolean") {
    return fail("enabled-must-be-boolean");
  }
  if (o.reducedMotion !== undefined &&
      typeof o.reducedMotion !== "boolean") {
    return fail("reducedMotion-must-be-boolean");
  }
  const claim: StarTouchClaim = {
    ...currentStarTouchClaim(),
    ...(o.enabled !== undefined ? { enabled: o.enabled } : {}),
    ...(o.hitRadiusPx !== undefined
      ? { hit_radius_px: o.hitRadiusPx } : {}),
    ...(o.tint !== undefined ? { tint: o.tint } : {}),
    ...(o.selectedStarId !== undefined
      ? { selected_star_id: o.selectedStarId } : {}),
  };
  if (o.reducedMotion === true) claim.pulse_hz = 0;
  const verdict = validateStarTouchClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const,
    claim,
    css: starTouchCss(claim),
    facade_ready: false as const,
    accepted: false as const,
    price: null,
    purchasable: false,
    summary_zh: claim.enabled
      ? `星点触摸开 · 命中半径${claim.hit_radius_px}px · ${claim.tint}`
      : "星点触摸关",
  };
}
