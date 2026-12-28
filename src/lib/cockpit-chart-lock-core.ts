// Cockpit chart lock core — 六图会员锁定层 + 严格校验 (James
// 2026-12-23/24 驾驶舱: 右侧 CHARTS 六图, 基础档部分真实、其余
// upgrade 锁定; 会员决定能用什么, 基础免费、高级默认关).
// Pure logic, no bindings. Facade is NOT finished: facade_ready
// pinned strictly false, any claim otherwise rejected — 未完成
// 不冒充. accepted=false, price=null, purchasable=false until
// Commander acceptance / James pricing. Not deployed.
export const CHART_LOCK_TOTAL = 6;

export const CHART_LOCK_STYLES = [
  "grey-lock", "blur", "teaser", "hidden",
] as const;
export type ChartLockStyle = (typeof CHART_LOCK_STYLES)[number];

// 套餐四档 (2026-12-23 定版): 锁定图所需档位只许这四值,
// 价格/数值不写死, price 恒 null.
export const CHART_LOCK_TIERS = [
  "free", "entry", "mid", "high",
] as const;
export type ChartLockTier = (typeof CHART_LOCK_TIERS)[number];

export interface ChartLockClaim {
  total_charts: number;
  unlocked_charts: number;
  locked_charts: number;
  lock_style: string;
  tier_required: string;
  show_upgrade_hint: boolean;
  facade_ready: boolean;
  accepted: boolean;
  price: number | null;
  sellable: 0;
}

export interface ChartLockVerdict {
  ok: boolean;
  facade_ready: false;
  sellable: 0;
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
  "total_charts", "unlocked_charts", "locked_charts", "lock_style",
  "tier_required", "show_upgrade_hint", "facade_ready", "accepted",
  "price", "sellable",
]);

// own-face 快照: 只认 own-enumerable data descriptor, 读一次进快照.
// 继承字段视同缺失, accessor/hidden/symbol/ghost 键具名拒且 getter
// 零调用 — 裸 Object.keys + `in` + rec 直读会让继承冒充、getter
// 被调用、hidden/symbol 污染漏检, 校验后复读还会 TOCTOU.
function ownSnapshot(
  input: unknown,
): { rec: Record<string, unknown>; defects: string[] } | null {
  if (typeof input !== "object" || input === null || Array.isArray(input)) {
    return null;
  }
  const rec: Record<string, unknown> = {};
  const defects: string[] = [];
  for (const k of Reflect.ownKeys(input)) {
    if (typeof k !== "string") {
      defects.push("bad-key:symbol");
      continue;
    }
    const d = Object.getOwnPropertyDescriptor(input, k);
    if (!d || !d.enumerable || !("value" in d)) {
      defects.push(`bad-key:${k}`);
      continue;
    }
    rec[k] = d.value;
  }
  return { rec, defects };
}

function isIntIn(v: unknown, lo: number, hi: number): v is number {
  return typeof v === "number" && Number.isInteger(v) && v >= lo && v <= hi;
}

/** 严格校验一份六图锁定声明. 精确键集 (多余/缺失/同形字/零宽/全角
 *  伪装键一律拒); total_charts 恒 6; unlocked/locked 整数 0..6 且
 *  unlocked+locked=total (字符串数/NaN/Infinity/boolean/小数冒充
 *  一律拒); lock_style/tier_required 白名单; show_upgrade_hint
 *  严格 boolean; 有锁定图时 tier_required 不许 free (免费档不锁
 *  冒充升级门); facade_ready/accepted 恒严格 false; price 恒
 *  null. Fail-closed, 不抛错. */
