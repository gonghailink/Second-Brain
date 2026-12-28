// Cockpit data tools core — 左栏「数据工具」分类面板 + 严格校验
// (James 2026-12-23 奢侈又强大; 2026-12-24 最新桌面/手机界面:
// 左栏六分类之一为数据工具, 手机分类两列; 会员锁定灰锁口径:
// 基础免费/高级默认关, 未开卖不冒充). Pure logic, no bindings.
// Facade is NOT finished: facade_ready pinned strictly false, any
// claim otherwise rejected — 未完成不冒充. accepted=false,
// price=null, purchasable=false until Commander acceptance /
// James pricing. Not deployed.
export const DATA_TOOL_IDS = [
  "chart-data", "semantic-search", "collection-sources",
  "knowledge-graph", "data-export", "api-access",
] as const;
export type DataToolId = (typeof DATA_TOOL_IDS)[number];

export const DATA_TOOL_LABELS_ZH: Record<DataToolId, string> = {
  "chart-data": "图表数据",
  "semantic-search": "语义搜索",
  "collection-sources": "采集源",
  "knowledge-graph": "知识图谱",
  "data-export": "数据导出",
  "api-access": "数据接口",
};

export const DATA_TOOL_TIERS = ["free", "entry", "mid", "high"] as const;
export type DataToolTier = (typeof DATA_TOOL_TIERS)[number];

export const DATA_TOOLS_LIMITS = {
  badge_count_min: 0, badge_count_max: 999,
  columns_min: 1, columns_max: 2,
} as const;

export interface DataToolEntry {
  id: string;
  label_zh: string;
  badge_count: number;
  locked: boolean;
  tier_required: string;
}

export interface DataToolsClaim {
  enabled: boolean;
  active_tool: string;
  tools: DataToolEntry[];
  columns: number;
  show_locked: boolean;
  facade_ready: boolean;
  accepted: boolean;
  purchasable: boolean;
  price: number | null;
  sellable: 0;
}

