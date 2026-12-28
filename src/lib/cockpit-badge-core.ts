// Cockpit badge core — 徽章层 + 严格校验
// (2026-12-24 最新界面: 左栏分类/扩展商店/图表锁定等处徽章计数,
// 示例数不冒充真数). Pure logic, no bindings: badge claim the
// cockpit client applies. Facade is NOT finished: facade_ready
// pinned strictly false, any claim otherwise rejected —
// 未完成不冒充. accepted=false, price=null until Commander
// acceptance / James pricing. Not deployed.
export const BADGE_TONES = [
  "neutral", "info", "success", "warning", "danger", "locked",
] as const;
export type BadgeTone = (typeof BADGE_TONES)[number];

export const BADGE_POSITIONS = [
  "top-right", "top-left", "bottom-right", "bottom-left", "inline",
] as const;
export type BadgePosition = (typeof BADGE_POSITIONS)[number];

export const BADGE_SHAPES = ["pill", "dot", "square"] as const;
export type BadgeShape = (typeof BADGE_SHAPES)[number];

export const BADGE_DISPLAY_CAPS = [9, 99, 999] as const;

export interface BadgeClaim {
  enabled: boolean;
  count: number;
  display_cap: number;
  tone: string;
  position: string;
  shape: string;
  size_px: number;
  show_zero: boolean;
  pulse: boolean;
  facade_ready: boolean;
  accepted: boolean;
  price: number | null;
}

export interface BadgeVerdict {
  ok: boolean;
  facade_ready: false;
  sellable: 0;
  defects: string[];
}

// own-face 快照: 只认自有可枚举数据描述符, 单次读值. 继承字段读
// 缺席 (不能冒充声明), accessor 具名拒且零调用, hidden/symbol 键
// 整单拒. 校验/文字/可见/plan 共用同一快照, 不再回读原对象.
function ownSnapshot(input: object): {
  fields: Map<string, unknown>; defects: string[];
} {
  const fields = new Map<string, unknown>();
  const defects: string[] = [];
  for (const k of Reflect.ownKeys(input)) {
    if (typeof k === "symbol") { defects.push("symbol-key"); continue; }
    const d = Object.getOwnPropertyDescriptor(input, k);
    if (!d) continue;
    if (!d.enumerable) { defects.push(`hidden-key:${k}`); continue; }
    if (!("value" in d)) { defects.push(`accessor-key:${k}`); continue; }
    fields.set(k, d.value);
  }
  return { fields, defects };
}
function snapshotClaim(claim: unknown): BadgeClaim {
  return Object.fromEntries(
    ownSnapshot(claim as object).fields) as unknown as BadgeClaim;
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
  "enabled", "count", "display_cap", "tone", "position", "shape",
  "size_px", "show_zero", "pulse", "facade_ready", "accepted",
  "price",
]);

function intIn(v: unknown, lo: number, hi: number): v is number {
  return typeof v === "number" && Number.isInteger(v) &&
    v >= lo && v <= hi;
}
function numIn(v: unknown, lo: number, hi: number): v is number {
  return typeof v === "number" && Number.isFinite(v) &&
    v >= lo && v <= hi;
}

/** 严格校验一份徽章声明. 精确键集 (多余/缺失/同形字/零宽/
 *  全角伪装键一律拒, 折叠查重); enabled/show_zero/pulse 严格
 *  boolean; count 整数 0..9999 (默认 0, 示例不冒充真数);
 *  display_cap 恒为 9/99/999 之一 (超限显示 cap+); tone 六值/
 *  position 五值/shape 三值白名单大小写敏感; size_px 有限数
 *  12..32, dot 形恒 ≤16 (圆点冒充大徽章拒); dot 形不显数字,
 *  show_zero 恒 false (圆点显零冒充计数拒); pulse 恒只许
 *  warning/danger (中性徽章脉冲冒充紧急拒); locked 色调恒
 *  不 pulse (灰锁不闪烁冒充可点); 字符串数/NaN/Infinity/
 *  boolean/小数冒充数拒; facade_ready/accepted 恒严格 false;
 *  price 恒 null. Fail-closed, 不抛错. */
