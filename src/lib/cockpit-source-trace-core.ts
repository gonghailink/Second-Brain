// Cockpit source trace core — 来源回溯面 + 严格校验
// (2026-12-24 最新界面知识搜索「来源回溯」节; 数字必带
// 来源标签, 无标签即幻觉; 官方咬合才下结论, 缺维标待补
// 不垫数; 示例数须标示例, 真大脑未接线不冒充真数).
// Pure logic, no bindings, no real tracing. Facade NOT
// finished: facade_ready pinned strictly false — 未完成
// 不冒充. accepted=false, price=null, purchasable=false,
// sellable=0 hard gate
// until Commander acceptance. Not deployed.
export const SOURCE_TRACE_SECTION_IDS = [
  "original-source", "official-bite",
  "citation-chain", "timeline",
] as const;
export type SourceTraceSectionId =
  (typeof SOURCE_TRACE_SECTION_IDS)[number];

export const SOURCE_TRACE_SECTION_LABELS_ZH:
  Record<SourceTraceSectionId, string> = {
  "original-source": "原文出处",
  "official-bite": "官方咬合",
  "citation-chain": "引用链",
  "timeline": "时间线",
};

export const SOURCE_TRACE_LIMITS = {
  badge_count_min: 0, badge_count_max: 999,
  source_count_min: 0, source_count_max: 99999,
  verified_count_min: 0, verified_count_max: 99999,
  pending_count_min: 0, pending_count_max: 99999,
  citation_count_min: 0, citation_count_max: 999999,
  max_depth_min: 1, max_depth_max: 10,
  columns_min: 1, columns_max: 2,
} as const;

/** 数据来源只许 example: 真回溯未接线, real-brain 冒充拒. */
export const SOURCE_TRACE_DATA_SOURCE = "example";
/** 判定恒待补: 未官方咬合不冒充已下结论. */
export const SOURCE_TRACE_JUDGMENT = "pending";

export interface SourceTraceSectionEntry {
  id: string;
  label_zh: string;
  locked: boolean;
  badge_count: number;
}

export interface SourceTraceClaim {
  enabled: boolean;
  active_section: string;
  sections: SourceTraceSectionEntry[];
  data_source: string;
  example_data: boolean;
  show_example_label: boolean;
  show_timestamps: boolean;
  official_bite_required: boolean;
  judgment: string;
  source_count: number;
  verified_count: number;
  pending_count: number;
  citation_count: number;
  max_depth: number;
  columns: number;
  facade_ready: boolean;
  accepted: boolean;
  purchasable: boolean;
  price: number | null;
  sellable: 0;
}

export interface SourceTraceVerdict {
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
  "enabled", "active_section", "sections", "data_source",
  "example_data", "show_example_label", "show_timestamps",
  "official_bite_required", "judgment",
  "source_count", "verified_count", "pending_count",
  "citation_count", "max_depth", "columns",
  "facade_ready", "accepted", "purchasable", "price", "sellable",
]);
const ENTRY_KEYS = new Set(["id", "label_zh", "locked", "badge_count"]);

function isFiniteNumber(v: unknown): v is number {
  return typeof v === "number" && Number.isFinite(v);
}
function isIntIn(v: unknown, lo: number, hi: number): boolean {
  return isFiniteNumber(v) && Number.isInteger(v) && v >= lo && v <= hi;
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
  for (const s of Object.getOwnPropertySymbols(rec)) {
    defects.push(`${prefix}bad-key:${String(s)}`);
  }
}

/** 严格校验来源回溯声明. 精确键集 (多余/缺失/同形字含
 *  西里尔 т·ԁ/零宽/全角/Symbol 伪装键一律拒, 条目级同严);
 *  enabled/example_data/show_example_label/show_timestamps/
 *  official_bite_required/locked 严格 boolean; sections 恰
 *  四节顺序/中文标签钉死, badge_count 整数 0..999;
 *  active_section 四节白名单大小写敏感且不得为锁定节;
 *  data_source 恒 example (real-brain 未接线冒充真数拒);
 *  example_data/show_example_label 恒严格 true (示例藏标签
 *  冒充真数拒); official_bite_required 恒严格 true (无官方
 *  咬合冒充可下结论拒); judgment 恒 pending (未咬合冒充
 *  已判定拒); source/verified/pending 整数 0..99999 且
 *  verified+pending 恒等于 source (对不上拒), 关面时三计数
 *  恒 0; citation_count 整数 0..999999 且无来源不许有引用;
 *  max_depth 整数 1..10; columns 整数 1..2; 字符串数/NaN/
 *  Infinity/boolean/小数冒充数拒; facade_ready/accepted/
 *  purchasable 恒严格 false; price 恒 null; sellable 恒
 *  严格 0 (翻转/缺失具名拒). Fail-closed. */
