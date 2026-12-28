// Cockpit button-icon core — 按钮图标层 + 严格校验 (2026-12-24
// 最新界面: 按钮图标/分组/徽章, 手机按钮可全息点击). Pure logic,
// no bindings. Facade is NOT finished: facade_ready pinned strictly
// false, any claim otherwise rejected — 未完成不冒充.
// accepted=false, price=null until Commander acceptance / James
// pricing. Not deployed.
export const BUTTON_ICON_STYLES = [
  "line", "filled", "duotone", "glass",
] as const;
export type ButtonIconStyle = (typeof BUTTON_ICON_STYLES)[number];

export const BUTTON_ICON_GROUPS = [
  "browse", "favorites", "data-tools", "extension-shop",
  "team-account", "settings-display",
] as const;

export const BUTTON_ICON_LIMITS = {
  size_px_min: 12, size_px_max: 64,
  stroke_px_min: 0, stroke_px_max: 4,
  gap_px_min: 0, gap_px_max: 24,
  badge_count_min: 0, badge_count_max: 999,
  icon_count_min: 0, icon_count_max: 128,
} as const;

export interface ButtonIconClaim {
  enabled: boolean;
  show_labels: boolean;
  style: string;
  size_px: number;
  stroke_px: number;
  gap_px: number;
  badge_count: number;
  icon_count: number;
  groups: string[];
  facade_ready: boolean;
  accepted: boolean;
  price: number | null;
}

export interface ButtonIconVerdict {
  ok: boolean;
  facade_ready: false;
  sellable: 0;
  defects: string[];
}

// own-face 快照: 只认自有可枚举数据描述符, 单次读值. 继承字段读
// 缺席 (不能冒充声明), accessor 具名拒且零调用, hidden/symbol 键
// 整单拒. 校验/CSS/plan 共用同一快照, 不再回读原对象.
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
function snapshotClaim(claim: unknown): ButtonIconClaim {
  return Object.fromEntries(
    ownSnapshot(claim as object).fields) as unknown as ButtonIconClaim;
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
  "enabled", "show_labels", "style", "size_px", "stroke_px",
  "gap_px", "badge_count", "icon_count", "groups",
  "facade_ready", "accepted", "price",
]);

function isFiniteNumber(v: unknown): v is number {
  return typeof v === "number" && Number.isFinite(v);
}
function isIntIn(v: unknown, lo: number, hi: number): v is number {
  return typeof v === "number" && Number.isInteger(v) && v >= lo && v <= hi;
}

/** 严格校验一份按钮图标声明. 精确键集 (多余/缺失/同形字/零宽/全角
 *  伪装键一律拒, 折叠查重); enabled/show_labels 严格 boolean; style
 *  四值白名单大小写敏感; size_px 12..64 / stroke_px 0.5..4 /
 *  gap_px 0..24 有限数; badge_count 整数 0..999, icon_count 整数
 *  0..128 (示例数不冒充真数, 默认 0; 字符串数/NaN/Infinity/boolean/
 *  小数冒充数一律拒); groups 1..6 项六分类白名单无重复; line 风格
 *  stroke 恒 >0, filled 风格 stroke 恒 0 (实心冒充描边/描边冒充
 *  实心拒); 无图标时 badge 恒 0 (没按钮挂徽章冒充有内容拒);
 *  facade_ready/accepted 恒严格 false; price 恒 null. Fail-closed. */
