// Cockpit left nav core — 左栏导航轨 + 严格校验 (James 2026-12-23
// 奢侈又强大; 2026-12-24 最新桌面界面: 左栏六分类导航, 桌面三栏
// 左分类/中主区/右图表). Pure logic, no bindings. Facade is NOT
// finished: facade_ready pinned strictly false, any claim otherwise
// rejected — 未完成不冒充. accepted=false, price=null until
// Commander acceptance / James pricing. Not deployed.
export const LEFT_NAV_ITEM_IDS = [
  "browse", "favorites-memory", "data-tools",
  "extension-shop", "team-account", "settings-display",
] as const;
export type LeftNavItemId = (typeof LEFT_NAV_ITEM_IDS)[number];

export const LEFT_NAV_LIMITS = {
  width_px_min: 200, width_px_max: 360,
  collapsed_width_px_min: 56, collapsed_width_px_max: 96,
  item_height_px_min: 36, item_height_px_max: 64,
  gap_px_min: 0, gap_px_max: 16,
  badge_total_min: 0, badge_total_max: 999,
} as const;

export interface LeftNavClaim {
  enabled: boolean;
  position: string;
  width_px: number;
  collapsed: boolean;
  collapsed_width_px: number;
  show_labels: boolean;
  item_height_px: number;
  gap_px: number;
  active_item: string;
  badge_total: number;
  facade_ready: boolean;
  accepted: boolean;
  price: number | null;
}

export interface LeftNavVerdict {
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
  "enabled", "position", "width_px", "collapsed", "collapsed_width_px",
  "show_labels", "item_height_px", "gap_px", "active_item",
  "badge_total", "facade_ready", "accepted", "price",
]);

function isFiniteNumber(v: unknown): v is number {
  return typeof v === "number" && Number.isFinite(v);
}

function checkInt(
  rec: Record<string, unknown>, key: string,
  min: number, max: number, defects: string[],
): void {
  if (!(key in rec)) return;
  const v = rec[key];
  if (!isFiniteNumber(v) || !Number.isInteger(v) || v < min || v > max) {
    defects.push(`${key}-out-of-range`);
  }
}

/** 严格校验一份左栏导航声明. 精确键集 (多余/缺失/同形字含西里尔
 *  т·ԁ/零宽/全角伪装键一律拒, 折叠查重); enabled/collapsed/
 *  show_labels 严格 boolean; position 恒 "left" (右/上/下冒充拒);
 *  width_px 整数 200..360, collapsed_width_px 整数 56..96 且恒
 *  小于 width_px, item_height_px 整数 36..64, gap_px 有限数
 *  0..16, badge_total 整数 0..999; active_item 六分类白名单
 *  (大小写敏感); collapsed 时 show_labels 恒 false (折叠还显
 *  标签冒充拒); 字符串数/NaN/Infinity/boolean/小数冒充数拒;
 *  facade_ready/accepted 恒严格 false; price 恒 null.
 *  Fail-closed, 不抛错. */
