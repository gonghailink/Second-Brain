// Cockpit skeleton core — 五件骨架面 + 严格校验 (James 2026-12-22
// 五件骨架定版: 大脑(记智慧图纸)/总线gw(接器官数据)/面板(驾驶舱
// 只调gw契约)/会员(决定谁能用什么, price=null)/器官(引擎数据矩阵
// 社交等, 通话 OFF_RESERVED 不卖); 新东西四问: 哪件器官/登记能力
// 了吗/会员怎样开/面板点亮了吗). Pure logic, no bindings. Facade is
// NOT finished: facade_ready pinned strictly false, any claim
// otherwise rejected — 未完成不冒充. accepted=false, price=null
// until Commander acceptance / James pricing. Not deployed.
export const SKELETON_PIECES = [
  { id: "brain", label_zh: "大脑" },
  { id: "bus", label_zh: "总线" },
  { id: "panel", label_zh: "面板" },
  { id: "membership", label_zh: "会员" },
  { id: "organ", label_zh: "器官" },
] as const;
export type SkeletonPieceId = (typeof SKELETON_PIECES)[number]["id"];

export const SKELETON_LIMITS = {
  columns_min: 1, columns_max: 5,
  badge_count_min: 0, badge_count_max: 999,
} as const;

export interface SkeletonPieceClaim {
  id: string;
  label_zh: string;
  lit: boolean;
  badge_count: number;
}

export interface SkeletonClaim {
  enabled: boolean;
  active_piece: string;
  pieces: SkeletonPieceClaim[];
  columns: number;
  facade_ready: boolean;
  accepted: boolean;
  purchasable: boolean;
  price: number | null;
}

export interface SkeletonVerdict {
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
  "enabled", "active_piece", "pieces", "columns",
  "facade_ready", "accepted", "purchasable", "price",
]);
const PIECE_KEYS = new Set(["id", "label_zh", "lit", "badge_count"]);

function isFiniteNumber(v: unknown): v is number {
  return typeof v === "number" && Number.isFinite(v);
}

function checkKeys(
  rec: Record<string, unknown>, allowed: Set<string>,
  prefix: string, defects: string[],
): void {
  const seen = new Set<string>();
  for (const k of Object.keys(rec)) {
    const folded = foldKey(k);
    if (k !== folded || !allowed.has(k)) defects.push(`${prefix}bad-key:${k}`);
    if (seen.has(folded)) defects.push(`${prefix}dup-key:${folded}`);
    seen.add(folded);
  }
  for (const k of allowed) {
    if (!(k in rec)) defects.push(`${prefix}missing:${k}`);
  }
}

/** 严格校验一份五骨架声明. 精确键集 (多余/缺失/同形字含西里尔
 *  т·ԁ/零宽/全角伪装键一律拒, 折叠查重, 条目级同严); enabled/lit
 *  严格 boolean; pieces 恰五项、顺序与中文标签钉死 (大脑/总线/
 *  面板/会员/器官); 大脑为根恒点亮, 未点亮的骨架不冒充当前件;
 *  badge_count 整数 0..999 (示例不冒充真数默认 0); columns 整数
 *  1..5; 字符串数/NaN/Infinity/boolean/小数冒充数一律拒;
 *  facade_ready/accepted/purchasable 恒严格 false; price 恒 null.
 *  Fail-closed, 不抛错. */
