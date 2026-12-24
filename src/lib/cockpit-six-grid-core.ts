// Cockpit six-grid core — 六格自设置严格校验 (James 2026-12-24
// 最新界面: 中栏设置显示/六格自设置, 用户自选每格内容; 会员锁定格灰锁).
// Pure logic, no bindings: validates a six-grid self-setting claim the
// cockpit renders. Facade is NOT finished: facade_ready pinned strictly
// false, any claim otherwise rejected — 未完成不冒充.
// accepted=false, price=null until Commander acceptance / James pricing.
// Not deployed.
export const SIX_GRID_LAYOUTS = ["2x3", "3x2", "1x6", "6x1"] as const;
export type SixGridLayout = (typeof SIX_GRID_LAYOUTS)[number];

export const SIX_GRID_CONTENT_TYPES = [
  "chart", "knowledge", "memory", "tool", "extension", "team",
] as const;
export type SixGridContentType = (typeof SIX_GRID_CONTENT_TYPES)[number];

export const SIX_GRID_LIMITS = {
  cells_exact: 6,
  slot_min: 1, slot_max: 6,
  gap_px_min: 0, gap_px_max: 32,
  cell_min_px_min: 80, cell_min_px_max: 480,
} as const;

export interface SixGridCell {
  slot: number;
  content_type: SixGridContentType;
  locked: boolean;
  visible: boolean;
}

export interface SixGridClaim {
  enabled: boolean;
  layout: SixGridLayout;
  self_settable: boolean;
  gap_px: number;
  cell_min_px: number;
  cells: SixGridCell[];
  facade_ready: boolean;
  accepted: boolean;
  price: number | null;
}

export interface SixGridVerdict {
  ok: boolean;
  facade_ready: false;
  defects: string[];
}

// 同形字折叠: 西里尔/全角/零宽伪装键名一律规范化后比对.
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
  "enabled", "layout", "self_settable", "gap_px", "cell_min_px",
  "cells", "facade_ready", "accepted", "price",
]);
const CELL_KEYS = new Set(["slot", "content_type", "locked", "visible"]);

function isFiniteNumber(v: unknown): v is number {
  return typeof v === "number" && Number.isFinite(v);
}
function isIntIn(v: unknown, lo: number, hi: number): boolean {
  return typeof v === "number" && Number.isInteger(v) && v >= lo && v <= hi;
}

function checkKeys(
  rec: Record<string, unknown>,
  allowed: Set<string>,
  prefix: string,
  defects: string[],
): void {
  const seen = new Set<string>();
  for (const k of Object.keys(rec)) {
    const folded = foldKey(k);
    if (k !== folded || !allowed.has(k)) defects.push(`${prefix}bad-key:${k}`);
    if (seen.has(folded)) defects.push(`${prefix}dup-key:${folded}`);
    seen.add(folded);
  }
  for (const k of allowed) {
    if (!Object.prototype.hasOwnProperty.call(rec, k)) {
      defects.push(`${prefix}missing-key:${k}`);
    }
  }
}

/** 严格校验一份六格自设置声明. 精确键集 (多余/缺失/同形字含西里尔
 *  т·ԁ/零宽/全角伪装键一律拒, 折叠查重, 格级同严);
 *  enabled/self_settable 严格 boolean; layout 四布局白名单;
 *  gap_px 有限数 0..32; cell_min_px 整数 80..480;
 *  cells 恰 6 格, 每格精确键集 {slot,content_type,locked,visible},
 *  slot 整数 1..6 且恰覆盖不重复, content_type 六类白名单,
 *  locked/visible 严格 boolean, 至少一格 visible (全藏冒充已显示拒),
 *  锁定格不许冒充已自设内容: locked 时 visible 恒 true 灰锁可见
 *  (藏锁定格冒充全开放拒); 字符串数/NaN/Infinity/boolean 冒充数
 *  一律拒; facade_ready/accepted 恒严格 false; price 恒 null.
 *  Fail-closed, 不抛错. */
