// Cockpit five centers core — 用户 AI 五中心 + 严格校验 (James
// 2026-12-23: 技能/数据/创作/任务/会员五中心开关式, 会员决定能用
// 什么, 基础免费高级默认关, 增加用户粘性; 派单序 会员→数据→任务→
// 创作→技能 非裁定). Pure logic, no bindings. Facade is NOT finished:
// facade_ready pinned strictly false — 未完成不冒充. accepted=false,
// price=null, purchasable=false until Commander acceptance / James
// pricing. Not deployed.
export const FIVE_CENTER_IDS = [
  "membership", "data", "task", "creation", "skill",
] as const;
export type FiveCenterId = (typeof FIVE_CENTER_IDS)[number];

export const FIVE_CENTER_LABELS_ZH: Record<FiveCenterId, string> = {
  "membership": "会员中心",
  "data": "数据中心",
  "task": "任务中心",
  "creation": "创作中心",
  "skill": "技能中心",
};

export const FIVE_CENTER_LIMITS = {
  badge_count_min: 0, badge_count_max: 999,
  columns_min: 1, columns_max: 5,
} as const;

export interface FiveCenterEntry {
  id: string;
  label_zh: string;
  badge_count: number;
  locked: boolean;
}

export interface FiveCentersClaim {
  enabled: boolean;
  active_center: string;
  centers: FiveCenterEntry[];
  columns: number;
  facade_ready: boolean;
  accepted: boolean;
  purchasable: boolean;
  price: number | null;
}

export interface FiveCentersVerdict {
  ok: boolean;
  facade_ready: false;
  defects: string[];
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
  "enabled", "active_center", "centers", "columns",
  "facade_ready", "accepted", "purchasable", "price",
]);
const ENTRY_KEYS = new Set(["id", "label_zh", "badge_count", "locked"]);

function isFiniteNumber(v: unknown): v is number {
  return typeof v === "number" && Number.isFinite(v);
}

