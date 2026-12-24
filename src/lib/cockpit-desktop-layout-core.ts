// Cockpit desktop layout core — 桌面三栏布局 + 严格校验 (James
// 2026-12-23 奢侈又强大; 2026-12-24 最新桌面界面: 左分类/中设置显示/
// 右 CHARTS 三栏, 矩阵 + 号在输入框左侧灰锁). Pure logic, no bindings.
// Facade is NOT finished: facade_ready pinned strictly false, any claim
// otherwise rejected — 未完成不冒充. accepted=false, price=null until
// Commander acceptance / James pricing. Not deployed.
export const DESKTOP_LAYOUT_MODES = ["three-column"] as const;
export type DesktopLayoutMode = (typeof DESKTOP_LAYOUT_MODES)[number];

export const DESKTOP_LAYOUT_LIMITS = {
  left_width_px_min: 200, left_width_px_max: 360,
  center_min_width_px_min: 480, center_min_width_px_max: 1200,
  right_width_px_min: 280, right_width_px_max: 520,
  gap_px_min: 0, gap_px_max: 32,
  breakpoint_px_min: 1024, breakpoint_px_max: 2560,
} as const;

export interface DesktopLayoutClaim {
  enabled: boolean;
  layout_mode: string;
  left_width_px: number;
  center_min_width_px: number;
  right_width_px: number;
  gap_px: number;
  breakpoint_px: number;
  matrix_plus_position: string;
  facade_ready: boolean;
  accepted: boolean;
  price: number | null;
}

export interface DesktopLayoutVerdict {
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
  "enabled", "layout_mode", "left_width_px", "center_min_width_px",
  "right_width_px", "gap_px", "breakpoint_px", "matrix_plus_position",
  "facade_ready", "accepted", "price",
]);

function isFiniteNumber(v: unknown): v is number {
  return typeof v === "number" && Number.isFinite(v);
}

function checkIntRange(
  rec: Record<string, unknown>, key: string,
  min: number, max: number, defects: string[],
): void {
  if (!(key in rec)) return;
  const v = rec[key];
  if (!isFiniteNumber(v) || !Number.isInteger(v) || v < min || v > max) {
    defects.push(`${key}-out-of-range`);
  }
}

/** 严格校验一份桌面布局声明. 精确键集 (多余/缺失/同形字含西里尔
 *  т·ԁ/零宽/全角伪装键一律拒, 折叠查重); enabled 严格 boolean;
 *  layout_mode 白名单 three-column (左分类/中主区/右图表钉死);
 *  left 200..360 / center-min 480..1200 / right 280..520 / gap 0..32 /
 *  breakpoint 1024..2560 整数, 且三栏+两间隙总宽不得超过断点
 *  (断点以上不溢出); matrix_plus_position 恒 left-of-input
 *  (James 2026-12-24: 矩阵藏 + 号在输入框左侧, 主界面不平铺);
 *  字符串数/NaN/Infinity/boolean 冒充数一律拒; facade_ready/accepted
 *  恒严格 false; price 恒 null. Fail-closed, 不抛错. */