export function validateSixGridClaim(input: unknown): SixGridVerdict {
  const defects: string[] = [];
  const done = (): SixGridVerdict => ({
    ok: defects.length === 0,
    facade_ready: false,
    defects,
  });
  if (typeof input !== "object" || input === null || Array.isArray(input)) {
    defects.push("not-object");
    return done();
  }
  const rec = input as Record<string, unknown>;
  checkKeys(rec, ALLOWED_KEYS, "", defects);
  if (typeof rec.enabled !== "boolean") defects.push("enabled-not-boolean");
  if (typeof rec.self_settable !== "boolean") {
    defects.push("self-settable-not-boolean");
  }
  if (!(SIX_GRID_LAYOUTS as readonly unknown[]).includes(rec.layout)) {
    defects.push("layout-not-allowed");
  }
  if (!isFiniteNumber(rec.gap_px) ||
      rec.gap_px < SIX_GRID_LIMITS.gap_px_min ||
      rec.gap_px > SIX_GRID_LIMITS.gap_px_max) {
    defects.push("gap-px-out-of-range");
  }
  if (!isIntIn(rec.cell_min_px,
      SIX_GRID_LIMITS.cell_min_px_min, SIX_GRID_LIMITS.cell_min_px_max)) {
    defects.push("cell-min-px-out-of-range");
  }
  if (!Array.isArray(rec.cells)) {
    defects.push("cells-not-array");
  } else {
    if (rec.cells.length !== SIX_GRID_LIMITS.cells_exact) {
      defects.push("cells-not-exactly-six");
    }
    const slots = new Set<number>();
    let visibleCount = 0;
    rec.cells.forEach((cell, i) => {
      const p = `cell${i}:`;
      if (typeof cell !== "object" || cell === null || Array.isArray(cell)) {
        defects.push(`${p}not-object`);
        return;
      }
      const c = cell as Record<string, unknown>;
      checkKeys(c, CELL_KEYS, p, defects);
      if (!isIntIn(c.slot,
          SIX_GRID_LIMITS.slot_min, SIX_GRID_LIMITS.slot_max)) {
        defects.push(`${p}slot-out-of-range`);
      } else if (slots.has(c.slot as number)) {
        defects.push(`${p}slot-duplicate`);
      } else {
        slots.add(c.slot as number);
      }
      if (!(SIX_GRID_CONTENT_TYPES as readonly unknown[])
          .includes(c.content_type)) {
        defects.push(`${p}content-type-not-allowed`);
      }
      if (typeof c.locked !== "boolean") {
        defects.push(`${p}locked-not-boolean`);
      }
      if (typeof c.visible !== "boolean") {
        defects.push(`${p}visible-not-boolean`);
      } else if (c.visible) {
        visibleCount += 1;
      }
      if (c.locked === true && c.visible === false) {
        defects.push(`${p}locked-cell-hidden`);
      }
    });
    if (rec.cells.length === SIX_GRID_LIMITS.cells_exact &&
        slots.size !== SIX_GRID_LIMITS.cells_exact) {
      defects.push("slots-not-covering-six");
    }
    if (visibleCount === 0) defects.push("no-visible-cell");
  }
  if (rec.facade_ready !== false) defects.push("facade-ready-not-false");
  if (rec.accepted !== false) defects.push("accepted-not-false");
  if (rec.price !== null) defects.push("price-not-null");
  return done();
}

/** 当前六格自设置声明: 2x3 布局, 六类内容各一格, 前四格开放、
 *  后两格会员灰锁可见, 门面未完成不冒充. */
export function currentSixGridClaim(): SixGridClaim {
  return {
    enabled: true,
    layout: "2x3",
    self_settable: true,
    gap_px: 12,
    cell_min_px: 160,
    cells: SIX_GRID_CONTENT_TYPES.map((content_type, i) => ({
      slot: i + 1,
      content_type,
      locked: i >= 4,
      visible: true,
    })),
    facade_ready: false,
    accepted: false,
    price: null,
  };
}

/** 六格排布: 合法且 enabled 才按 slot 顺序出格, 非法/disabled 返空
 *  数组不假装有格. */
export function sixGridCells(input: unknown): SixGridCell[] {
  if (!validateSixGridClaim(input).ok) return [];
  const claim = input as SixGridClaim;
  if (!claim.enabled) return [];
  return [...claim.cells].sort((a, b) => a.slot - b.slot);
}

export interface SixGridPlan {
  ok: boolean;
  facade_ready: false;
  purchasable: false;
  reason: string;
  claim: SixGridClaim | null;
}

const PLAN_KEYS = new Set(["layout", "selfSettable", "reducedMotion"]);

/** 规划六格自设置: opts 精确键集严格校验 (camelCase 合法、同形字键
 *  仍挡), reducedMotion 不改格内容只关动效语义, purchasable 恒
 *  false, 非法返 ok=false+reason. 只规划不施工. */
export function planCockpitSixGrid(opts: unknown): SixGridPlan {
  const fail = (reason: string): SixGridPlan => ({
    ok: false, facade_ready: false, purchasable: false,
    reason, claim: null,
  });
  if (opts === undefined) opts = {};
  if (typeof opts !== "object" || opts === null || Array.isArray(opts)) {
    return fail("opts-not-object");
  }
  const rec = opts as Record<string, unknown>;
  const defects: string[] = [];
  const seen = new Set<string>();
  for (const k of Object.keys(rec)) {
    const folded = foldKey(k);
    if (!PLAN_KEYS.has(k) || folded !== k.toLowerCase()) {
      defects.push(`bad-key:${k}`);
    }
    if (seen.has(folded)) defects.push(`dup-key:${folded}`);
    seen.add(folded);
  }
  if (defects.length > 0) return fail(defects.join(","));
  const claim = currentSixGridClaim();
  if (rec.layout !== undefined) {
    if (!(SIX_GRID_LAYOUTS as readonly unknown[]).includes(rec.layout)) {
      return fail("layout-not-allowed");
    }
    claim.layout = rec.layout as SixGridLayout;
  }
  if (rec.selfSettable !== undefined) {
    if (typeof rec.selfSettable !== "boolean") {
      return fail("self-settable-not-boolean");
    }
    claim.self_settable = rec.selfSettable;
  }
  if (rec.reducedMotion !== undefined &&
      typeof rec.reducedMotion !== "boolean") {
    return fail("reduced-motion-not-boolean");
  }
  if (!validateSixGridClaim(claim).ok) return fail("claim-invalid");
  return {
    ok: true, facade_ready: false, purchasable: false,
    reason: "planned", claim,
  };
}