function checkKeys(
  rec: Record<string, unknown>,
  allowed: Set<string>,
  defects: string[],
  prefix: string,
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

/** 严格校验五中心声明. 精确键集 (多余/缺失/同形字含西里尔 т·ԁ/
 *  零宽/全角伪装键一律拒); enabled 严格 boolean; active_center 五
 *  中心白名单; centers 恰五项顺序/中文标签钉死, 每项精确键集,
 *  badge_count 整数 0..999, locked 严格 boolean; columns 整数 1..5;
 *  字符串数/NaN/Infinity/boolean 冒充数拒; facade_ready/accepted/
 *  purchasable 恒严格 false; price 恒 null. Fail-closed, 不抛错. */
export function validateFiveCentersClaim(
  input: unknown,
): FiveCentersVerdict {
  const defects: string[] = [];
  const done = (): FiveCentersVerdict => ({
    ok: defects.length === 0,
    facade_ready: false,
    defects,
  });
  if (typeof input !== "object" || input === null || Array.isArray(input)) {
    defects.push("not-object");
    return done();
  }
  const rec = input as Record<string, unknown>;
  checkKeys(rec, ALLOWED_KEYS, defects, "");
  if ("enabled" in rec && typeof rec.enabled !== "boolean") {
    defects.push("enabled-not-boolean");
  }
  if ("active_center" in rec &&
      !(FIVE_CENTER_IDS as readonly string[]).includes(
        rec.active_center as string)) {
    defects.push("active-center-not-allowed");
  }
  if ("columns" in rec) {
    const v = rec.columns;
    if (!isFiniteNumber(v) || !Number.isInteger(v) ||
        v < FIVE_CENTER_LIMITS.columns_min ||
        v > FIVE_CENTER_LIMITS.columns_max) {
      defects.push("columns-out-of-range");
    }
  }
  if ("centers" in rec) {
    const centers = rec.centers;
    if (!Array.isArray(centers) ||
        centers.length !== FIVE_CENTER_IDS.length) {
      defects.push("centers-not-five");
    } else {
      centers.forEach((entry, i) => {
        const wantId = FIVE_CENTER_IDS[i];
        if (typeof entry !== "object" || entry === null ||
            Array.isArray(entry)) {
          defects.push(`entry-not-object:${i}`);
          return;
        }
        const e = entry as Record<string, unknown>;
        checkKeys(e, ENTRY_KEYS, defects, `entry${i}-`);
        if ("id" in e && e.id !== wantId) {
          defects.push(`entry-id-mismatch:${i}`);
        }
        if ("label_zh" in e &&
            e.label_zh !== FIVE_CENTER_LABELS_ZH[wantId]) {
          defects.push(`entry-label-mismatch:${i}`);
        }
        if ("badge_count" in e) {
          const v = e.badge_count;
          if (!isFiniteNumber(v) || !Number.isInteger(v) ||
              v < FIVE_CENTER_LIMITS.badge_count_min ||
              v > FIVE_CENTER_LIMITS.badge_count_max) {
            defects.push(`badge-count-out-of-range:${i}`);
          }
        }
        if ("locked" in e && typeof e.locked !== "boolean") {
          defects.push(`locked-not-boolean:${i}`);
        }
      });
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

/** 当前默认声明: 五中心无徽章未锁定、会员中心为当前、一列.
 *  示例数字不冒充真数, badge 恒 0 起. */
export function currentFiveCentersClaim(): FiveCentersClaim {
  return {
    enabled: true,
    active_center: "membership",
    centers: FIVE_CENTER_IDS.map((id) => ({
      id,
      label_zh: FIVE_CENTER_LABELS_ZH[id],
      badge_count: 0,
      locked: false,
    })),
    columns: 1,
    facade_ready: false,
    accepted: false,
    purchasable: false,
    price: null,
  };
}

/** 五中心布局: 合法且 enabled 时按列切分 id 行; 不合法/disabled
 *  返回空数组 fail-closed. */
export function fiveCentersLayout(claim: unknown): string[][] {
  if (!validateFiveCentersClaim(claim).ok) return [];
  const c = claim as FiveCentersClaim;
  if (!c.enabled) return [];
  const rows: string[][] = [];
  for (let i = 0; i < c.centers.length; i += c.columns) {
    rows.push(c.centers.slice(i, i + c.columns).map((e) => e.id));
  }
  return rows;
}

/** 规划五中心: opts 精确键集严格校验, reducedMotion 关面.
 *  非法返回 ok=false + reason, 不抛错, price 恒 null. */
export function planCockpitFiveCenters(opts: {
  activeCenter?: string; columns?: number; reducedMotion?: boolean;
} = {}) {
  const fail = (reason: string) =>
    ({ ok: false as const, reason, facade_ready: false as const, price: null });
  if (typeof opts !== "object" || opts === null || Array.isArray(opts)) {
    return fail("opts-not-object");
  }
  const allowed = new Set(["activeCenter", "columns", "reducedMotion"]);
  for (const k of Object.keys(opts)) {
    if (k.toLowerCase() !== foldKey(k) || !allowed.has(k)) {
      return fail(`bad-key:${k}`);
    }
  }
  if (opts.reducedMotion !== undefined &&
      typeof opts.reducedMotion !== "boolean") {
    return fail("reducedMotion-must-be-boolean");
  }
  const claim: FiveCentersClaim = {
    ...currentFiveCentersClaim(),
    enabled: !(opts.reducedMotion ?? false),
    ...(opts.activeCenter !== undefined
      ? { active_center: opts.activeCenter } : {}),
    ...(opts.columns !== undefined ? { columns: opts.columns } : {}),
  };
  const verdict = validateFiveCentersClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const,
    claim,
    layout: fiveCentersLayout(claim),
    facade_ready: false as const,
    accepted: false as const,
    price: null,
    purchasable: false,
    summary_zh: claim.enabled
      ? `五中心 · 当前${FIVE_CENTER_LABELS_ZH[claim.active_center as FiveCenterId]} · ${claim.columns}列`
      : "五中心静止（减少动态）",
  };
}
