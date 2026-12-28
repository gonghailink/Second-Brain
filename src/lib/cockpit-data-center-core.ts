// Cockpit data center core — 用户 AI 五中心之数据中心 + 严格校验
// (James 2026-12-23: 五中心开关式、会员决定能用什么、基础免费高级
// 默认关; 数据只卖使用权不卖军师, 未定价未开卖). Pure logic, no
// bindings. Facade is NOT finished: facade_ready pinned strictly
// false — 未完成不冒充. accepted=false, price=null,
// purchasable=false until Commander acceptance / James pricing.
// Example counts default 0, 示例数不冒充真数. Not deployed.
export const DATA_CENTER_SECTION_IDS = [
  "overview", "sources", "knowledge-graph", "export",
] as const;
export type DataCenterSectionId =
  (typeof DATA_CENTER_SECTION_IDS)[number];

export const DATA_CENTER_LABELS_ZH: Record<DataCenterSectionId, string> = {
  "overview": "数据总览",
  "sources": "数据源",
  "knowledge-graph": "知识图谱",
  "export": "数据导出",
};

export const DATA_CENTER_TIERS = ["free", "entry", "mid", "high"] as const;

export const DATA_CENTER_LIMITS = {
  badge_count_min: 0, badge_count_max: 999,
  columns_min: 1, columns_max: 2,
  item_count_min: 0, item_count_max: 99999,
  source_count_min: 0, source_count_max: 999,
} as const;

export interface DataCenterEntry {
  id: string;
  label_zh: string;
  badge_count: number;
  locked: boolean;
  tier_required: string;
}

export interface DataCenterClaim {
  enabled: boolean;
  show_locked: boolean;
  active_section: string;
  sections: DataCenterEntry[];
  columns: number;
  item_count: number;
  source_count: number;
  facade_ready: boolean;
  accepted: boolean;
  purchasable: boolean;
  price: number | null;
  sellable: 0;
}

export interface DataCenterVerdict {
  ok: boolean;
  facade_ready: false;
  sellable: 0;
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
  "enabled", "show_locked", "active_section", "sections", "columns",
  "item_count", "source_count",
  "facade_ready", "accepted", "purchasable", "price", "sellable",
]);
const ENTRY_KEYS = new Set([
  "id", "label_zh", "badge_count", "locked", "tier_required",
]);

function isFiniteNumber(v: unknown): v is number {
  return typeof v === "number" && Number.isFinite(v);
}
function isIntIn(v: unknown, min: number, max: number): boolean {
  return isFiniteNumber(v) && Number.isInteger(v) && v >= min && v <= max;
}

// Own-enumerable data-descriptor snapshot, read once: inherited
// fields read absent (missing), accessor/hidden/symbol/ghost keys
// are named defects and getters are never called, so a prototype
// or getter cannot impersonate a producer claim or change values
// between validation and layout/summary.
function snapshotRecord(
  raw: unknown,
  allowed: Set<string>,
  defects: string[],
  prefix: string,
): Record<string, unknown> | null {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw))
    return null;
  const out: Record<string, unknown> = Object.create(null);
  const seen = new Set<string>();
  for (const k of Reflect.ownKeys(raw)) {
    if (typeof k !== "string") {
      defects.push(`${prefix}bad-key:symbol`);
      continue;
    }
    const folded = foldKey(k);
    if (k !== folded || !allowed.has(k))
      defects.push(`${prefix}bad-key:${k}`);
    if (seen.has(folded)) defects.push(`${prefix}dup-key:${folded}`);
    seen.add(folded);
    const d = Object.getOwnPropertyDescriptor(raw, k);
    if (!d || !d.enumerable || !("value" in d)) {
      defects.push(`${prefix}bad-key:${k}`);
      continue;
    }
    if (allowed.has(k) && k === folded) out[k] = d.value;
  }
  for (const k of allowed) {
    if (!(k in out)) defects.push(`${prefix}missing:${k}`);
  }
  return out;
}

function snapshotSections(
  raw: unknown,
  defects: string[],
): (Record<string, unknown> | null)[] | null {
  if (!Array.isArray(raw) ||
      raw.length !== DATA_CENTER_SECTION_IDS.length ||
      Reflect.ownKeys(raw).length !== raw.length + 1) {
    defects.push("sections-not-four");
    return null;
  }
  const out: (Record<string, unknown> | null)[] = [];
  for (let i = 0; i < raw.length; i++) {
    const d = Object.getOwnPropertyDescriptor(raw, String(i));
    if (!d || !d.enumerable || !("value" in d)) {
      defects.push(`entry-not-object:${i}`);
      out.push(null);
      continue;
    }
    const entry = snapshotRecord(d.value, ENTRY_KEYS, defects,
      `entry${i}-`);
    if (!entry) defects.push(`entry-not-object:${i}`);
    out.push(entry);
  }
  return out;
}

