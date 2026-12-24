// Cockpit upgrade lock core — 会员升级锁定层 + 严格校验 (对齐
// 2026-12-24 最新界面: 六图 2 真实/4 锁定、矩阵 + 号灰锁, 锁定项
// 显示升级提示不冒充开放). Pure logic, no bindings: the upgrade-lock
// overlay claim the canvas/CSS client renders over locked features.
// Facade is NOT finished: facade_ready pinned strictly false,
// purchasable pinned strictly false — 未完成/未开卖不冒充.
// accepted=false, price=null until Commander acceptance / James pricing.
// Not deployed.
export const UPGRADE_LOCK_STYLES = ["grey-lock", "blur", "teaser"] as const;
export type UpgradeLockStyle = (typeof UPGRADE_LOCK_STYLES)[number];

// 有锁定项时所需档位不许 free (不冒充升级门); 四档口径见会员定版.
export const UPGRADE_LOCK_TIERS = ["entry", "mid", "high"] as const;
export type UpgradeLockTier = (typeof UPGRADE_LOCK_TIERS)[number];

export const UPGRADE_LOCK_LIMITS = {
  blur_px_min: 0, blur_px_max: 24,
  overlay_opacity_min: 0, overlay_opacity_max: 1,
  icon_size_px_min: 16, icon_size_px_max: 64,
  locked_count_min: 0, locked_count_max: 999,
} as const;

export interface UpgradeLockClaim {
  enabled: boolean;
  lock_style: string;
  tier_required: string;
  show_upgrade_hint: boolean;
  blur_px: number;
  overlay_opacity: number;
  icon_size_px: number;
  locked_count: number;
  purchasable: boolean;
  facade_ready: boolean;
  accepted: boolean;
  price: number | null;
}

export interface UpgradeLockVerdict {
  ok: boolean;
  facade_ready: false;
  defects: string[];
}

// 同形字折叠: 西里尔/希腊/全角/零宽伪装键名一律规范化后比对.
const FOLD: Record<string, string> = {
  "а": "a", "с": "c", "е": "e", "о": "o", "р": "p", "х": "x",
  "у": "y", "і": "i", "ј": "j", "ѕ": "s", "т": "t", "ԁ": "d",
  "α": "a", "ο": "o", "ρ": "p", "τ": "t",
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
  "enabled", "lock_style", "tier_required", "show_upgrade_hint",
  "blur_px", "overlay_opacity", "icon_size_px", "locked_count",
  "purchasable", "facade_ready", "accepted", "price",
]);

function isFiniteNumber(v: unknown): v is number {
  return typeof v === "number" && Number.isFinite(v);
}
function isIntIn(v: unknown, lo: number, hi: number): boolean {
  return isFiniteNumber(v) && Number.isInteger(v) && v >= lo && v <= hi;
}
function isNumIn(v: unknown, lo: number, hi: number): boolean {
  return isFiniteNumber(v) && v >= lo && v <= hi;
}

/** 严格校验一份升级锁定声明. 精确键集 (多余/缺失/同形字含西里尔
 *  т·ԁ/零宽/全角伪装键一律拒, 折叠后查重); enabled/
 *  show_upgrade_hint 严格 boolean; lock_style 白名单
 *  grey-lock/blur/teaser (open/unlocked 冒充开放拒); tier_required
 *  白名单 entry/mid/high (free 不冒充升级门); blur_px 有限数
 *  0..24 (blur 样式须 >0, grey-lock 恒 0 不冒充模糊);
 *  overlay_opacity 0..1; icon_size_px 16..64; locked_count 整数
 *  0..999 (示例数不冒充真数; 字符串数/NaN/Infinity/boolean/小数
 *  冒充一律拒); purchasable/facade_ready/accepted 恒严格 false;
 *  price 恒 null. Fail-closed, 不抛错. */
