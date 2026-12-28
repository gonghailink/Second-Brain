// Cockpit citation entry core — 引用入口面 + 严格校验
// (来源回溯「引用链」节的入口面; 数字必带来源标签,
// 无标签即幻觉; 每条引用须可定位原文, 官方咬合才下
// 结论, 缺维标待补不垫数; 示例数须标示例, 真大脑未
// 接线不冒充真数). Pure logic, no bindings, no real
// citations. Facade NOT finished: facade_ready pinned
// strictly false — 未完成不冒充. accepted=false,
// price=null, purchasable=false, sellable=0 until Commander
// acceptance. Not deployed.
export const CITATION_ENTRY_SECTION_IDS = [
  "citation-list", "citation-detail",
  "locator", "export",
] as const;
export type CitationEntrySectionId =
  (typeof CITATION_ENTRY_SECTION_IDS)[number];

export const CITATION_ENTRY_SECTION_LABELS_ZH:
  Record<CitationEntrySectionId, string> = {
  "citation-list": "引用列表",
  "citation-detail": "引用详情",
  "locator": "原文定位",
  "export": "导出引用",
};

export const CITATION_STYLES = [
  "numeric", "author-date", "footnote",
] as const;
export type CitationStyle = (typeof CITATION_STYLES)[number];

export const CITATION_ENTRY_LIMITS = {
  badge_count_min: 0, badge_count_max: 999,
  citation_count_min: 0, citation_count_max: 999999,
  verified_count_min: 0, verified_count_max: 999999,
  pending_count_min: 0, pending_count_max: 999999,
  source_count_min: 0, source_count_max: 99999,
  max_citations_per_source_min: 1,
  max_citations_per_source_max: 100,
  columns_min: 1, columns_max: 2,
} as const;

/** 数据来源只许 example: 真引用未接线, real-brain 冒充拒. */
export const CITATION_ENTRY_DATA_SOURCE = "example";
/** 判定恒待补: 未官方咬合不冒充已下结论. */
export const CITATION_ENTRY_JUDGMENT = "pending";

export interface CitationEntrySectionEntry {
  id: string;
  label_zh: string;
  locked: boolean;
  badge_count: number;
}

export interface CitationEntryClaim {
  enabled: boolean;
  active_section: string;
  sections: CitationEntrySectionEntry[];
  data_source: string;
  example_data: boolean;
  show_example_label: boolean;
  show_locators: boolean;
  locator_required: boolean;
  official_bite_required: boolean;
  judgment: string;
  citation_style: string;
  citation_count: number;
  verified_count: number;
  pending_count: number;
  source_count: number;
  max_citations_per_source: number;
  columns: number;
  facade_ready: boolean;
  accepted: boolean;
  purchasable: boolean;
  price: number | null;
  sellable: 0;
}