export function validateSkeletonClaim(input: unknown): SkeletonVerdict {
  const defects: string[] = [];
  const done = (): SkeletonVerdict => ({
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
  if ("enabled" in rec && typeof rec.enabled !== "boolean") {
    defects.push("enabled-not-boolean");
  }
  const pieceIds = SKELETON_PIECES.map((p) => p.id) as string[];
  if ("active_piece" in rec &&
      !pieceIds.includes(rec.active_piece as string)) {
    defects.push("active-piece-not-allowed");
  }
  if ("columns" in rec) {
    const v = rec.columns;
    if (!isFiniteNumber(v) || !Number.isInteger(v) ||
        v < SKELETON_LIMITS.columns_min ||
        v > SKELETON_LIMITS.columns_max) {
      defects.push("columns-out-of-range");
    }
  }
  if ("pieces" in rec) {
    if (!Array.isArray(rec.pieces)) {
      defects.push("pieces-not-array");
    } else {
      if (rec.pieces.length !== SKELETON_PIECES.length) {
        defects.push("pieces-count-not-five");
      }
      rec.pieces.forEach((raw, i) => {
        const want = SKELETON_PIECES[i];
        if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
          defects.push(`piece-${i}-not-object`);
          return;
        }
        const p = raw as Record<string, unknown>;
        checkKeys(p, PIECE_KEYS, `piece-${i}-`, defects);
        if (want && p.id !== want.id) defects.push(`piece-${i}-id-mismatch`);
        if (want && p.label_zh !== want.label_zh) {
          defects.push(`piece-${i}-label-mismatch`);
        }
        if ("lit" in p && typeof p.lit !== "boolean") {
          defects.push(`piece-${i}-lit-not-boolean`);
        }
        if ("badge_count" in p) {
          const v = p.badge_count;
          if (!isFiniteNumber(v) || !Number.isInteger(v) ||
              v < SKELETON_LIMITS.badge_count_min ||
              v > SKELETON_LIMITS.badge_count_max) {
            defects.push(`piece-${i}-badge-count-out-of-range`);
          }
        }
      });
      const pieces = rec.pieces as Record<string, unknown>[];
      const brain = pieces.find((p) => p?.id === "brain");
      if (brain && brain.lit !== true) defects.push("brain-must-be-lit");
      const active = pieces.find((p) => p?.id === rec.active_piece);
      if (active && active.lit !== true) {
        defects.push("active-piece-not-lit");
      }
    }
  }
  if ("facade_ready" in rec && rec.facade_ready !== false) {
    defects.push("facade-claimed-ready");
  }
  if ("accepted" in rec && rec.accepted !== false) {
    defects.push("accepted-claimed");
  }
  if ("purchasable" in rec && rec.purchasable !== false) {
    defects.push("purchasable-claimed");
  }
  if ("price" in rec && rec.price !== null) {
    defects.push("price-claimed");
  }
  return done();
}

/** 当前默认声明: 大脑/总线/面板点亮, 会员/器官未点亮不冒充,
 *  当前件大脑, 一列五排, 徽章全 0 (示例不冒充真数). */
export function currentSkeletonClaim(): SkeletonClaim {
  const lit: Record<string, boolean> = {
    brain: true, bus: true, panel: true,
    membership: false, organ: false,
  };
  return {
    enabled: true,
    active_piece: "brain",
    pieces: SKELETON_PIECES.map((p) => ({
      id: p.id,
      label_zh: p.label_zh,
      lit: lit[p.id],
      badge_count: 0,
    })),
    columns: 1,
    facade_ready: false,
    accepted: false,
    purchasable: false,
    price: null,
  };
}

/** 五骨架布局: 合法且 enabled 时按 columns 切分五件 id 行,
 *  不合法或 disabled 返回空数组 fail-closed 不假装有骨架. */
export function skeletonLayout(claim: unknown): string[][] {
  if (!validateSkeletonClaim(claim).ok) return [];
  const c = claim as SkeletonClaim;
  if (!c.enabled) return [];
  const rows: string[][] = [];
  const ids = c.pieces.map((p) => p.id);
  for (let i = 0; i < ids.length; i += c.columns) {
    rows.push(ids.slice(i, i + c.columns));
  }
  return rows;
}

/** 规划五骨架面: opts 精确键集严格校验, reducedMotion 关骨架面.
 *  非法输入返回 ok=false + reason, 不抛错, price 恒 null. */
export function planCockpitSkeleton(opts: {
  activePiece?: string; columns?: number; reducedMotion?: boolean;
} = {}) {
  const fail = (reason: string) =>
    ({ ok: false as const, reason, facade_ready: false as const, price: null });
  if (typeof opts !== "object" || opts === null || Array.isArray(opts)) {
    return fail("opts-not-object");
  }
  const allowed = new Set(["activePiece", "columns", "reducedMotion"]);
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
  const claim: SkeletonClaim = {
    ...currentSkeletonClaim(),
    enabled: !(opts.reducedMotion ?? false),
    ...(opts.activePiece !== undefined
      ? { active_piece: opts.activePiece } : {}),
    ...(opts.columns !== undefined ? { columns: opts.columns } : {}),
  };
  const verdict = validateSkeletonClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  const litCount = claim.pieces.filter((p) => p.lit).length;
  return {
    ok: true as const,
    claim,
    layout: skeletonLayout(claim),
    facade_ready: false as const,
    accepted: false as const,
    price: null,
    purchasable: false,
    summary_zh: claim.enabled
      ? `五骨架点亮${litCount}/5 · 当前${claim.active_piece} · ${claim.columns}列`
      : "五骨架面静止（减少动态）",
  };
}