export function validateButtonIconClaim(input: unknown): ButtonIconVerdict {
  const defects: string[] = [];
  const done = (): ButtonIconVerdict => ({
    ok: defects.length === 0,
    facade_ready: false,
    sellable: 0,
    defects,
  });
  if (typeof input !== "object" || input === null || Array.isArray(input)) {
    defects.push("not-plain-object");
    return done();
  }
  const snap = ownSnapshot(input);
  defects.push(...snap.defects);
  const rec = Object.fromEntries(snap.fields) as Record<string, unknown>;
  const seen = new Set<string>();
  for (const k of snap.fields.keys()) {
    const f = foldKey(k);
    if (seen.has(f)) defects.push(`duplicate-folded-key:${k}`);
    seen.add(f);
    if (!ALLOWED_KEYS.has(k) || f !== k) defects.push(`unknown-key:${k}`);
  }
  for (const k of ALLOWED_KEYS) {
    if (!snap.fields.has(k)) defects.push(`missing-key:${k}`);
  }
  if (typeof rec.enabled !== "boolean") defects.push("enabled-not-boolean");
  if (typeof rec.show_labels !== "boolean") {
    defects.push("show_labels-not-boolean");
  }
  if (
    typeof rec.style !== "string" ||
    !(BUTTON_ICON_STYLES as readonly string[]).includes(rec.style)
  ) {
    defects.push("style-not-whitelisted");
  }
  const L = BUTTON_ICON_LIMITS;
  if (!isFiniteNumber(rec.size_px) ||
      rec.size_px < L.size_px_min || rec.size_px > L.size_px_max) {
    defects.push("size_px-out-of-range");
  }
  if (!isFiniteNumber(rec.stroke_px) ||
      rec.stroke_px < L.stroke_px_min || rec.stroke_px > L.stroke_px_max) {
    defects.push("stroke_px-out-of-range");
  }
  if (!isFiniteNumber(rec.gap_px) ||
      rec.gap_px < L.gap_px_min || rec.gap_px > L.gap_px_max) {
    defects.push("gap_px-out-of-range");
  }
  if (!isIntIn(rec.badge_count, L.badge_count_min, L.badge_count_max)) {
    defects.push("badge_count-out-of-range");
  }
  if (!isIntIn(rec.icon_count, L.icon_count_min, L.icon_count_max)) {
    defects.push("icon_count-out-of-range");
  }
  if (rec.style === "filled" && rec.stroke_px !== 0) {
    defects.push("filled-must-have-zero-stroke");
  }
  if ((rec.style === "line" || rec.style === "duotone") &&
      isFiniteNumber(rec.stroke_px) && rec.stroke_px < 0.5) {
    defects.push("stroked-style-needs-stroke");
  }
  if (rec.icon_count === 0 && rec.badge_count !== 0) {
    defects.push("badge-without-icons");
  }
  // groups 元素同样只认自有数据描述符: accessor 零调用具名拒,
  // 数组多余自有键 (ghost) 整单拒, 不裸迭代原数组.
  let groups: unknown[] | null = null;
  if (Array.isArray(rec.groups)) {
    const lenD = Object.getOwnPropertyDescriptor(rec.groups, "length");
    const len = lenD && "value" in lenD ? lenD.value : -1;
    if (typeof len === "number" && len >= 1 && len <= 6) {
      groups = [];
      for (const k of Reflect.ownKeys(rec.groups)) {
        if (k === "length") continue;
        const idx = typeof k === "string" && /^(0|[1-9]\d*)$/.test(k)
          ? Number(k) : -1;
        const d = Object.getOwnPropertyDescriptor(rec.groups, k);
        if (!d) continue;
        if (idx < 0 || idx >= len || !d.enumerable) {
          defects.push(`hidden-key:groups.${String(k)}`);
          groups = null;
          break;
        }
        if (!("value" in d)) {
          defects.push(`accessor-key:groups.${String(k)}`);
          groups = null;
          break;
        }
        groups[idx] = d.value;
      }
      if (groups && groups.length !== len) groups = null;
    }
  }
  if (!groups) {
    if (!defects.some((d) => d.includes(":groups."))) {
      defects.push("groups-bad-shape");
    }
  } else {
    const gseen = new Set<string>();
    for (const g of groups) {
      if (typeof g !== "string" ||
          !(BUTTON_ICON_GROUPS as readonly string[]).includes(g)) {
        defects.push(`group-not-whitelisted:${String(g)}`);
      } else if (gseen.has(g)) {
        defects.push(`group-duplicate:${g}`);
      }
      gseen.add(String(g));
    }
  }
  if (rec.facade_ready !== false) defects.push("facade_ready-must-be-false");
  if (rec.accepted !== false) defects.push("accepted-must-be-false");
  if (rec.price !== null) defects.push("price-must-be-null");
  return done();
}

export function currentButtonIconClaim(): ButtonIconClaim {
  return {
    enabled: true,
    show_labels: true,
    style: "line",
    size_px: 24,
    stroke_px: 1.5,
    gap_px: 8,
    badge_count: 0,
    icon_count: 0,
    groups: [...BUTTON_ICON_GROUPS],
    facade_ready: false,
    accepted: false,
    price: null,
  };
}

/** 合法启用才出图标 CSS 串; 非法/disabled/无图标返空串不假装有图标. */
export function buttonIconCss(claim: unknown): string {
  const v = validateButtonIconClaim(claim);
  if (!v.ok) return "";
  const c = snapshotClaim(claim);
  if (!c.enabled || c.icon_count === 0) return "";
  return [
    `width:${c.size_px}px`,
    `height:${c.size_px}px`,
    `stroke-width:${c.stroke_px}px`,
    `gap:${c.gap_px}px`,
  ].join(";");
}

export interface ButtonIconPlan {
  ok: boolean;
  purchasable: false;
  sellable: 0;
  defects: string[];
  claim: ButtonIconClaim | null;
}

const PLAN_KEYS = new Set(["reducedMotion", "iconCount"]);

/** opts 精确键集严格校验 (camelCase 合法, 同形字键仍挡);
 *  reducedMotion 不改图标形状; iconCount 覆盖须整数 0..128. */
export function planCockpitButtonIcon(opts: unknown): ButtonIconPlan {
  const defects: string[] = [];
  const claim = currentButtonIconClaim();
  if (opts !== undefined) {
    if (typeof opts !== "object" || opts === null || Array.isArray(opts)) {
      defects.push("opts-not-plain-object");
    } else {
      const snap = ownSnapshot(opts);
      defects.push(...snap.defects);
      const rec = Object.fromEntries(snap.fields) as Record<string, unknown>;
      for (const k of snap.fields.keys()) {
        // camelCase 合法键只比小写折叠形, 同形字/零宽/全角仍被挡
        if (k.toLowerCase() !== foldKey(k) || !PLAN_KEYS.has(k)) {
          defects.push(`unknown-opt:${k}`);
        }
      }
      if (snap.fields.has("reducedMotion") &&
          typeof rec.reducedMotion !== "boolean") {
        defects.push("reducedMotion-not-boolean");
      }
      if (snap.fields.has("iconCount")) {
        if (!isIntIn(rec.iconCount, 0, BUTTON_ICON_LIMITS.icon_count_max)) {
          defects.push("iconCount-out-of-range");
        } else {
          claim.icon_count = rec.iconCount;
        }
      }
    }
  }
  const v = validateButtonIconClaim(claim);
  defects.push(...v.defects);
  return {
    ok: defects.length === 0,
    purchasable: false,
    sellable: 0,
    defects,
    claim: defects.length === 0 ? claim : null,
  };
}