export interface CitationEntryVerdict {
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
  "example_data", "show_example_label", "show_locators",
  "locator_required", "official_bite_required", "judgment",
  "citation_style", "citation_count", "verified_count",
  "pending_count", "source_count", "max_citations_per_source",
  "columns", "facade_ready", "accepted", "purchasable", "price",
  "sellable",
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

/** 严格校验引用入口声明. 精确键集 (多余/缺失/同形字含
 *  西里尔 т·ԁ/零宽/全角/Symbol 伪装键一律拒, 条目级同严);
 *  enabled/example_data/show_example_label/show_locators/
 *  locator_required/official_bite_required/locked 严格
 *  boolean; sections 恰四节顺序/中文标签钉死, badge_count
 *  整数 0..999, 导出引用恒灰锁; active_section 四节白名单
 *  大小写敏感且不得为锁定节; data_source 恒 example
 *  (real-brain 未接线冒充真数拒); example_data/
 *  show_example_label 恒严格 true (示例藏标签冒充真数拒);
 *  locator_required/official_bite_required 恒严格 true
 *  (无原文定位/无官方咬合冒充可下结论拒), 有引用时
 *  show_locators 恒 true (藏定位冒充已溯源拒); judgment
 *  恒 pending; citation_style 三值白名单大小写敏感;
 *  citation/verified/pending 整数 0..999999 且
 *  verified+pending 恒等于 citation (对不上拒);
 *  source_count 整数 0..99999, 有引用必有来源且来源不多于
 *  引用, 引用不超来源×每源上限; max_citations_per_source
 *  整数 1..100; columns 整数 1..2; 关面时四计数恒 0;
 *  字符串数/NaN/Infinity/boolean/小数冒充数拒;
 *  facade_ready/accepted/purchasable 恒严格 false;
 *  price 恒 null; sellable 恒严格 0 (翻转/缺失拒).
 *  Fail-closed, 不抛错. */
export function validateCitationEntryClaim(
  input: unknown,
): CitationEntryVerdict {
  const defects: string[] = [];
  const done = (): CitationEntryVerdict => ({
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
    "show_locators", "locator_required", "official_bite_required"]) {
    if (k in rec && typeof rec[k] !== "boolean") {
      defects.push(`${k.replaceAll("_", "-")}-not-boolean`);
    }
  }
  if ("data_source" in rec && rec.data_source !== CITATION_ENTRY_DATA_SOURCE) {
    defects.push("data-source-not-example");
  }
  if ("example_data" in rec && rec.example_data !== true) {
    defects.push("example-data-not-labelled");
  }
  if ("show_example_label" in rec && rec.show_example_label !== true) {
    defects.push("example-label-hidden");
  }
  if ("locator_required" in rec && rec.locator_required !== true) {
    defects.push("locator-not-required");
  }
  if ("official_bite_required" in rec &&
      rec.official_bite_required !== true) {
    defects.push("official-bite-not-required");
  }
  if ("judgment" in rec && rec.judgment !== CITATION_ENTRY_JUDGMENT) {
    defects.push("judgment-not-pending");
  }
  if ("citation_style" in rec &&
      !(CITATION_STYLES as readonly string[])
        .includes(rec.citation_style as string)) {
    defects.push("citation-style-unknown");
  }
  const counts: Record<string, boolean> = {};
  for (const k of ["citation_count", "verified_count", "pending_count",
    "source_count"] as const) {
    if (k in rec) {
      counts[k] = isIntIn(rec[k],
        CITATION_ENTRY_LIMITS[`${k}_min`],
        CITATION_ENTRY_LIMITS[`${k}_max`]);
      if (!counts[k]) defects.push(`${k.replaceAll("_", "-")}-out-of-range`);
    }
  }
  if (counts.citation_count && counts.verified_count &&
      counts.pending_count &&
      (rec.verified_count as number) + (rec.pending_count as number) !==
        rec.citation_count) {
    defects.push("verified-plus-pending-mismatch");
  }
  if (counts.citation_count && counts.source_count) {
    const citations = rec.citation_count as number;
    const sources = rec.source_count as number;
    if (citations > 0 && sources === 0) {
      defects.push("citations-without-sources");
    }
    if (sources > citations) {
      defects.push("sources-exceed-citations");
    }
    if (citations > 0 && rec.show_locators === false) {
      defects.push("locators-hidden-with-citations");
    }
  }
  const maxPerOk = "max_citations_per_source" in rec &&
    isIntIn(rec.max_citations_per_source,
      CITATION_ENTRY_LIMITS.max_citations_per_source_min,
      CITATION_ENTRY_LIMITS.max_citations_per_source_max);
  if ("max_citations_per_source" in rec && !maxPerOk) {
    defects.push("max-citations-per-source-out-of-range");
  }
  if (maxPerOk && counts.citation_count && counts.source_count &&
      (rec.citation_count as number) >
        (rec.source_count as number) *
          (rec.max_citations_per_source as number)) {
    defects.push("citations-exceed-per-source-cap");
  }
  if (rec.enabled === false) {
    for (const k of ["citation_count", "verified_count",
      "pending_count", "source_count"]) {
      if (counts[k] && (rec[k] as number) > 0) {
        defects.push(`${k.replaceAll("_", "-")}-while-disabled`);
      }
    }
  }
  if ("columns" in rec &&
      !isIntIn(rec.columns,
        CITATION_ENTRY_LIMITS.columns_min,
        CITATION_ENTRY_LIMITS.columns_max)) {
    defects.push("columns-out-of-range");
  }
  const activeKnown = typeof rec.active_section === "string" &&
    (CITATION_ENTRY_SECTION_IDS as readonly string[])
      .includes(rec.active_section);
  if ("active_section" in rec && !activeKnown) {
    defects.push("active-section-unknown");
  }
  if ("sections" in rec) {
    const sections = rec.sections;
    if (!Array.isArray(sections) ||
        sections.length !== CITATION_ENTRY_SECTION_IDS.length) {
      defects.push("sections-not-four");
    } else {
      sections.forEach((entry, i) => {
        const wantId = CITATION_ENTRY_SECTION_IDS[i];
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
            e.label_zh !== CITATION_ENTRY_SECTION_LABELS_ZH[wantId]) {
          defects.push(`entry-label-mismatch:${i}`);
        }
        if ("locked" in e && typeof e.locked !== "boolean") {
          defects.push(`locked-not-boolean:${i}`);
        }
        if (wantId === "export" && "locked" in e && e.locked !== true) {
          defects.push("export-not-locked");
        }
        if (activeKnown && rec.active_section === wantId &&
            e.locked === true) {
          defects.push("active-section-locked");
        }
        if ("badge_count" in e &&
            !isIntIn(e.badge_count,
              CITATION_ENTRY_LIMITS.badge_count_min,
              CITATION_ENTRY_LIMITS.badge_count_max)) {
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

/** 当前默认声明: 引用列表为当前节、前三节开放导出灰锁,
 *  示例明标, 判定待补, 计数恒 0 起 (示例不冒充真数). */
export function currentCitationEntryClaim(): CitationEntryClaim {
  return {
    enabled: true,
    active_section: "citation-list",
    sections: CITATION_ENTRY_SECTION_IDS.map((id) => ({
      id,
      label_zh: CITATION_ENTRY_SECTION_LABELS_ZH[id],
      locked: id === "export",
      badge_count: 0,
    })),
    data_source: CITATION_ENTRY_DATA_SOURCE,
    example_data: true,
    show_example_label: true,
    show_locators: true,
    locator_required: true,
    official_bite_required: true,
    judgment: CITATION_ENTRY_JUDGMENT,
    citation_style: "numeric",
    citation_count: 0,
    verified_count: 0,
    pending_count: 0,
    source_count: 0,
    max_citations_per_source: 10,
    columns: 1,
    facade_ready: false,
    accepted: false,
    purchasable: false,
    price: null,
    sellable: 0,
  };
}

/** 引用入口布局: 合法且 enabled 时按列切分未锁定节 id 行
 *  (灰锁导出不冒充可点); 不合法/disabled 返回空数组. */
export function citationEntryLayout(claim: unknown): string[][] {
  if (!validateCitationEntryClaim(claim).ok) return [];
  const c = claim as CitationEntryClaim;
  if (!c.enabled) return [];
  const usable = c.sections.filter((s) => !s.locked);
  const rows: string[][] = [];
  for (let i = 0; i < usable.length; i += c.columns) {
    rows.push(usable.slice(i, i + c.columns).map((e) => e.id));
  }
  return rows;
}

/** 引用入口摘要: 合法启用才出当前节/计数串 (恒带示例与
 *  待补字样, 空引用明标暂无), 非法/disabled 空串. */
export function citationEntrySummary(claim: unknown): string {
  if (!validateCitationEntryClaim(claim).ok) return "";
  const c = claim as CitationEntryClaim;
  if (!c.enabled) return "";
  const label = CITATION_ENTRY_SECTION_LABELS_ZH[
    c.active_section as CitationEntrySectionId];
  const citations = c.citation_count > 0
    ? `示例引用 ${c.citation_count}（来源 ${c.source_count} · ` +
      `已咬合 ${c.verified_count} · 待补 ${c.pending_count}）`
    : "暂无引用";
  return `引用入口 · ${label} · ${citations} · 判定待补`;
}

/** 规划引用入口: opts 精确键集严格校验, pending 自动重算
 *  (citation-verified), reducedMotion 关面清计数. 非法
 *  返回 ok=false + reason, 不抛错, price 恒 null,
 *  sellable 恒 0. */
export function planCockpitCitationEntry(opts: {
  citationCount?: number; verifiedCount?: number;
  sourceCount?: number; citationStyle?: string;
  maxCitationsPerSource?: number; columns?: number;
  reducedMotion?: boolean;
} = {}) {
  const fail = (reason: string) =>
    ({ ok: false as const, reason, facade_ready: false as const,
      price: null, sellable: 0 as const });
  if (typeof opts !== "object" || opts === null || Array.isArray(opts)) {
    return fail("opts-not-object");
  }
  const allowed = new Set([
    "citationCount", "verifiedCount", "sourceCount",
    "citationStyle", "maxCitationsPerSource", "columns",
    "reducedMotion",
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
  const citations = opts.citationCount ?? 0;
  const verified = opts.verifiedCount ?? 0;
  const claim: CitationEntryClaim = {
    ...currentCitationEntryClaim(),
    enabled: !(opts.reducedMotion ?? false),
    citation_count: citations,
    verified_count: verified,
    pending_count: isFiniteNumber(citations) && isFiniteNumber(verified)
      ? citations - verified : 0,
    ...(opts.sourceCount !== undefined
      ? { source_count: opts.sourceCount } : {}),
    ...(opts.citationStyle !== undefined
      ? { citation_style: opts.citationStyle } : {}),
    ...(opts.maxCitationsPerSource !== undefined
      ? { max_citations_per_source: opts.maxCitationsPerSource } : {}),
    ...(opts.columns !== undefined ? { columns: opts.columns } : {}),
  };
  if (!claim.enabled) {
    claim.citation_count = 0;
    claim.verified_count = 0;
    claim.pending_count = 0;
    claim.source_count = 0;
  }
  const verdict = validateCitationEntryClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const,
    claim,
    layout: citationEntryLayout(claim),
    facade_ready: false as const,
    accepted: false as const,
    price: null,
    purchasable: false,
    sellable: 0 as const,
    summary_zh: claim.enabled
      ? citationEntrySummary(claim)
      : "引用入口静止（减少动态）",
  };
}