export interface DataToolsVerdict {
  ok: boolean;
  sellable: 0;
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
  "enabled", "active_tool", "tools", "columns", "show_locked",
  "facade_ready", "accepted", "purchasable", "price", "sellable",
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

/** 严格校验一份数据工具声明. 精确键集 (多余/缺失/同形字含西里尔
 *  т·ԁ/零宽/全角伪装键一律拒, 条目级同严); enabled/show_locked
 *  严格 boolean; active_tool 须在六工具白名单且未锁定 (锁着的工具
 *  不冒充正在用); tools 恰六项且顺序/中文标签钉死, badge_count
 *  整数 0..999, locked 严格 boolean, tier_required 四档白名单且
 *  locked 时不许 free (不冒充升级门); columns 整数 1..2 (桌面
 *  一列/手机两列); 字符串数/NaN/Infinity/boolean 冒充数一律拒;
 *  facade_ready/accepted/purchasable 恒严格 false; price 恒 null.
 *  Fail-closed, 不抛错. */
export function validateDataToolsClaim(input: unknown): DataToolsVerdict {
  const defects: string[] = [];
  const done = (): DataToolsVerdict => ({
    ok: defects.length === 0,
    sellable: 0,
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
  if ("show_locked" in rec && typeof rec.show_locked !== "boolean") {
    defects.push("show-locked-not-boolean");
  }
  if ("active_tool" in rec &&
      !(DATA_TOOL_IDS as readonly string[]).includes(
        rec.active_tool as string)) {
    defects.push("active-tool-not-allowed");
  }
  if ("columns" in rec) {
    const v = rec.columns;
    if (!isFiniteNumber(v) || !Number.isInteger(v) ||
        v < DATA_TOOLS_LIMITS.columns_min ||
        v > DATA_TOOLS_LIMITS.columns_max) {
      defects.push("columns-out-of-range");
    }
  }
  if ("tools" in rec) {
    const tools = rec.tools;
    if (!Array.isArray(tools) || tools.length !== DATA_TOOL_IDS.length) {
      defects.push("tools-not-six");
    } else {
      tools.forEach((entry, i) => {
        const wantId = DATA_TOOL_IDS[i];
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
        if ("label_zh" in e && e.label_zh !== DATA_TOOL_LABELS_ZH[wantId]) {
          defects.push(`entry-label-mismatch:${i}`);
        }
        if ("badge_count" in e) {
          const v = e.badge_count;
          if (!isFiniteNumber(v) || !Number.isInteger(v) ||
              v < DATA_TOOLS_LIMITS.badge_count_min ||
              v > DATA_TOOLS_LIMITS.badge_count_max) {
            defects.push(`badge-count-out-of-range:${i}`);
          }
        }
        if ("locked" in e && typeof e.locked !== "boolean") {
          defects.push(`locked-not-boolean:${i}`);
        }
        if ("tier_required" in e &&
            !(DATA_TOOL_TIERS as readonly string[]).includes(
              e.tier_required as string)) {
          defects.push(`tier-not-allowed:${i}`);
        }
        if (e.locked === true && e.tier_required === "free") {
          defects.push(`locked-free-tier:${i}`);
        }
        if (e.id === rec.active_tool && e.locked === true) {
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
  if ("sellable" in rec && rec.sellable !== 0) {
    defects.push("sellable-claimed");
  }
  return done();
}

/** 当前实盘默认声明: 六工具无徽章、桌面一列; 前两件免费开放,
 *  后四件会员锁定灰锁 (基础免费/高级默认关), 示例不冒充真数. */
export function currentDataToolsClaim(): DataToolsClaim {
  const tiers: DataToolTier[] = [
    "free", "free", "entry", "mid", "mid", "high",
  ];
  return {
    enabled: true,
    active_tool: "chart-data",
    tools: DATA_TOOL_IDS.map((id, i) => ({
      id,
      label_zh: DATA_TOOL_LABELS_ZH[id],
      badge_count: 0,
      locked: tiers[i] !== "free",
      tier_required: tiers[i],
    })),
    columns: 1,
    show_locked: true,
    facade_ready: false,
    accepted: false,
    purchasable: false,
    price: null,
    sellable: 0,
  };
}

/** 工具布局: 合法且 enabled 时返回按列切分的可见工具 id 行
 *  (show_locked=false 时滤掉锁定工具); 不合法或 disabled 返回
 *  空数组 fail-closed, 不假装有工具可用. */
export function dataToolsLayout(claim: unknown): string[][] {
  if (!validateDataToolsClaim(claim).ok) return [];
  const c = claim as DataToolsClaim;
  if (!c.enabled) return [];
  const visible = c.tools.filter((t) => c.show_locked || !t.locked);
  const rows: string[][] = [];
  for (let i = 0; i < visible.length; i += c.columns) {
    rows.push(visible.slice(i, i + c.columns).map((t) => t.id));
  }
  return rows;
}

/** 规划数据工具面板: opts 精确键集严格校验, reducedMotion 关面板.
 *  非法输入返回 ok=false + reason, 不抛错, price 恒 null. */
export function planCockpitDataTools(opts: {
  activeTool?: string; columns?: number; reducedMotion?: boolean;
} = {}) {
  const fail = (reason: string) =>
    ({ ok: false as const, reason, facade_ready: false as const, price: null, sellable: 0 as const });
  if (typeof opts !== "object" || opts === null || Array.isArray(opts)) {
    return fail("opts-not-object");
  }
  const allowed = new Set(["activeTool", "columns", "reducedMotion"]);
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
  const claim: DataToolsClaim = {
    ...currentDataToolsClaim(),
    enabled: !(opts.reducedMotion ?? false),
    ...(opts.activeTool !== undefined
      ? { active_tool: opts.activeTool } : {}),
    ...(opts.columns !== undefined ? { columns: opts.columns } : {}),
  };
  const verdict = validateDataToolsClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const,
    claim,
    layout: dataToolsLayout(claim),
    facade_ready: false as const,
    accepted: false as const,
    price: null,
    purchasable: false,
    sellable: 0 as const,
    summary_zh: claim.enabled
      ? `数据工具六件 · 当前${DATA_TOOL_LABELS_ZH[claim.active_tool as DataToolId]} · ${claim.columns}列`
      : "数据工具静止（减少动态）",
  };
}