function parseChartLockClaim(
  input: unknown,
): { verdict: ChartLockVerdict; claim: ChartLockClaim | null } {
  const defects: string[] = [];
  const done = (): { verdict: ChartLockVerdict; claim: ChartLockClaim | null } => ({
    verdict: {
      ok: defects.length === 0,
      facade_ready: false,
      sellable: 0,
      defects,
    },
    claim: defects.length === 0
      ? (rec as unknown as ChartLockClaim)
      : null,
  });
  const snap = ownSnapshot(input);
  if (!snap) {
    defects.push("not-object");
    return {
      verdict: { ok: false, facade_ready: false, sellable: 0, defects },
      claim: null,
    };
  }
  defects.push(...snap.defects);
  const rec = snap.rec;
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
  if ("total_charts" in rec && rec.total_charts !== CHART_LOCK_TOTAL) {
    defects.push("total-charts-not-six");
  }
  const unlockedOk = "unlocked_charts" in rec &&
    isIntIn(rec.unlocked_charts, 0, CHART_LOCK_TOTAL);
  const lockedOk = "locked_charts" in rec &&
    isIntIn(rec.locked_charts, 0, CHART_LOCK_TOTAL);
  if ("unlocked_charts" in rec && !unlockedOk) {
    defects.push("unlocked-charts-out-of-range");
  }
  if ("locked_charts" in rec && !lockedOk) {
    defects.push("locked-charts-out-of-range");
  }
  if (unlockedOk && lockedOk &&
      (rec.unlocked_charts as number) + (rec.locked_charts as number) !==
        CHART_LOCK_TOTAL) {
    defects.push("unlocked-plus-locked-not-total");
  }
  if ("lock_style" in rec &&
      !(CHART_LOCK_STYLES as readonly string[]).includes(
        rec.lock_style as string)) {
    defects.push("lock-style-not-allowed");
  }
  if ("tier_required" in rec &&
      !(CHART_LOCK_TIERS as readonly string[]).includes(
        rec.tier_required as string)) {
    defects.push("tier-required-not-allowed");
  }
  if (lockedOk && (rec.locked_charts as number) > 0 &&
      rec.tier_required === "free") {
    defects.push("locked-charts-require-paid-tier");
  }
  if ("show_upgrade_hint" in rec &&
      typeof rec.show_upgrade_hint !== "boolean") {
    defects.push("show-upgrade-hint-not-boolean");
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
  if ("sellable" in rec && rec.sellable !== 0) {
    defects.push("sellable-claimed");
  }
  return done();
}

export function validateChartLockClaim(input: unknown): ChartLockVerdict {
  return parseChartLockClaim(input).verdict;
}

/** 当前实盘默认声明: 六图 2 真实 / 4 锁定 (2026-12-24 最新设计稿
 *  口径), grey-lock + upgrade 提示, 唯一合法形状. */
export function currentChartLockClaim(): ChartLockClaim {
  return {
    total_charts: CHART_LOCK_TOTAL,
    unlocked_charts: 2,
    locked_charts: 4,
    lock_style: "grey-lock",
    tier_required: "entry",
    show_upgrade_hint: true,
    facade_ready: false,
    accepted: false,
    price: null,
    sellable: 0,
  };
}

export interface ChartLockCell {
  index: number;
  locked: boolean;
  lock_style: string | null;
  tier_required: string | null;
  show_upgrade_hint: boolean;
}

/** 六格锁定排布: 前 unlocked_charts 格开放, 其余锁定带样式/档位/
 *  升级提示. 输入先过严格校验, 非法返回空数组 (fail-closed,
 *  不假装开放). */
export function chartLockCells(claim: unknown): ChartLockCell[] {
  const parsed = parseChartLockClaim(claim);
  if (!parsed.verdict.ok || !parsed.claim) return [];
  const c = parsed.claim;
  return Array.from({ length: CHART_LOCK_TOTAL }, (_, index) => {
    const locked = index >= c.unlocked_charts;
    return {
      index,
      locked,
      lock_style: locked ? c.lock_style : null,
      tier_required: locked ? c.tier_required : null,
      show_upgrade_hint: locked && c.show_upgrade_hint,
    };
  });
}

/** 规划锁定层: opts 精确键集严格校验, 非法返回 ok=false + reason,
 *  不抛错, price 恒 null, purchasable 恒 false. */
export function planCockpitChartLock(opts: {
  unlockedCharts?: number; lockStyle?: string; tierRequired?: string;
  showUpgradeHint?: boolean;
} = {}) {
  const fail = (reason: string) => ({
    ok: false as const, reason, facade_ready: false as const,
    price: null, purchasable: false as const, sellable: 0 as const,
  });
  const snap = ownSnapshot(opts);
  if (!snap) return fail("opts-not-object");
  if (snap.defects.length > 0) return fail(snap.defects[0]);
  const o = snap.rec as typeof opts;
  const allowed = new Set([
    "unlockedCharts", "lockStyle", "tierRequired", "showUpgradeHint",
  ]);
  for (const k of Object.keys(o)) {
    // camelCase 合法键只比小写折叠形, 同形字/零宽/全角仍被挡
    if (k.toLowerCase() !== foldKey(k) || !allowed.has(k)) {
      return fail(`bad-key:${k}`);
    }
  }
  if (o.showUpgradeHint !== undefined &&
      typeof o.showUpgradeHint !== "boolean") {
    return fail("showUpgradeHint-must-be-boolean");
  }
  const unlocked = o.unlockedCharts ?? currentChartLockClaim().unlocked_charts;
  const claim: ChartLockClaim = {
    ...currentChartLockClaim(),
    unlocked_charts: unlocked,
    locked_charts: isIntIn(unlocked, 0, CHART_LOCK_TOTAL)
      ? CHART_LOCK_TOTAL - unlocked
      : -1,
    ...(o.lockStyle !== undefined ? { lock_style: o.lockStyle } : {}),
    ...(o.tierRequired !== undefined
      ? { tier_required: o.tierRequired } : {}),
    ...(o.showUpgradeHint !== undefined
      ? { show_upgrade_hint: o.showUpgradeHint } : {}),
  };
  const verdict = validateChartLockClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const,
    claim,
    cells: chartLockCells(claim),
    facade_ready: false as const,
    accepted: false as const,
    price: null,
    purchasable: false,
    sellable: 0 as const,
    summary_zh:
      `六图锁定 · 开放 ${claim.unlocked_charts} / 锁定 ${claim.locked_charts}` +
      ` · ${claim.lock_style} · 需 ${claim.tier_required} 档`,
  };
}
