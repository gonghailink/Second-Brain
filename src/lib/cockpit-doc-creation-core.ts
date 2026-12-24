// Cockpit doc creation core — 文档创作面 + 严格校验
// (James 2026-12-23: 可给用户各种文档创作功能, 归创作中心;
//  不搞视频创作——边缘搞视频不划算, 只许打开主流视频网站播放;
//  五中心开关式、会员决定能用什么, 基础免费高级默认关).
// Pure logic, no bindings. Facade is NOT finished: facade_ready
// pinned strictly false — 未完成不冒充. accepted=false, price=null,
// purchasable=false until Commander acceptance / James pricing.
// Example counts default 0, 示例数不冒充真数. Not deployed.
export const DOC_FORMAT_IDS = [
  "markdown", "rich-text", "plain-text", "pdf-export",
] as const;
export type DocFormatId = (typeof DOC_FORMAT_IDS)[number];

export const DOC_FORMAT_LABELS_ZH: Record<DocFormatId, string> = {
  "markdown": "Markdown文档",
  "rich-text": "富文本",
  "plain-text": "纯文本",
  "pdf-export": "PDF导出",
};

export const DOC_CREATION_TIERS = ["free", "entry", "mid", "high"] as const;

export const DOC_CREATION_LIMITS = {
  badge_count_min: 0, badge_count_max: 999,
  columns_min: 1, columns_max: 2,
  document_count_min: 0, document_count_max: 99999,
  draft_count_min: 0, draft_count_max: 9999,
  word_count_min: 0, word_count_max: 9999999,
  autosave_interval_s_min: 5, autosave_interval_s_max: 300,
} as const;

export interface DocFormatEntry {
  id: string;
  label_zh: string;
  badge_count: number;
  locked: boolean;
  tier_required: string;
}

export interface DocCreationClaim {
  enabled: boolean;
  show_locked: boolean;
  active_format: string;
  formats: DocFormatEntry[];
  columns: number;
  document_count: number;
  draft_count: number;
  word_count: number;
  autosave: boolean;
  autosave_interval_s: number;
  video_creation: boolean;
  video_playback: boolean;
  facade_ready: boolean;
  accepted: boolean;
  purchasable: boolean;
  price: number | null;
}