/** 严格校验数据中心声明. 精确键集 (多余/缺失/同形字含西里尔
 *  т·ԁ U+0501/零宽/全角伪装键一律拒, 折叠查重, 条目级同严);
 *  enabled/show_locked/locked 严格 boolean; sections 恰四节顺序与
 *  中文标签钉死 (数据总览/数据源/知识图谱/数据导出);
 *  active_section 白名单且未锁定 (锁着的节不冒充正在用);
 *  tier_required 四档白名单, locked 时不许 free (不冒充升级门);
 *  columns 整数 1..2, badge_count 0..999, item_count 0..99999,
 *  source_count 0..999, 无条目不许有数据源计数;
 *  字符串数/NaN/Infinity/boolean/小数冒充数拒;
 *  facade_ready/accepted/purchasable 恒严格 false, price 恒 null.
 *  Fail-closed, 不抛错. */
function validateSnapshot(input: unknown): {
  verdict: DataCenterVerdict;
  snap: DataCenterClaim | null;
} {
  const defects: string[] = [];
  const done = (snap: DataCenterClaim | null = null) => ({
    verdict: {
      ok: defects.length === 0,
      facade_ready: false as const,
      sellable: 0 as const,
      defects,
    },
    snap: defects.length === 0 ? snap : null,
  });
  const rec = snapshotRecord(input, ALLOWED_KEYS, defects, "");
  if (!rec) {
    defects.push("not-object");
    return done();
  }
  for (const k of ["enabled", "show_locked"]) {
    if (k in rec && typeof rec[k] !== "boolean") {
      defects.push(`${k}-not-boolean`);
    }
  }
  if ("active_section" in rec &&
      !(DATA_CENTER_SECTION_IDS as readonly string[]).includes(
        rec.active_section as string)) {
    defects.push("active-section-not-allowed");
  }
  if ("columns" in rec && !isIntIn(
      rec.columns, DATA_CENTER_LIMITS.columns_min,
      DATA_CENTER_LIMITS.columns_max)) {
    defects.push("columns-out-of-range");
  }
  if ("item_count" in rec && !isIntIn(
      rec.item_count, DATA_CENTER_LIMITS.item_count_min,
      DATA_CENTER_LIMITS.item_count_max)) {
    defects.push("item-count-out-of-range");
  }
  if ("source_count" in rec && !isIntIn(
      rec.source_count, DATA_CENTER_LIMITS.source_count_min,
      DATA_CENTER_LIMITS.source_count_max)) {
    defects.push("source-count-out-of-range");
  }
  if (isIntIn(rec.item_count, 0, DATA_CENTER_LIMITS.item_count_max) &&
      isIntIn(rec.source_count, 0, DATA_CENTER_LIMITS.source_count_max) &&
      rec.item_count === 0 && (rec.source_count as number) > 0) {
    defects.push("sources-without-items");
  }
  let sections: (Record<string, unknown> | null)[] | null = null;
  if ("sections" in rec) {
    sections = snapshotSections(rec.sections, defects);
    if (sections) {
      sections.forEach((e, i) => {
        if (!e) return;
        const wantId = DATA_CENTER_SECTION_IDS[i];
        if ("id" in e && e.id !== wantId) {
          defects.push(`entry-id-mismatch:${i}`);
        }
        if ("label_zh" in e &&
            e.label_zh !== DATA_CENTER_LABELS_ZH[wantId]) {
          defects.push(`entry-label-mismatch:${i}`);
        }
        if ("badge_count" in e && !isIntIn(
            e.badge_count, DATA_CENTER_LIMITS.badge_count_min,
            DATA_CENTER_LIMITS.badge_count_max)) {
          defects.push(`badge-count-out-of-range:${i}`);
        }
        if ("locked" in e && typeof e.locked !== "boolean") {
          defects.push(`locked-not-boolean:${i}`);
        }
        if ("tier_required" in e &&
            !(DATA_CENTER_TIERS as readonly string[]).includes(
              e.tier_required as string)) {
          defects.push(`tier-not-allowed:${i}`);
        }
        if (e.locked === true && e.tier_required === "free") {
          defects.push(`locked-free-tier:${i}`);
        }
        if (rec.active_section === wantId && e.locked === true) {
          defects.push("active-section-locked");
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
  if ("sellable" in rec && rec.sellable !== 0) {
    defects.push("sellable-claimed");
  }
  return done(sections
    ? { ...rec, sections } as unknown as DataCenterClaim
    : null);
}

export function validateDataCenterClaim(
  input: unknown,
): DataCenterVerdict {
  return validateSnapshot(input).verdict;
}

/** 当前默认声明: 数据总览/数据源免费开放, 知识图谱/数据导出会员
 *  锁定灰锁展示; 计数恒 0 占位, 示例数不冒充真数. */
export function currentDataCenterClaim(): DataCenterClaim {
  const tiers = ["free", "free", "entry", "mid"];
  return {
    enabled: true,
    show_locked: true,
    active_section: "overview",
    sections: DATA_CENTER_SECTION_IDS.map((id, i) => ({
      id,
      label_zh: DATA_CENTER_LABELS_ZH[id],
      badge_count: 0,
      locked: i >= 2,
      tier_required: tiers[i],
    })),
    columns: 1,
    item_count: 0,
    source_count: 0,
    facade_ready: false,
    accepted: false,
    purchasable: false,
    price: null,
    sellable: 0,
  };
}

/** 数据中心布局: 合法且 enabled 时按列切分节 id 行;
 *  show_locked=false 时滤掉锁定节; 不合法/disabled 返回空数组. */
export function dataCenterLayout(claim: unknown): string[][] {
  const { verdict, snap: c } = validateSnapshot(claim);
  if (!verdict.ok || !c) return [];
  if (!c.enabled) return [];
  const visible = c.sections.filter((e) => c.show_locked || !e.locked);
  const rows: string[][] = [];
  for (let i = 0; i < visible.length; i += c.columns) {
    rows.push(visible.slice(i, i + c.columns).map((e) => e.id));
  }
  return rows;
}

/** 数据中心摘要: 合法启用才出计数串, 空数据明标暂无;
 *  非法/disabled 返回空串 fail-closed. */
export function dataCenterSummary(claim: unknown): string {
  const { verdict, snap: c } = validateSnapshot(claim);
  if (!verdict.ok || !c) return "";
  if (!c.enabled) return "";
  if (c.item_count === 0) return "数据中心 · 暂无数据";
  return `数据中心 · ${c.item_count}条 · ${c.source_count}个数据源`;
}

/** 规划数据中心: opts 精确键集严格校验 (camelCase 合法、同形字键
 *  仍挡), reducedMotion 关面. 非法返回 ok=false + reason, 不抛错,
 *  price 恒 null, purchasable 恒 false. */
export function planCockpitDataCenter(opts: {
  activeSection?: string; columns?: number; reducedMotion?: boolean;
} = {}) {
  const fail = (reason: string) =>
    ({ ok: false as const, reason, facade_ready: false as const, price: null, sellable: 0 as const });
  if (typeof opts !== "object" || opts === null || Array.isArray(opts)) {
    return fail("opts-not-object");
  }
  const allowed = new Set(["activeSection", "columns", "reducedMotion"]);
  const snap: Record<string, unknown> = Object.create(null);
  for (const k of Reflect.ownKeys(opts)) {
    if (typeof k !== "string") return fail("bad-key:symbol");
    if (k.toLowerCase() !== foldKey(k) || !allowed.has(k)) {
      return fail(`bad-key:${k}`);
    }
    const d = Object.getOwnPropertyDescriptor(opts, k);
    if (!d || !d.enumerable || !("value" in d)) {
      return fail(`bad-key:${k}`);
    }
    snap[k] = d.value;
  }
  if (snap.reducedMotion !== undefined &&
      typeof snap.reducedMotion !== "boolean") {
    return fail("reducedMotion-must-be-boolean");
  }
  const claim: DataCenterClaim = {
    ...currentDataCenterClaim(),
    enabled: !(snap.reducedMotion ?? false),
    ...(snap.activeSection !== undefined
      ? { active_section: snap.activeSection as string } : {}),
    ...(snap.columns !== undefined
      ? { columns: snap.columns as number } : {}),
  };
  const verdict = validateDataCenterClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const,
    claim,
    layout: dataCenterLayout(claim),
    facade_ready: false as const,
    accepted: false as const,
    price: null,
    purchasable: false,
    sellable: 0 as const,
    summary_zh: claim.enabled
      ? `数据中心 · 当前${DATA_CENTER_LABELS_ZH[claim.active_section as DataCenterSectionId]} · ${claim.columns}列`
      : "数据中心静止（减少动态）",
  };
}
