// Cockpit AI center core — 用户 AI 中心 + 严格校验 (James
// 2026-12-23: 驾驶舱用户的 AI 搞技能/数据/创作/任务/会员五中心,
// 开关式、会员决定能用什么, 基础免费高级默认关, 增加用户粘性;
// 本核管 AI 中心总面: 对话/记忆/技能/任务/创作五节入口与智能体
// 在线计数占位, 示例数不冒充真数). Pure logic, no bindings.
// Facade is NOT finished: facade_ready pinned strictly false —
// 未完成不冒充. accepted=false, price=null, purchasable=false
// until Commander acceptance / James pricing. Not deployed.
export const AI_CENTER_SECTION_IDS = [
  "chat", "memory", "skill", "task", "creation",
] as const;
export type AiCenterSectionId = (typeof AI_CENTER_SECTION_IDS)[number];

export const AI_CENTER_SECTION_LABELS_ZH: Record<AiCenterSectionId, string> = {
  "chat": "对话",
  "memory": "记忆",
  "skill": "技能",
  "task": "任务",
  "creation": "创作",
};

export const AI_CENTER_LIMITS = {
  agent_count_min: 0, agent_count_max: 999,
  badge_count_min: 0, badge_count_max: 999,
  columns_min: 1, columns_max: 5,
} as const;

export interface AiCenterSectionEntry {
  id: string;
  label_zh: string;
  badge_count: number;
  locked: boolean;
}

export interface AiCenterClaim {
  enabled: boolean;
  active_section: string;
  sections: AiCenterSectionEntry[];
  agent_count: number;
  online_count: number;
  busy_count: number;
  active_agent_id: string | null;
  show_avatars: boolean;
  advanced_enabled: boolean;
  columns: number;
  facade_ready: boolean;
  accepted: boolean;
  purchasable: boolean;
  price: number | null;
}

export interface AiCenterVerdict {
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
  "enabled", "active_section", "sections", "agent_count",
  "online_count", "busy_count", "active_agent_id", "show_avatars",
  "advanced_enabled", "columns", "facade_ready", "accepted",
  "purchasable", "price",
]);
const ENTRY_KEYS = new Set(["id", "label_zh", "badge_count", "locked"]);
const AGENT_ID_RE = /^[a-z][a-z0-9-]{0,63}$/;

function isPlainObject(v: unknown): v is Record<string, unknown> {
  if (typeof v !== "object" || v === null || Array.isArray(v)) return false;
  const proto = Object.getPrototypeOf(v);
  return proto === Object.prototype || proto === null;
}

function isIntIn(v: unknown, min: number, max: number): v is number {
  return typeof v === "number" && Number.isFinite(v) &&
    Number.isInteger(v) && v >= min && v <= max;
}

