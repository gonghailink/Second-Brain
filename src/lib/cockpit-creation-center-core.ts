// Cockpit creation center core — 用户 AI 创作中心 + 严格校验
// (James 2026-12-23: 五中心开关式、会员决定能用什么; 文档创作给,
//  视频创作不搞——边缘搞视频不划算, 只许打开主流视频网站播放).
// Pure logic, no bindings. Facade is NOT finished: facade_ready
// pinned strictly false — 未完成不冒充. accepted=false, price=null,
// purchasable=false until Commander acceptance / James pricing.
// Not deployed.
export const CREATION_TOOL_IDS = [
  "document", "note", "spreadsheet", "presentation",
] as const;
export type CreationToolId = (typeof CREATION_TOOL_IDS)[number];

export const CREATION_TOOL_LABELS_ZH: Record<CreationToolId, string> = {
  "document": "文档创作",
  "note": "笔记创作",
  "spreadsheet": "表格创作",
  "presentation": "演示创作",
};

export const CREATION_TIERS = ["free", "entry", "mid", "high"] as const;
export type CreationTier = (typeof CREATION_TIERS)[number];

export const CREATION_CENTER_LIMITS = {
  badge_count_min: 0, badge_count_max: 999,
  columns_min: 1, columns_max: 4,
} as const;

export interface CreationToolEntry {
  id: string;
  label_zh: string;
  badge_count: number;
  locked: boolean;
  tier_required: string;
}

export interface CreationCenterClaim {
  enabled: boolean;
  active_tool: string;
  tools: CreationToolEntry[];
  columns: number;
  video_creation: boolean;
  video_playback: boolean;
  facade_ready: boolean;
  accepted: boolean;
  purchasable: boolean;
  price: number | null;
}

export interface CreationCenterVerdict {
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
  "enabled", "active_tool", "tools", "columns",
  "video_creation", "video_playback",
  "facade_ready", "accepted", "purchasable", "price",
]);
const ENTRY_KEYS = new Set([
  "id", "label_zh", "badge_count", "locked", "tier_required",
]);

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

/** 严格校验创作中心声明. 精确键集 (多余/缺失/同形字含西里尔
 *  т·ԁ U+0501/零宽/全角伪装键一律拒, 折叠查重, 条目级同严);
 *  enabled 严格 boolean; active_tool 四工具白名单且未锁定 (锁着的
 *  工具不冒充正在用); tools 恰四项顺序/中文标签钉死, badge_count
 *  整数 0..999, locked 严格 boolean, tier_required 四档白名单且
 *  locked 时不许 free (不冒充升级门); columns 整数 1..4;
 *  video_creation 恒严格 false (不搞视频创作, 声称开放拒),
 *  video_playback 严格 boolean (只许播放入口); 字符串数/NaN/
 *  Infinity/boolean/小数冒充数拒; facade_ready/accepted/
 *  purchasable 恒严格 false; price 恒 null. Fail-closed, 不抛错. */