export interface DocCreationVerdict {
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
  "enabled", "show_locked", "active_format", "formats", "columns",
  "document_count", "draft_count", "word_count",
  "autosave", "autosave_interval_s",
  "video_creation", "video_playback",
  "facade_ready", "accepted", "purchasable", "price",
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

/** 严格校验文档创作声明. 精确键集 (多余/缺失/同形字含西里尔
 *  т·ԁ U+0501/零宽/全角伪装键一律拒, 折叠查重, 条目级同严);
 *  enabled/show_locked/autosave/locked 严格 boolean;
 *  formats 恰四格式顺序与中文标签钉死
 *  (Markdown文档/富文本/纯文本/PDF导出);
 *  active_format 白名单且未锁定 (锁着的格式不冒充正在写);
 *  tier_required 四档白名单, locked 时不许 free (不冒充升级门);
 *  columns 整数 1..2, badge_count 0..999,
 *  document_count 0..99999, draft_count 0..9999 且不超过文档数,
 *  word_count 0..9999999, 无文档不许有字数;
 *  autosave_interval_s 整数 5..300 (自动保存间隔不冒充实时);
 *  video_creation 恒严格 false (不搞视频创作, 声称开放拒),
 *  video_playback 严格 boolean (只许播放入口);
 *  字符串数/NaN/Infinity/boolean/小数冒充数拒;
 *  facade_ready/accepted/purchasable 恒严格 false, price 恒 null.
 *  Fail-closed, 不抛错. */
export function validateDocCreationClaim(
  input: unknown,
): DocCreationVerdict {
  const defects: string[] = [];
  const done = (): DocCreationVerdict => ({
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
  for (const k of ["enabled", "show_locked", "autosave"]) {
    if (k in rec && typeof rec[k] !== "boolean") {
      defects.push(`${k}-not-boolean`);
    }
  }
  if ("video_creation" in rec && rec.video_creation !== false) {
    defects.push("video-creation-claimed-open");
  }
  if ("video_playback" in rec && typeof rec.video_playback !== "boolean") {
    defects.push("video-playback-not-boolean");
  }
  if ("active_format" in rec &&
      !(DOC_FORMAT_IDS as readonly string[]).includes(
        rec.active_format as string)) {
    defects.push("active-format-not-allowed");
  }
  const intFields: Array<[string, number, number]> = [
    ["columns", DOC_CREATION_LIMITS.columns_min,
      DOC_CREATION_LIMITS.columns_max],
    ["document_count", DOC_CREATION_LIMITS.document_count_min,
      DOC_CREATION_LIMITS.document_count_max],
    ["draft_count", DOC_CREATION_LIMITS.draft_count_min,
      DOC_CREATION_LIMITS.draft_count_max],
    ["word_count", DOC_CREATION_LIMITS.word_count_min,
      DOC_CREATION_LIMITS.word_count_max],
    ["autosave_interval_s", DOC_CREATION_LIMITS.autosave_interval_s_min,
      DOC_CREATION_LIMITS.autosave_interval_s_max],
  ];
  for (const [k, min, max] of intFields) {
    if (k in rec && !isIntIn(rec[k], min, max)) {
      defects.push(`${k.replaceAll("_", "-")}-out-of-range`);
    }
  }
  if (isIntIn(rec.document_count, 0,
        DOC_CREATION_LIMITS.document_count_max) &&
      isIntIn(rec.draft_count, 0, DOC_CREATION_LIMITS.draft_count_max) &&
      (rec.draft_count as number) > (rec.document_count as number)) {
    defects.push("drafts-exceed-documents");
  }
  if (isIntIn(rec.document_count, 0,
        DOC_CREATION_LIMITS.document_count_max) &&
      isIntIn(rec.word_count, 0, DOC_CREATION_LIMITS.word_count_max) &&
      rec.document_count === 0 && (rec.word_count as number) > 0) {
    defects.push("words-without-documents");
  }
  if ("formats" in rec) {
    const formats = rec.formats;
    if (!Array.isArray(formats) ||
        formats.length !== DOC_FORMAT_IDS.length) {
      defects.push("formats-not-four");
    } else {
      formats.forEach((entry, i) => {
        const wantId = DOC_FORMAT_IDS[i];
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
            e.label_zh !== DOC_FORMAT_LABELS_ZH[wantId]) {
          defects.push(`entry-label-mismatch:${i}`);
        }
        if ("badge_count" in e && !isIntIn(
            e.badge_count, DOC_CREATION_LIMITS.badge_count_min,
            DOC_CREATION_LIMITS.badge_count_max)) {
          defects.push(`badge-count-out-of-range:${i}`);
        }
        if ("locked" in e && typeof e.locked !== "boolean") {
          defects.push(`locked-not-boolean:${i}`);
        }
        if ("tier_required" in e &&
            !(DOC_CREATION_TIERS as readonly string[]).includes(
              e.tier_required as string)) {
          defects.push(`tier-not-allowed:${i}`);
        }
        if (e.locked === true && e.tier_required === "free") {
          defects.push(`locked-free-tier:${i}`);
        }
        if (rec.active_format === wantId && e.locked === true) {
          defects.push("active-format-locked");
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

/** 当前默认声明: Markdown/富文本/纯文本免费开放, PDF导出会员
 *  锁定灰锁展示; 计数恒 0 占位, 示例数不冒充真数;
 *  视频创作恒关, 只留播放入口. */
export function currentDocCreationClaim(): DocCreationClaim {
  const tiers = ["free", "free", "free", "entry"];
  return {
    enabled: true,
    show_locked: true,
    active_format: "markdown",
    formats: DOC_FORMAT_IDS.map((id, i) => ({
      id,
      label_zh: DOC_FORMAT_LABELS_ZH[id],
      badge_count: 0,
      locked: i >= 3,
      tier_required: tiers[i],
    })),
    columns: 1,
    document_count: 0,
    draft_count: 0,
    word_count: 0,
    autosave: true,
    autosave_interval_s: 30,
    video_creation: false,
    video_playback: true,
    facade_ready: false,
    accepted: false,
    purchasable: false,
    price: null,
  };
}

/** 文档创作布局: 合法且 enabled 时按列切分格式 id 行;
 *  show_locked=false 时滤掉锁定格式; 不合法/disabled 返回空数组. */
export function docCreationLayout(claim: unknown): string[][] {
  if (!validateDocCreationClaim(claim).ok) return [];
  const c = claim as DocCreationClaim;
  if (!c.enabled) return [];
  const visible = c.formats.filter((e) => c.show_locked || !e.locked);
  const rows: string[][] = [];
  for (let i = 0; i < visible.length; i += c.columns) {
    rows.push(visible.slice(i, i + c.columns).map((e) => e.id));
  }
  return rows;
}

/** 文档创作摘要: 合法启用才出计数串, 空文档明标暂无;
 *  非法/disabled 返回空串 fail-closed. */
export function docCreationSummary(claim: unknown): string {
  if (!validateDocCreationClaim(claim).ok) return "";
  const c = claim as DocCreationClaim;
  if (!c.enabled) return "";
  if (c.document_count === 0) return "文档创作 · 暂无文档";
  return `文档创作 · ${c.document_count}篇 · ${c.draft_count}篇草稿 · ${c.word_count}字`;
}

/** 规划文档创作: opts 精确键集严格校验 (camelCase 合法、同形字键
 *  仍挡), reducedMotion 关面. 非法返回 ok=false + reason, 不抛错,
 *  price 恒 null, purchasable 恒 false. */
export function planCockpitDocCreation(opts: {
  activeFormat?: string; columns?: number; reducedMotion?: boolean;
} = {}) {
  const fail = (reason: string) =>
    ({ ok: false as const, reason, facade_ready: false as const, price: null });
  if (typeof opts !== "object" || opts === null || Array.isArray(opts)) {
    return fail("opts-not-object");
  }
  const allowed = new Set(["activeFormat", "columns", "reducedMotion"]);
  for (const k of Object.keys(opts)) {
    if (k.toLowerCase() !== foldKey(k) || !allowed.has(k)) {
      return fail(`bad-key:${k}`);
    }
  }
  if (opts.reducedMotion !== undefined &&
      typeof opts.reducedMotion !== "boolean") {
    return fail("reducedMotion-must-be-boolean");
  }
  const claim: DocCreationClaim = {
    ...currentDocCreationClaim(),
    enabled: !(opts.reducedMotion ?? false),
    ...(opts.activeFormat !== undefined
      ? { active_format: opts.activeFormat } : {}),
    ...(opts.columns !== undefined ? { columns: opts.columns } : {}),
  };
  const verdict = validateDocCreationClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const,
    claim,
    layout: docCreationLayout(claim),
    facade_ready: false as const,
    accepted: false as const,
    price: null,
    purchasable: false,
    summary_zh: claim.enabled
      ? `文档创作 · 当前${DOC_FORMAT_LABELS_ZH[claim.active_format as DocFormatId]} · ${claim.columns}列`
      : "文档创作静止（减少动态）",
  };
}