export function validateSourceTraceClaim(
  input: unknown,
): SourceTraceVerdict {
  const defects: string[] = [];
  const done = (): SourceTraceVerdict => ({
    ok: defects.length === 0,
    facade_ready: false,
    sellable: 0,
    defects,
  });
  if (typeof input !== "object" || input === null || Array.isArray(input)) {
    defects.push("not-object");
    return done();
  }
  const rec = input as Record<string, unknown>;
  checkKeys(rec, ALLOWED_KEYS, defects, "");
  for (const k of ["enabled", "example_data", "show_example_label",
    "show_timestamps", "official_bite_required"]) {
    if (k in rec && typeof rec[k] !== "boolean") {
      defects.push(`${k.replaceAll("_", "-")}-not-boolean`);
    }
  }
  if ("data_source" in rec && rec.data_source !== SOURCE_TRACE_DATA_SOURCE) {
    defects.push("data-source-not-example");
  }
  if ("example_data" in rec && rec.example_data !== true) {
    defects.push("example-data-not-labelled");
  }
  if ("show_example_label" in rec && rec.show_example_label !== true) {
    defects.push("example-label-hidden");
  }
  if ("official_bite_required" in rec &&
      rec.official_bite_required !== true) {
    defects.push("official-bite-not-required");
  }
  if ("judgment" in rec && rec.judgment !== SOURCE_TRACE_JUDGMENT) {
    defects.push("judgment-not-pending");
  }
  const counts: Record<string, boolean> = {};
  for (const k of ["source_count", "verified_count", "pending_count",
    "citation_count"] as const) {
    if (k in rec) {
      counts[k] = isIntIn(rec[k],
        SOURCE_TRACE_LIMITS[`${k}_min`],
        SOURCE_TRACE_LIMITS[`${k}_max`]);
      if (!counts[k]) defects.push(`${k.replaceAll("_", "-")}-out-of-range`);
    }
  }
  if (counts.source_count && counts.verified_count &&
      counts.pending_count &&
      (rec.verified_count as number) + (rec.pending_count as number) !==
        rec.source_count) {
    defects.push("verified-plus-pending-mismatch");
  }
  if (counts.source_count && counts.citation_count &&
      rec.source_count === 0 && (rec.citation_count as number) > 0) {
    defects.push("citations-without-sources");
  }
  if (rec.enabled === false) {
    for (const k of ["source_count", "verified_count", "pending_count"]) {
      if (counts[k] && (rec[k] as number) > 0) {
        defects.push(`${k.replaceAll("_", "-")}-while-disabled`);
      }
    }
  }
  if ("max_depth" in rec &&
      !isIntIn(rec.max_depth,
        SOURCE_TRACE_LIMITS.max_depth_min,
        SOURCE_TRACE_LIMITS.max_depth_max)) {
    defects.push("max-depth-out-of-range");
  }
  if ("columns" in rec &&
      !isIntIn(rec.columns,
        SOURCE_TRACE_LIMITS.columns_min,
        SOURCE_TRACE_LIMITS.columns_max)) {
    defects.push("columns-out-of-range");
  }
  const activeKnown = typeof rec.active_section === "string" &&
    (SOURCE_TRACE_SECTION_IDS as readonly string[])
      .includes(rec.active_section);
  if ("active_section" in rec && !activeKnown) {
    defects.push("active-section-unknown");
  }
  if ("sections" in rec) {
    const sections = rec.sections;
    if (!Array.isArray(sections) ||
        sections.length !== SOURCE_TRACE_SECTION_IDS.length) {
      defects.push("sections-not-four");
    } else {
      sections.forEach((entry, i) => {
        const wantId = SOURCE_TRACE_SECTION_IDS[i];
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
            e.label_zh !== SOURCE_TRACE_SECTION_LABELS_ZH[wantId]) {
          defects.push(`entry-label-mismatch:${i}`);
        }
        if ("locked" in e && typeof e.locked !== "boolean") {
          defects.push(`locked-not-boolean:${i}`);
        }
        if (activeKnown && rec.active_section === wantId &&
            e.locked === true) {
          defects.push("active-section-locked");
        }
        if ("badge_count" in e &&
            !isIntIn(e.badge_count,
              SOURCE_TRACE_LIMITS.badge_count_min,
              SOURCE_TRACE_LIMITS.badge_count_max)) {
          defects.push(`badge-count-out-of-range:${i}`);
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
  return done();
}

/** 当前默认声明: 原文出处为当前节、前两节开放后两节灰锁,
 *  示例明标, 判定待补, 计数恒 0 起 (示例不冒充真数). */
export function currentSourceTraceClaim(): SourceTraceClaim {
  return {
    enabled: true,
    active_section: "original-source",
    sections: SOURCE_TRACE_SECTION_IDS.map((id, i) => ({
      id,
      label_zh: SOURCE_TRACE_SECTION_LABELS_ZH[id],
      locked: i >= 2,
      badge_count: 0,
    })),
    data_source: SOURCE_TRACE_DATA_SOURCE,
    example_data: true,
    show_example_label: true,
    show_timestamps: true,
    official_bite_required: true,
    judgment: SOURCE_TRACE_JUDGMENT,
    source_count: 0,
    verified_count: 0,
    pending_count: 0,
    citation_count: 0,
    max_depth: 3,
    columns: 1,
    facade_ready: false,
    accepted: false,
    purchasable: false,
    price: null,
    sellable: 0,
  };
}

/** 来源回溯布局: 合法且 enabled 时按列切分未锁定节 id 行
 *  (灰锁节不冒充可点); 不合法/disabled 返回空数组. */
export function sourceTraceLayout(claim: unknown): string[][] {
  if (!validateSourceTraceClaim(claim).ok) return [];
  const c = claim as SourceTraceClaim;
  if (!c.enabled) return [];
  const usable = c.sections.filter((s) => !s.locked);
  const rows: string[][] = [];
  for (let i = 0; i < usable.length; i += c.columns) {
    rows.push(usable.slice(i, i + c.columns).map((e) => e.id));
  }
  return rows;
}

/** 来源回溯摘要: 合法启用才出当前节/计数串 (恒带示例与
 *  待补字样, 空来源明标暂无), 非法/disabled 空串. */
export function sourceTraceSummary(claim: unknown): string {
  if (!validateSourceTraceClaim(claim).ok) return "";
  const c = claim as SourceTraceClaim;
  if (!c.enabled) return "";
  const label =
    SOURCE_TRACE_SECTION_LABELS_ZH[c.active_section as SourceTraceSectionId];
  const sources = c.source_count > 0
    ? `示例来源 ${c.source_count}（已咬合 ${c.verified_count} · ` +
      `待补 ${c.pending_count}）`
    : "暂无来源";
  return `来源回溯 · ${label} · ${sources} · 判定待补`;
}

/** 规划来源回溯: opts 精确键集严格校验, pending 自动重算
 *  (source-verified), reducedMotion 关面. 非法返回
 *  ok=false + reason, 不抛错, price 恒 null, sellable 恒 0. */
export function planCockpitSourceTrace(opts: {
  sourceCount?: number; verifiedCount?: number;
  citationCount?: number; maxDepth?: number;
  columns?: number; reducedMotion?: boolean;
} = {}) {
  const fail = (reason: string) =>
    ({ ok: false as const, reason, facade_ready: false as const,
      price: null, sellable: 0 as const });
  if (typeof opts !== "object" || opts === null || Array.isArray(opts)) {
    return fail("opts-not-object");
  }
  const allowed = new Set([
    "sourceCount", "verifiedCount", "citationCount",
    "maxDepth", "columns", "reducedMotion",
  ]);
  for (const k of Object.keys(opts)) {
    if (k.toLowerCase() !== foldKey(k) || !allowed.has(k)) {
      return fail(`bad-key:${k}`);
    }
  }
  if (opts.reducedMotion !== undefined &&
      typeof opts.reducedMotion !== "boolean") {
    return fail("reducedMotion-must-be-boolean");
  }
  const source = opts.sourceCount ?? 0;
  const verified = opts.verifiedCount ?? 0;
  const claim: SourceTraceClaim = {
    ...currentSourceTraceClaim(),
    enabled: !(opts.reducedMotion ?? false),
    source_count: source,
    verified_count: verified,
    pending_count: isFiniteNumber(source) && isFiniteNumber(verified)
      ? source - verified : 0,
    ...(opts.citationCount !== undefined
      ? { citation_count: opts.citationCount } : {}),
    ...(opts.maxDepth !== undefined ? { max_depth: opts.maxDepth } : {}),
    ...(opts.columns !== undefined ? { columns: opts.columns } : {}),
  };
  if (!claim.enabled) {
    claim.source_count = 0;
    claim.verified_count = 0;
    claim.pending_count = 0;
    claim.citation_count = 0;
  }
  const verdict = validateSourceTraceClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const,
    claim,
    layout: sourceTraceLayout(claim),
    facade_ready: false as const,
    accepted: false as const,
    price: null,
    purchasable: false,
    sellable: 0 as const,
    summary_zh: claim.enabled
      ? sourceTraceSummary(claim)
      : "来源回溯静止（减少动态）",
  };
}