export function validateUpgradeLockClaim(
  input: unknown,
): UpgradeLockVerdict {
  const defects: string[] = [];
  const done = (): UpgradeLockVerdict => ({
    ok: defects.length === 0,
    facade_ready: false,
    defects,
  });
  if (typeof input !== "object" || input === null || Array.isArray(input)) {
    defects.push("not-object");
    return done();
  }
  const proto = Object.getPrototypeOf(input);
  if (proto !== Object.prototype && proto !== null) {
    defects.push("not-plain-object");
    return done();
  }
  const rec = input as Record<string, unknown>;
  const seen = new Set<string>();
  for (const k of Object.keys(rec)) {
    const folded = foldKey(k);
    if (k !== folded || !ALLOWED_KEYS.has(k)) {
      defects.push(`unknown-key:${k}`);
      continue;
    }
    if (seen.has(folded)) defects.push(`duplicate-key:${k}`);
    seen.add(folded);
  }
  for (const k of ALLOWED_KEYS) {
    if (!seen.has(k)) defects.push(`missing-key:${k}`);
  }
  if (defects.length > 0) return done();

  if (typeof rec.enabled !== "boolean") defects.push("bad-enabled");
  if (!(UPGRADE_LOCK_STYLES as readonly string[]).includes(
    rec.lock_style as string)) defects.push("bad-lock_style");
  if (!(UPGRADE_LOCK_TIERS as readonly string[]).includes(
    rec.tier_required as string)) defects.push("bad-tier_required");
  if (typeof rec.show_upgrade_hint !== "boolean") {
    defects.push("bad-show_upgrade_hint");
  }
  if (!isNumIn(rec.blur_px, UPGRADE_LOCK_LIMITS.blur_px_min,
    UPGRADE_LOCK_LIMITS.blur_px_max)) defects.push("bad-blur_px");
  if (!isNumIn(rec.overlay_opacity,
    UPGRADE_LOCK_LIMITS.overlay_opacity_min,
    UPGRADE_LOCK_LIMITS.overlay_opacity_max)) {
    defects.push("bad-overlay_opacity");
  }
  if (!isNumIn(rec.icon_size_px, UPGRADE_LOCK_LIMITS.icon_size_px_min,
    UPGRADE_LOCK_LIMITS.icon_size_px_max)) {
    defects.push("bad-icon_size_px");
  }
  if (!isIntIn(rec.locked_count, UPGRADE_LOCK_LIMITS.locked_count_min,
    UPGRADE_LOCK_LIMITS.locked_count_max)) {
    defects.push("bad-locked_count");
  }
  // 样式与模糊对版: blur 须真模糊, grey-lock 不冒充模糊层.
  if (rec.lock_style === "blur" && isFiniteNumber(rec.blur_px) &&
    rec.blur_px <= 0) defects.push("blur-style-needs-blur");
  if (rec.lock_style === "grey-lock" && isFiniteNumber(rec.blur_px) &&
    rec.blur_px !== 0) defects.push("grey-lock-blur-not-zero");
  if (rec.purchasable !== false) defects.push("purchasable-not-false");
  if (rec.facade_ready !== false) defects.push("facade_ready-not-false");
  if (rec.accepted !== false) defects.push("accepted-not-false");
  if (rec.price !== null) defects.push("price-not-null");
  return done();
}

export function currentUpgradeLockClaim(): UpgradeLockClaim {
  return {
    enabled: true,
    lock_style: "grey-lock",
    tier_required: "entry",
    show_upgrade_hint: true,
    blur_px: 0,
    overlay_opacity: 0.55,
    icon_size_px: 28,
    locked_count: 4,
    purchasable: false,
    facade_ready: false,
    accepted: false,
    price: null,
  };
}

/** 升级锁定遮罩 CSS: 灰锁灰阶/模糊层/预告半透, 恒不可点开锁定项.
 *  非法/禁用/无锁定项返回空串, 不假装有锁. */
export function upgradeLockCss(claim: unknown): string {
  if (!validateUpgradeLockClaim(claim).ok) return "";
  const c = claim as UpgradeLockClaim;
  if (!c.enabled || c.locked_count === 0) return "";
  const parts = [
    `opacity:${c.overlay_opacity}`,
    `font-size:${Math.round(c.icon_size_px)}px`,
    "cursor:not-allowed",
  ];
  if (c.lock_style === "grey-lock") parts.push("filter:grayscale(1)");
  if (c.lock_style === "blur") {
    parts.push(`backdrop-filter:blur(${c.blur_px}px)`);
  }
  if (c.lock_style === "teaser") parts.push("filter:saturate(0.4)");
  return parts.join(";");
}

export interface UpgradeLockPlan {
  ok: boolean;
  facade_ready: false;
  purchasable: false;
  css: string;
  defects: string[];
}

/** 规划一次升级锁定层: opts 精确键集 {reducedMotion};
 *  reducedMotion 只去滤镜/模糊不解锁; 非法返回 ok=false+defects. */
export function planCockpitUpgradeLock(
  claim: unknown,
  opts: unknown,
): UpgradeLockPlan {
  const defects: string[] = [];
  const done = (css: string): UpgradeLockPlan => ({
    ok: defects.length === 0,
    facade_ready: false,
    purchasable: false,
    css: defects.length === 0 ? css : "",
    defects,
  });
  if (typeof opts !== "object" || opts === null || Array.isArray(opts)) {
    defects.push("opts-not-object");
    return done("");
  }
  const o = opts as Record<string, unknown>;
  for (const k of Object.keys(o)) {
    if (k !== "reducedMotion") defects.push(`unknown-opt:${k}`);
  }
  if ("reducedMotion" in o && typeof o.reducedMotion !== "boolean") {
    defects.push("bad-reducedMotion");
  }
  const verdict = validateUpgradeLockClaim(claim);
  defects.push(...verdict.defects);
  if (defects.length > 0) return done("");
  let css = upgradeLockCss(claim);
  if (o.reducedMotion === true && css !== "") {
    css = css
      .replace(/filter:[^;]+/, "filter:none")
      .replace(/backdrop-filter:[^;]+/, "backdrop-filter:none");
  }
  return done(css);
}
