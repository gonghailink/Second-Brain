// Cockpit center panel core — 中间主区面板 + 严格校验 (James
// 2026-12-24 最新桌面界面: 中栏设置显示/六格自设/图表数据类型,
// 发光大脑在中栏后透光, 不许被面板完全遮住). Pure logic.
// facade_ready pinned strictly false — 未完成不冒充.
// accepted=false, price=null. Not deployed.
export const CENTER_PANEL_MODES = [
  "settings-display", "browse", "chat",
] as const;

export const CENTER_PANEL_LIMITS = {
  min_width_px_min: 480, min_width_px_max: 1200,
  padding_px_min: 8, padding_px_max: 48,
  section_count_min: 1, section_count_max: 24,
  glass_opacity_min: 0, glass_opacity_max: 0.92,
  blur_px_min: 0, blur_px_max: 48,
} as const;

export interface CenterPanelClaim {
  enabled: boolean;
  panel_mode: string;
  min_width_px: number;
  padding_px: number;
  section_count: number;
  scrollable: boolean;
  brain_visible: boolean;
  glass_opacity: number;
  blur_px: number;
  facade_ready: boolean;
  accepted: boolean;
  price: number | null;
}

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
  "enabled", "panel_mode", "min_width_px", "padding_px",
  "section_count", "scrollable", "brain_visible", "glass_opacity",
  "blur_px", "facade_ready", "accepted", "price",
]);

function isFiniteNumber(v: unknown): v is number {
  return typeof v === "number" && Number.isFinite(v);
}

/** 严格校验中间主区声明. 精确键集 (多余/缺失/同形字含西里尔
 *  т·ԁ/零宽/全角伪装键拒, 折叠查重); enabled/scrollable/
 *  brain_visible 严格 boolean; panel_mode 三值白名单;
 *  min_width 480..1200 / padding 8..48 / sections 1..24 整数;
 *  glass_opacity 0..0.92 (上限钉死: 面板不许全不透明遮住发光
 *  大脑, 2026-12-24 缺口), blur 0..48; brain_visible 恒 true
 *  (大脑必须露出来, 声称遮住拒); 字符串数/NaN/Infinity/boolean
 *  冒充数拒; facade_ready/accepted 恒严格 false; price 恒 null.
 *  Fail-closed, 不抛错. */
export function validateCenterPanelClaim(input: unknown) {
  const defects: string[] = [];
  const done = () => ({
    ok: defects.length === 0, facade_ready: false as const, defects,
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
  for (const k of ["enabled", "scrollable", "brain_visible"]) {
    if (k in rec && typeof rec[k] !== "boolean") {
      defects.push(`${k}-not-boolean`);
    }
  }
  if (rec.brain_visible === false) defects.push("brain-hidden");
  if ("panel_mode" in rec &&
      !(CENTER_PANEL_MODES as readonly string[]).includes(
        rec.panel_mode as string)) {
    defects.push("panel-mode-not-allowed");
  }
  const L = CENTER_PANEL_LIMITS;
  const intRange = (key: string, min: number, max: number) => {
    if (!(key in rec)) return;
    const v = rec[key];
    if (!isFiniteNumber(v) || !Number.isInteger(v) || v < min || v > max) {
      defects.push(`${key}-out-of-range`);
    }
  };
  const numRange = (key: string, min: number, max: number) => {
    if (!(key in rec)) return;
    const v = rec[key];
    if (!isFiniteNumber(v) || v < min || v > max) {
      defects.push(`${key}-out-of-range`);
    }
  };
  intRange("min_width_px", L.min_width_px_min, L.min_width_px_max);
  intRange("padding_px", L.padding_px_min, L.padding_px_max);
  intRange("section_count", L.section_count_min, L.section_count_max);
  numRange("glass_opacity", L.glass_opacity_min, L.glass_opacity_max);
  numRange("blur_px", L.blur_px_min, L.blur_px_max);
  if ("facade_ready" in rec && rec.facade_ready !== false) {
    defects.push("facade-claimed-ready");
  }
  if ("accepted" in rec && rec.accepted !== false) {
    defects.push("accepted-claimed");
  }
  if ("price" in rec && rec.price !== null) defects.push("price-claimed");
  return done();
}

/** 当前默认声明: 设置显示模式, 中宽≥640, 内边距20, 6节,
 *  可滚动, 大脑可见, 玻璃不透明0.72透光, 模糊18. */
export function currentCenterPanelClaim(): CenterPanelClaim {
  return {
    enabled: true,
    panel_mode: "settings-display",
    min_width_px: 640,
    padding_px: 20,
    section_count: 6,
    scrollable: true,
    brain_visible: true,
    glass_opacity: 0.72,
    blur_px: 18,
    facade_ready: false,
    accepted: false,
    price: null,
  };
}

/** 中栏 CSS: 合法且 enabled 出玻璃面板串; 否则空串 fail-closed. */
export function centerPanelCss(claim: unknown): string {
  if (!validateCenterPanelClaim(claim).ok) return "";
  const c = claim as CenterPanelClaim;
  if (!c.enabled) return "";
  return `min-width:${c.min_width_px}px;padding:${c.padding_px}px;` +
    `background:rgba(10,18,48,${c.glass_opacity});` +
    `backdrop-filter:blur(${c.blur_px}px);` +
    `overflow-y:${c.scrollable ? "auto" : "hidden"}`;
}

/** 规划中栏: opts 精确键集严格校验, 非法 ok=false+reason. */
export function planCockpitCenterPanel(opts: {
  panelMode?: string; minWidthPx?: number; paddingPx?: number;
  sectionCount?: number; glassOpacity?: number; blurPx?: number;
  reducedMotion?: boolean;
} = {}) {
  const fail = (reason: string) =>
    ({ ok: false as const, reason, facade_ready: false as const, price: null });
  if (typeof opts !== "object" || opts === null || Array.isArray(opts)) {
    return fail("opts-not-object");
  }
  const allowed = new Set(["panelMode", "minWidthPx", "paddingPx",
    "sectionCount", "glassOpacity", "blurPx", "reducedMotion"]);
  for (const k of Object.keys(opts)) {
    if (k.toLowerCase() !== foldKey(k) || !allowed.has(k)) {
      return fail(`bad-key:${k}`);
    }
  }
  if (opts.reducedMotion !== undefined &&
      typeof opts.reducedMotion !== "boolean") {
    return fail("reducedMotion-not-boolean");
  }
  const claim: CenterPanelClaim = {
    ...currentCenterPanelClaim(),
    ...(opts.panelMode !== undefined ? { panel_mode: opts.panelMode } : {}),
    ...(opts.minWidthPx !== undefined
      ? { min_width_px: opts.minWidthPx } : {}),
    ...(opts.paddingPx !== undefined ? { padding_px: opts.paddingPx } : {}),
    ...(opts.sectionCount !== undefined
      ? { section_count: opts.sectionCount } : {}),
    ...(opts.glassOpacity !== undefined
      ? { glass_opacity: opts.glassOpacity } : {}),
    ...(opts.blurPx !== undefined ? { blur_px: opts.blurPx } : {}),
    ...(opts.reducedMotion ? { blur_px: 0 } : {}),
  };
  const verdict = validateCenterPanelClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const,
    claim,
    css: centerPanelCss(claim),
    facade_ready: false as const,
    accepted: false as const,
    price: null,
    purchasable: false,
    summary_zh: `中栏 · ${claim.panel_mode} · ≥${claim.min_width_px}px` +
      ` · ${claim.section_count}节 · 大脑可见`,
  };
}