function checkKeys(
  rec: Record<string, unknown>,
  allowed: Set<string>,
  defects: string[],
  prefix: string,
): void {
  if (Object.getOwnPropertySymbols(rec).length > 0) {
    defects.push(`${prefix}symbol-key`);
  }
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

/** 严格校验 AI 中心声明. 精确键集 (多余/缺失/同形字含西里尔
 *  т·ԁ U+0501/零宽/全角伪装键/Symbol 幽灵键一律拒, 折叠查重);
 *  enabled/show_avatars/advanced_enabled 严格 boolean, 高级恒关
 *  (基础免费高级默认关, 未开卖不冒充已开通); active_section 五节
 *  白名单大小写敏感且不得为锁定节; sections 恰五节顺序/中文标签
 *  钉死, 条目精确键集, badge_count 整数 0..999, locked 严格
 *  boolean; agent/online/busy 整数 0..999 且 busy≤online≤agent
 *  (字符串数/NaN/Infinity/boolean/小数冒充拒); active_agent_id
 *  恒 null 或小写模式 id, 无智能体/未启用时恒 null; columns 整数
 *  1..5; facade_ready/accepted/purchasable 恒严格 false, price 恒
 *  null. Fail-closed, 不抛错. */
export function validateAiCenterClaim(input: unknown): AiCenterVerdict {
  const defects: string[] = [];
  const done = (): AiCenterVerdict => ({
    ok: defects.length === 0,
    facade_ready: false,
    defects,
  });
  if (!isPlainObject(input)) {
    defects.push("not-object");
    return done();
  }
  const rec = input;
  checkKeys(rec, ALLOWED_KEYS, defects, "");
  for (const k of ["enabled", "show_avatars"] as const) {
    if (k in rec && typeof rec[k] !== "boolean") {
      defects.push(`${k}-not-boolean`);
    }
  }
  if ("advanced_enabled" in rec && rec.advanced_enabled !== false) {
    defects.push("advanced-claimed-enabled");
  }
  const activeSectionOk = "active_section" in rec &&
    (AI_CENTER_SECTION_IDS as readonly string[]).includes(
      rec.active_section as string);
  if ("active_section" in rec && !activeSectionOk) {
    defects.push("active-section-not-allowed");
  }
  if ("columns" in rec && !isIntIn(
    rec.columns, AI_CENTER_LIMITS.columns_min,
    AI_CENTER_LIMITS.columns_max)) {
    defects.push("columns-out-of-range");
  }
  const counts: Record<string, number> = {};
  for (const k of ["agent_count", "online_count", "busy_count"] as const) {
    if (k in rec) {
      if (!isIntIn(rec[k], AI_CENTER_LIMITS.agent_count_min,
        AI_CENTER_LIMITS.agent_count_max)) {
        defects.push(`${k}-out-of-range`);
      } else {
        counts[k] = rec[k] as number;
      }
    }
  }
  if (counts.online_count !== undefined &&
      counts.agent_count !== undefined &&
      counts.online_count > counts.agent_count) {
    defects.push("online-exceeds-agent");
  }
  if (counts.busy_count !== undefined &&
      counts.online_count !== undefined &&
      counts.busy_count > counts.online_count) {
    defects.push("busy-exceeds-online");
  }
  if ("active_agent_id" in rec) {
    const v = rec.active_agent_id;
    if (v !== null && !(typeof v === "string" && AGENT_ID_RE.test(v))) {
      defects.push("active-agent-id-invalid");
    } else if (v !== null &&
        (counts.agent_count === 0 || rec.enabled === false)) {
      defects.push("active-agent-without-agent");
    }
  }
  if ("sections" in rec) {
    const sections = rec.sections;
    if (!Array.isArray(sections) ||
        sections.length !== AI_CENTER_SECTION_IDS.length) {
      defects.push("sections-not-five");
    } else {
      sections.forEach((entry, i) => {
        const wantId = AI_CENTER_SECTION_IDS[i];
        if (!isPlainObject(entry)) {
          defects.push(`entry-not-object:${i}`);
          return;
        }
        checkKeys(entry, ENTRY_KEYS, defects, `entry${i}-`);
        if ("id" in entry && entry.id !== wantId) {
          defects.push(`entry-id-mismatch:${i}`);
        }
        if ("label_zh" in entry &&
            entry.label_zh !== AI_CENTER_SECTION_LABELS_ZH[wantId]) {
          defects.push(`entry-label-mismatch:${i}`);
        }
        if ("badge_count" in entry && !isIntIn(
          entry.badge_count, AI_CENTER_LIMITS.badge_count_min,
          AI_CENTER_LIMITS.badge_count_max)) {
          defects.push(`badge-count-out-of-range:${i}`);
        }
        if ("locked" in entry && typeof entry.locked !== "boolean") {
          defects.push(`locked-not-boolean:${i}`);
        }
        if (activeSectionOk && rec.active_section === wantId &&
            entry.locked === true) {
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
  return done();
}

/** 当前默认声明: 五节无徽章未锁定、对话为当前节、无智能体占位
 *  (示例数不冒充真数, 计数恒 0 起)、高级关、一列. */
export function currentAiCenterClaim(): AiCenterClaim {
  return {
    enabled: true,
    active_section: "chat",
    sections: AI_CENTER_SECTION_IDS.map((id) => ({
      id,
      label_zh: AI_CENTER_SECTION_LABELS_ZH[id],
      badge_count: 0,
      locked: false,
    })),
    agent_count: 0,
    online_count: 0,
    busy_count: 0,
    active_agent_id: null,
    show_avatars: true,
    advanced_enabled: false,
    columns: 1,
    facade_ready: false,
    accepted: false,
    purchasable: false,
    price: null,
  };
}

/** AI 中心布局: 合法且 enabled 时按列切分节 id 行; 不合法/
 *  disabled 返回空数组 fail-closed. */
export function aiCenterLayout(claim: unknown): string[][] {
  if (!validateAiCenterClaim(claim).ok) return [];
  const c = claim as AiCenterClaim;
  if (!c.enabled) return [];
  const rows: string[][] = [];
  for (let i = 0; i < c.sections.length; i += c.columns) {
    rows.push(c.sections.slice(i, i + c.columns).map((e) => e.id));
  }
  return rows;
}

/** AI 中心摘要: 合法且 enabled 才出计数串, 非法/disabled 空串. */
export function aiCenterSummary(claim: unknown): string {
  if (!validateAiCenterClaim(claim).ok) return "";
  const c = claim as AiCenterClaim;
  if (!c.enabled) return "";
  const label =
    AI_CENTER_SECTION_LABELS_ZH[c.active_section as AiCenterSectionId];
  return `AI中心 · 当前${label} · 智能体${c.agent_count}` +
    ` · 在线${c.online_count} · 忙碌${c.busy_count}`;
}

/** 规划 AI 中心: opts 精确键集严格校验 (camelCase 合法、同形字
 *  键仍挡), reducedMotion 关面. 非法返回 ok=false + reason,
 *  不抛错, price 恒 null, purchasable 恒 false. */
export function planCockpitAiCenter(opts: {
  activeSection?: string; columns?: number; agentCount?: number;
  reducedMotion?: boolean;
} = {}) {
  const fail = (reason: string) =>
    ({ ok: false as const, reason, facade_ready: false as const, price: null });
  if (!isPlainObject(opts)) return fail("opts-not-object");
  const allowed = new Set([
    "activeSection", "columns", "agentCount", "reducedMotion",
  ]);
  for (const k of Object.keys(opts)) {
    if (k.toLowerCase() !== foldKey(k) || !allowed.has(k)) {
      return fail(`bad-key:${k}`);
    }
  }
  if (Object.getOwnPropertySymbols(opts).length > 0) {
    return fail("symbol-key");
  }
  if (opts.reducedMotion !== undefined &&
      typeof opts.reducedMotion !== "boolean") {
    return fail("reducedMotion-must-be-boolean");
  }
  const claim: AiCenterClaim = {
    ...currentAiCenterClaim(),
    enabled: !(opts.reducedMotion ?? false),
    ...(opts.activeSection !== undefined
      ? { active_section: opts.activeSection } : {}),
    ...(opts.columns !== undefined ? { columns: opts.columns } : {}),
    ...(opts.agentCount !== undefined
      ? { agent_count: opts.agentCount } : {}),
  };
  const verdict = validateAiCenterClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const,
    claim,
    layout: aiCenterLayout(claim),
    facade_ready: false as const,
    accepted: false as const,
    price: null,
    purchasable: false,
    summary_zh: claim.enabled
      ? aiCenterSummary(claim)
      : "AI中心静止（减少动态）",
  };
}