export function validateDesktopLayoutClaim(
  input: unknown,
): DesktopLayoutVerdict {
  const defects: string[] = [];
  const done = (): DesktopLayoutVerdict => ({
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
  if ("layout_mode" in rec &&
      !(DESKTOP_LAYOUT_MODES as readonly string[]).includes(
        rec.layout_mode as string)) {
    defects.push("layout-mode-not-allowed");
  }
  const L = DESKTOP_LAYOUT_LIMITS;
  checkIntRange(rec, "left_width_px",
    L.left_width_px_min, L.left_width_px_max, defects);
  checkIntRange(rec, "center_min_width_px",
    L.center_min_width_px_min, L.center_min_width_px_max, defects);
  checkIntRange(rec, "right_width_px",
    L.right_width_px_min, L.right_width_px_max, defects);
  checkIntRange(rec, "gap_px", L.gap_px_min, L.gap_px_max, defects);
  checkIntRange(rec, "breakpoint_px",
    L.breakpoint_px_min, L.breakpoint_px_max, defects);
  const widths = ["left_width_px", "center_min_width_px",
    "right_width_px", "gap_px", "breakpoint_px"]
    .map((k) => rec[k]);
  if (widths.every(isFiniteNumber)) {
    const [left, center, right, gap, breakpoint] = widths as number[];
    if (left + center + right + 2 * gap > breakpoint) {
      defects.push("total-width-exceeds-breakpoint");
    }
  }
  if ("matrix_plus_position" in rec &&
      rec.matrix_plus_position !== "left-of-input") {
    defects.push("matrix-plus-position-not-left-of-input");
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

/** 当前实盘默认声明: 左 260 / 中最小 640 / 右 360 / 间隙 16 /
 *  断点 1440 (总宽 1292 ≤ 断点), 矩阵 + 号输入框左侧. */
export function currentDesktopLayoutClaim(): DesktopLayoutClaim {
  return {
    enabled: true,
    layout_mode: "three-column",
    left_width_px: 260,
    center_min_width_px: 640,
    right_width_px: 360,
    gap_px: 16,
    breakpoint_px: 1440,
    matrix_plus_position: "left-of-input",
    facade_ready: false,
    accepted: false,
    price: null,
  };
}

/** 桌面三栏 CSS: 合法且 enabled 时返回 grid 列定义串; 不合法或
 *  disabled 返回空串 fail-closed, 不假装排版. */
export function desktopLayoutCss(claim: unknown): string {
  if (!validateDesktopLayoutClaim(claim).ok) return "";
  const c = claim as DesktopLayoutClaim;
  if (!c.enabled) return "";
  return `grid-template-columns:${c.left_width_px}px ` +
    `minmax(${c.center_min_width_px}px,1fr) ${c.right_width_px}px;` +
    `gap:${c.gap_px}px`;
}

/** 规划桌面布局: opts 精确键集严格校验 (camelCase 合法, 同形字键
 *  仍挡). 非法输入返回 ok=false + reason, 不抛错, price 恒 null. */
export function planCockpitDesktopLayout(opts: {
  leftWidthPx?: number; centerMinWidthPx?: number;
  rightWidthPx?: number; gapPx?: number; breakpointPx?: number;
} = {}) {
  const fail = (reason: string) =>
    ({ ok: false as const, reason, facade_ready: false as const, price: null });
  if (typeof opts !== "object" || opts === null || Array.isArray(opts)) {
    return fail("opts-not-object");
  }
  const allowed = new Set(["leftWidthPx", "centerMinWidthPx",
    "rightWidthPx", "gapPx", "breakpointPx"]);
  for (const k of Object.keys(opts)) {
    if (k.toLowerCase() !== foldKey(k) || !allowed.has(k)) {
      return fail(`bad-key:${k}`);
    }
  }
  const claim: DesktopLayoutClaim = {
    ...currentDesktopLayoutClaim(),
    ...(opts.leftWidthPx !== undefined
      ? { left_width_px: opts.leftWidthPx } : {}),
    ...(opts.centerMinWidthPx !== undefined
      ? { center_min_width_px: opts.centerMinWidthPx } : {}),
    ...(opts.rightWidthPx !== undefined
      ? { right_width_px: opts.rightWidthPx } : {}),
    ...(opts.gapPx !== undefined ? { gap_px: opts.gapPx } : {}),
    ...(opts.breakpointPx !== undefined
      ? { breakpoint_px: opts.breakpointPx } : {}),
  };
  const verdict = validateDesktopLayoutClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const,
    claim,
    css: desktopLayoutCss(claim),
    facade_ready: false as const,
    accepted: false as const,
    price: null,
    purchasable: false,
    summary_zh: `桌面三栏 · 左${claim.left_width_px}/中≥${claim.center_min_width_px}` +
      `/右${claim.right_width_px} · 断点${claim.breakpoint_px}px`,
  };
}