export function validateLeftNavClaim(input: unknown): LeftNavVerdict {
  const defects: string[] = [];
  const done = (): LeftNavVerdict => ({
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
  for (const k of ["enabled", "collapsed", "show_labels"]) {
    if (k in rec && typeof rec[k] !== "boolean") {
      defects.push(`${k}-not-boolean`);
    }
  }
  if ("position" in rec && rec.position !== "left") {
    defects.push("position-not-left");
  }
  checkInt(rec, "width_px",
    LEFT_NAV_LIMITS.width_px_min, LEFT_NAV_LIMITS.width_px_max, defects);
  checkInt(rec, "collapsed_width_px",
    LEFT_NAV_LIMITS.collapsed_width_px_min,
    LEFT_NAV_LIMITS.collapsed_width_px_max, defects);
  checkInt(rec, "item_height_px",
    LEFT_NAV_LIMITS.item_height_px_min,
    LEFT_NAV_LIMITS.item_height_px_max, defects);
  checkInt(rec, "badge_total",
    LEFT_NAV_LIMITS.badge_total_min,
    LEFT_NAV_LIMITS.badge_total_max, defects);
  if ("gap_px" in rec) {
    const v = rec.gap_px;
    if (!isFiniteNumber(v) || v < LEFT_NAV_LIMITS.gap_px_min ||
        v > LEFT_NAV_LIMITS.gap_px_max) {
      defects.push("gap_px-out-of-range");
    }
  }
  if (isFiniteNumber(rec.width_px) &&
      isFiniteNumber(rec.collapsed_width_px) &&
      rec.collapsed_width_px >= rec.width_px) {
    defects.push("collapsed-width-not-narrower");
  }
  if ("active_item" in rec &&
      !(LEFT_NAV_ITEM_IDS as readonly string[]).includes(
        rec.active_item as string)) {
    defects.push("active-item-not-allowed");
  }
  if (rec.collapsed === true && rec.show_labels === true) {
    defects.push("collapsed-with-labels");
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

/** 当前默认声明: 左栏展开 260px、折叠 72px、显标签、当前浏览、
 *  无徽章 (示例数字不冒充真数, badge_total 恒 0 起). */
export function currentLeftNavClaim(): LeftNavClaim {
  return {
    enabled: true,
    position: "left",
    width_px: 260,
    collapsed: false,
    collapsed_width_px: 72,
    show_labels: true,
    item_height_px: 48,
    gap_px: 4,
    active_item: "browse",
    badge_total: 0,
    facade_ready: false,
    accepted: false,
    price: null,
  };
}

/** 有效宽度: 合法且 enabled 时折叠取 collapsed_width_px 否则
 *  width_px; 不合法或 disabled 返回 0 fail-closed. */
export function leftNavEffectiveWidth(claim: unknown): number {
  if (!validateLeftNavClaim(claim).ok) return 0;
  const c = claim as LeftNavClaim;
  if (!c.enabled) return 0;
  return c.collapsed ? c.collapsed_width_px : c.width_px;
}

/** 左栏 CSS: 合法且 enabled 出宽度/行高/间隙串, 否则空串. */
export function leftNavCss(claim: unknown): string {
  const w = leftNavEffectiveWidth(claim);
  if (w === 0) return "";
  const c = claim as LeftNavClaim;
  return `width:${w}px;--nav-item-height:${c.item_height_px}px;` +
    `--nav-gap:${c.gap_px}px`;
}

/** 规划左栏导航: opts 精确键集严格校验, reducedMotion 关导航轨.
 *  非法输入返回 ok=false + reason, 不抛错, price 恒 null. */
export function planCockpitLeftNav(opts: {
  collapsed?: boolean; activeItem?: string; widthPx?: number;
  reducedMotion?: boolean;
} = {}) {
  const fail = (reason: string) =>
    ({ ok: false as const, reason, facade_ready: false as const, price: null });
  if (typeof opts !== "object" || opts === null || Array.isArray(opts)) {
    return fail("opts-not-object");
  }
  const allowed = new Set(
    ["collapsed", "activeItem", "widthPx", "reducedMotion"]);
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
  if (opts.collapsed !== undefined && typeof opts.collapsed !== "boolean") {
    return fail("collapsed-must-be-boolean");
  }
  const collapsed = opts.collapsed ?? false;
  const claim: LeftNavClaim = {
    ...currentLeftNavClaim(),
    enabled: !(opts.reducedMotion ?? false),
    collapsed,
    show_labels: !collapsed,
    ...(opts.activeItem !== undefined
      ? { active_item: opts.activeItem } : {}),
    ...(opts.widthPx !== undefined ? { width_px: opts.widthPx } : {}),
  };
  const verdict = validateLeftNavClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const,
    claim,
    css: leftNavCss(claim),
    effective_width_px: leftNavEffectiveWidth(claim),
    facade_ready: false as const,
    accepted: false as const,
    price: null,
    purchasable: false,
    summary_zh: claim.enabled
      ? `左栏导航${claim.collapsed ? "折叠" : "展开"} · ${leftNavEffectiveWidth(claim)}px`
      : "左栏导航静止（减少动态）",
  };
}