export function validateCreationCenterClaim(
  input: unknown,
): CreationCenterVerdict {
  const defects: string[] = [];
  const done = (): CreationCenterVerdict => ({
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
  const activeKnown = "active_tool" in rec &&
    (CREATION_TOOL_IDS as readonly string[]).includes(
      rec.active_tool as string);
  if ("active_tool" in rec && !activeKnown) {
    defects.push("active-tool-not-allowed");
  }
  if ("columns" in rec) {
    const v = rec.columns;
    if (!isFiniteNumber(v) || !Number.isInteger(v) ||
        v < CREATION_CENTER_LIMITS.columns_min ||
        v > CREATION_CENTER_LIMITS.columns_max) {
      defects.push("columns-out-of-range");
    }
  }
  if ("video_creation" in rec && rec.video_creation !== false) {
    defects.push("video-creation-claimed-open");
  }
  if ("video_playback" in rec && typeof rec.video_playback !== "boolean") {
    defects.push("video-playback-not-boolean");
  }
  if ("tools" in rec) {
    const tools = rec.tools;
    if (!Array.isArray(tools) || tools.length !== CREATION_TOOL_IDS.length) {
      defects.push("tools-not-four");
    } else {
      tools.forEach((entry, i) => {
        const wantId = CREATION_TOOL_IDS[i];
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
            e.label_zh !== CREATION_TOOL_LABELS_ZH[wantId]) {
          defects.push(`entry-label-mismatch:${i}`);
        }
        if ("badge_count" in e) {
          const v = e.badge_count;
          if (!isFiniteNumber(v) || !Number.isInteger(v) ||
              v < CREATION_CENTER_LIMITS.badge_count_min ||
              v > CREATION_CENTER_LIMITS.badge_count_max) {
            defects.push(`badge-count-out-of-range:${i}`);
          }
        }
        if ("locked" in e && typeof e.locked !== "boolean") {
          defects.push(`locked-not-boolean:${i}`);
        }
        if ("tier_required" in e &&
            !(CREATION_TIERS as readonly string[]).includes(
              e.tier_required as string)) {
          defects.push(`tier-not-allowed:${i}`);
        }
        if (e.locked === true && e.tier_required === "free") {
          defects.push(`locked-free-tier:${i}`);
        }
        if (activeKnown && e.id === rec.active_tool && e.locked === true) {
          defects.push("active-tool-locked");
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

/** 当前默认声明: 文档/笔记免费开放, 表格/演示会员锁定, 文档为
 *  当前, 两列; 视频创作恒关、只留播放入口. 示例徽章恒 0 起,
 *  不冒充真数. */
export function currentCreationCenterClaim(): CreationCenterClaim {
  const tiers: CreationTier[] = ["free", "free", "entry", "mid"];
  return {
    enabled: true,
    active_tool: "document",
    tools: CREATION_TOOL_IDS.map((id, i) => ({
      id,
      label_zh: CREATION_TOOL_LABELS_ZH[id],
      badge_count: 0,
      locked: tiers[i] !== "free",
      tier_required: tiers[i],
    })),
    columns: 2,
    video_creation: false,
    video_playback: true,
    facade_ready: false,
    accepted: false,
    purchasable: false,
    price: null,
  };
}

/** 创作中心布局: 合法且 enabled 时按列切分工具 id 行; 不合法/
 *  disabled 返回空数组 fail-closed. */
export function creationCenterLayout(claim: unknown): string[][] {
  if (!validateCreationCenterClaim(claim).ok) return [];
  const c = claim as CreationCenterClaim;
  if (!c.enabled) return [];
  const rows: string[][] = [];
  for (let i = 0; i < c.tools.length; i += c.columns) {
    rows.push(c.tools.slice(i, i + c.columns).map((e) => e.id));
  }
  return rows;
}

/** 创作中心摘要: 合法启用才出摘要串 (明标无视频创作), 非法/
 *  disabled 返空串. */
export function creationCenterSummary(claim: unknown): string {
  if (!validateCreationCenterClaim(claim).ok) return "";
  const c = claim as CreationCenterClaim;
  if (!c.enabled) return "";
  const open = c.tools.filter((e) => !e.locked).length;
  return `创作中心 · 当前${CREATION_TOOL_LABELS_ZH[c.active_tool as CreationToolId]} · 开放${open}/4 · 无视频创作`;
}

/** 规划创作中心: opts 精确键集严格校验 (camelCase 合法, 同形字
 *  键仍挡), reducedMotion 关面. 非法返回 ok=false + reason,
 *  不抛错, price 恒 null. */
export function planCockpitCreationCenter(opts: {
  activeTool?: string; columns?: number; reducedMotion?: boolean;
} = {}) {
  const fail = (reason: string) =>
    ({ ok: false as const, reason, facade_ready: false as const, price: null });
  if (typeof opts !== "object" || opts === null || Array.isArray(opts)) {
    return fail("opts-not-object");
  }
  const allowed = new Set(["activeTool", "columns", "reducedMotion"]);
  for (const k of Object.keys(opts)) {
    if (k.toLowerCase() !== foldKey(k) || !allowed.has(k)) {
      return fail(`bad-key:${k}`);
    }
  }
  if (opts.reducedMotion !== undefined &&
      typeof opts.reducedMotion !== "boolean") {
    return fail("reducedMotion-must-be-boolean");
  }
  const claim: CreationCenterClaim = {
    ...currentCreationCenterClaim(),
    enabled: !(opts.reducedMotion ?? false),
    ...(opts.activeTool !== undefined
      ? { active_tool: opts.activeTool } : {}),
    ...(opts.columns !== undefined ? { columns: opts.columns } : {}),
  };
  const verdict = validateCreationCenterClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const,
    claim,
    layout: creationCenterLayout(claim),
    summary_zh: claim.enabled
      ? creationCenterSummary(claim)
      : "创作中心静止（减少动态）",
    facade_ready: false as const,
    accepted: false as const,
    price: null,
    purchasable: false,
  };
}