export function validateBadgeClaim(input: unknown): BadgeVerdict {
  const defects: string[] = [];
  const done = (): BadgeVerdict => ({
    ok: defects.length === 0,
    facade_ready: false,
    sellable: 0,
    defects,
  });
  if (typeof input !== "object" || input === null || Array.isArray(input)) {
    defects.push("not-object");
    return done();
  }
  const snap = ownSnapshot(input);
  defects.push(...snap.defects);
  const rec = Object.fromEntries(snap.fields) as Record<string, unknown>;
  const seen = new Set<string>();
  for (const k of snap.fields.keys()) {
    const folded = foldKey(k);
    if (k !== folded || !ALLOWED_KEYS.has(k)) defects.push(`bad-key:${k}`);
    if (seen.has(folded)) defects.push(`dup-key:${folded}`);
    seen.add(folded);
  }
  for (const k of ALLOWED_KEYS) {
    if (!snap.fields.has(k)) defects.push(`missing:${k}`);
  }
  for (const k of ["enabled", "show_zero", "pulse"]) {
    if (k in rec && typeof rec[k] !== "boolean") {
      defects.push(`${k}-not-boolean`);
    }
  }
  if ("count" in rec && !intIn(rec.count, 0, 9999)) {
    defects.push("count-out-of-range");
  }
  if ("display_cap" in rec &&
      !(BADGE_DISPLAY_CAPS as readonly unknown[]).includes(rec.display_cap)) {
    defects.push("display_cap-not-allowed");
  }
  const toneOk = typeof rec.tone === "string" &&
    (BADGE_TONES as readonly string[]).includes(rec.tone);
  if ("tone" in rec && !toneOk) defects.push("tone-not-allowed");
  if ("position" in rec &&
      !(typeof rec.position === "string" &&
        (BADGE_POSITIONS as readonly string[]).includes(rec.position))) {
    defects.push("position-not-allowed");
  }
  const shapeOk = typeof rec.shape === "string" &&
    (BADGE_SHAPES as readonly string[]).includes(rec.shape);
  if ("shape" in rec && !shapeOk) defects.push("shape-not-allowed");
  if ("size_px" in rec) {
    if (!numIn(rec.size_px, 12, 32)) {
      defects.push("size_px-out-of-range");
    } else if (rec.shape === "dot" && rec.size_px > 16) {
      defects.push("dot-size-too-large");
    }
  }
  if (rec.shape === "dot" && rec.show_zero === true) {
    defects.push("dot-show-zero");
  }
  if (rec.pulse === true && toneOk &&
      rec.tone !== "warning" && rec.tone !== "danger") {
    defects.push("pulse-tone-mismatch");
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

/** 当前实盘默认声明: 中性 pill 徽章右上角、无计数不显零、
 *  不脉冲, 供组装后过严格校验. 计数示例不冒充真数. */
export function currentBadgeClaim(): BadgeClaim {
  return {
    enabled: true,
    count: 0,
    display_cap: 99,
    tone: "neutral",
    position: "top-right",
    shape: "pill",
    size_px: 18,
    show_zero: false,
    pulse: false,
    facade_ready: false,
    accepted: false,
    price: null,
  };
}

/** 徽章显示文字: 声明先过严格校验, 不合法/disabled 返回空串
 *  (fail-closed, 不假装有徽章); dot 形恒空串 (只显圆点);
 *  count=0 且 show_zero=false 恒空串; 超 display_cap 显示 cap+. */
export function badgeText(claim: unknown): string {
  if (!validateBadgeClaim(claim).ok) return "";
  const c = snapshotClaim(claim);
  if (!c.enabled || c.shape === "dot") return "";
  if (c.count === 0 && !c.show_zero) return "";
  return c.count > c.display_cap ? `${c.display_cap}+` : `${c.count}`;
}

/** 徽章是否可见: 合法启用且 (dot 有计数或文字非空) 才可见,
 *  非法/disabled/零计数藏零恒不可见, 不假装有提醒. */
export function badgeVisible(claim: unknown): boolean {
  if (!validateBadgeClaim(claim).ok) return false;
  const c = snapshotClaim(claim);
  if (!c.enabled) return false;
  if (c.shape === "dot") return c.count > 0;
  return badgeText(c) !== "";
}

/** 规划徽章: opts 精确键集严格校验, count 决定计数 (整数
 *  0..9999), tone 决定色调 (六值白名单). 非法输入返回
 *  ok=false + reason, 不抛错, price 恒 null, purchasable 恒 false. */
export function planCockpitBadge(opts: {
  count?: number; tone?: string;
} = {}) {
  const fail = (reason: string) =>
    ({ ok: false as const, reason, facade_ready: false as const,
       sellable: 0 as const, price: null });
  if (typeof opts !== "object" || opts === null || Array.isArray(opts)) {
    return fail("opts-not-object");
  }
  const snap = ownSnapshot(opts);
  if (snap.defects.length) return fail(snap.defects[0]);
  const o = Object.fromEntries(snap.fields) as typeof opts;
  const allowed = new Set(["count", "tone"]);
  for (const k of snap.fields.keys()) {
    // camelCase 合法键只比小写折叠形, 同形字/零宽/全角仍被挡
    if (k.toLowerCase() !== foldKey(k) || !allowed.has(k)) {
      return fail(`bad-key:${k}`);
    }
  }
  const claim: BadgeClaim = {
    ...currentBadgeClaim(),
    count: o.count ?? 0,
    tone: o.tone ?? "neutral",
  };
  const verdict = validateBadgeClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const,
    claim,
    text: badgeText(claim),
    visible: badgeVisible(claim),
    facade_ready: false as const,
    accepted: false as const,
    sellable: 0 as const,
    price: null,
    purchasable: false,
  };
}
