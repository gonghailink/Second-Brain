// Cockpit skill center core — 用户 AI 五中心之技能中心 + 严格校验
// (James 2026-12-23: 五中心开关式、会员决定能用什么、基础免费高级
// 默认关; 技能管理中心只盘点不删除; 外部技能只认 GitHub 开源源头
// 逐件核查, 永不 Skill.sh). Pure logic, no bindings. Facade is NOT
// finished: facade_ready pinned strictly false — 未完成不冒充.
// accepted=false, price=null, purchasable=false until Commander
// acceptance / James pricing. Example counts default 0,
// 示例数不冒充真数. Not deployed.
export const SKILL_CENTER_SECTION_IDS = [
  "my-skills", "scheduled", "updates", "audit",
] as const;
export type SkillCenterSectionId =
  (typeof SKILL_CENTER_SECTION_IDS)[number];

export const SKILL_CENTER_LABELS_ZH: Record<SkillCenterSectionId, string> = {
  "my-skills": "我的技能",
  "scheduled": "定时技能",
  "updates": "更新检查",
  "audit": "安全审计",
};

export const SKILL_CENTER_TIERS = ["free", "entry", "mid", "high"] as const;

export const SKILL_CENTER_LIMITS = {
  badge_count_min: 0, badge_count_max: 999,
  columns_min: 1, columns_max: 2,
  skill_count_min: 0, skill_count_max: 9999,
  self_built_count_min: 0, self_built_count_max: 9999,
  scheduled_count_min: 0, scheduled_count_max: 999,
} as const;

export interface SkillCenterEntry {
  id: string;
  label_zh: string;
  badge_count: number;
  locked: boolean;
  tier_required: string;
}

export interface SkillCenterClaim {
  enabled: boolean;
  show_locked: boolean;
  active_section: string;
  sections: SkillCenterEntry[];
  columns: number;
  skill_count: number;
  self_built_count: number;
  scheduled_count: number;
  external_source: string;
  record_only: boolean;
  facade_ready: boolean;
  accepted: boolean;
  purchasable: boolean;
  price: number | null;
}

export interface SkillCenterVerdict {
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
  "enabled", "show_locked", "active_section", "sections", "columns",
  "skill_count", "self_built_count", "scheduled_count",
  "external_source", "record_only",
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

/** 严格校验技能中心声明. 精确键集 (多余/缺失/同形字含西里尔
 *  т·ԁ U+0501/零宽/全角伪装键一律拒, 折叠查重, 条目级同严);
 *  enabled/show_locked/locked 严格 boolean; sections 恰四节顺序与
 *  中文标签钉死 (我的技能/定时技能/更新检查/安全审计);
 *  active_section 白名单且未锁定 (锁着的节不冒充正在用);
 *  tier_required 四档白名单, locked 时不许 free (不冒充升级门);
 *  columns 整数 1..2, badge_count 0..999, skill_count 0..9999,
 *  self_built_count/scheduled_count 不超过 skill_count;
 *  external_source 恒 github-only (Skill.sh/聚合站冒充拒);
 *  record_only 恒严格 true (只盘点不删除, 声称可删拒);
 *  字符串数/NaN/Infinity/boolean/小数冒充数拒;
 *  facade_ready/accepted/purchasable 恒严格 false, price 恒 null.
 *  Fail-closed, 不抛错. */
export function validateSkillCenterClaim(
  input: unknown,
): SkillCenterVerdict {
  const defects: string[] = [];
  const done = (): SkillCenterVerdict => ({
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
  for (const k of ["enabled", "show_locked"]) {
    if (k in rec && typeof rec[k] !== "boolean") {
      defects.push(`${k}-not-boolean`);
    }
  }
  if ("active_section" in rec &&
      !(SKILL_CENTER_SECTION_IDS as readonly string[]).includes(
        rec.active_section as string)) {
    defects.push("active-section-not-allowed");
  }
  if ("columns" in rec && !isIntIn(
      rec.columns, SKILL_CENTER_LIMITS.columns_min,
      SKILL_CENTER_LIMITS.columns_max)) {
    defects.push("columns-out-of-range");
  }
  if ("skill_count" in rec && !isIntIn(
      rec.skill_count, SKILL_CENTER_LIMITS.skill_count_min,
      SKILL_CENTER_LIMITS.skill_count_max)) {
    defects.push("skill-count-out-of-range");
  }
  if ("self_built_count" in rec && !isIntIn(
      rec.self_built_count, SKILL_CENTER_LIMITS.self_built_count_min,
      SKILL_CENTER_LIMITS.self_built_count_max)) {
    defects.push("self-built-count-out-of-range");
  }
  if ("scheduled_count" in rec && !isIntIn(
      rec.scheduled_count, SKILL_CENTER_LIMITS.scheduled_count_min,
      SKILL_CENTER_LIMITS.scheduled_count_max)) {
    defects.push("scheduled-count-out-of-range");
  }
  if (isIntIn(rec.skill_count, 0, SKILL_CENTER_LIMITS.skill_count_max) &&
      isIntIn(rec.self_built_count, 0,
        SKILL_CENTER_LIMITS.self_built_count_max) &&
      (rec.self_built_count as number) > (rec.skill_count as number)) {
    defects.push("self-built-exceeds-skills");
  }
  if (isIntIn(rec.skill_count, 0, SKILL_CENTER_LIMITS.skill_count_max) &&
      isIntIn(rec.scheduled_count, 0,
        SKILL_CENTER_LIMITS.scheduled_count_max) &&
      (rec.scheduled_count as number) > (rec.skill_count as number)) {
    defects.push("scheduled-exceeds-skills");
  }
  if ("external_source" in rec && rec.external_source !== "github-only") {
    defects.push("external-source-not-github-only");
  }
  if ("record_only" in rec && rec.record_only !== true) {
    defects.push("record-only-claimed-deletable");
  }
  if ("sections" in rec) {
    const sections = rec.sections;
    if (!Array.isArray(sections) ||
        sections.length !== SKILL_CENTER_SECTION_IDS.length) {
      defects.push("sections-not-four");
    } else {
      sections.forEach((entry, i) => {
        const wantId = SKILL_CENTER_SECTION_IDS[i];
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
            e.label_zh !== SKILL_CENTER_LABELS_ZH[wantId]) {
          defects.push(`entry-label-mismatch:${i}`);
        }
        if ("badge_count" in e && !isIntIn(
            e.badge_count, SKILL_CENTER_LIMITS.badge_count_min,
            SKILL_CENTER_LIMITS.badge_count_max)) {
          defects.push(`badge-count-out-of-range:${i}`);
        }
        if ("locked" in e && typeof e.locked !== "boolean") {
          defects.push(`locked-not-boolean:${i}`);
        }
        if ("tier_required" in e &&
            !(SKILL_CENTER_TIERS as readonly string[]).includes(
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
  return done();
}

/** 当前默认声明: 我的技能/定时技能免费开放, 更新检查/安全审计会员
 *  锁定灰锁展示; 计数恒 0 占位, 示例数不冒充真数. */
export function currentSkillCenterClaim(): SkillCenterClaim {
  const tiers = ["free", "free", "entry", "mid"];
  return {
    enabled: true,
    show_locked: true,
    active_section: "my-skills",
    sections: SKILL_CENTER_SECTION_IDS.map((id, i) => ({
      id,
      label_zh: SKILL_CENTER_LABELS_ZH[id],
      badge_count: 0,
      locked: i >= 2,
      tier_required: tiers[i],
    })),
    columns: 1,
    skill_count: 0,
    self_built_count: 0,
    scheduled_count: 0,
    external_source: "github-only",
    record_only: true,
    facade_ready: false,
    accepted: false,
    purchasable: false,
    price: null,
  };
}

/** 技能中心布局: 合法且 enabled 时按列切分节 id 行;
 *  show_locked=false 时滤掉锁定节; 不合法/disabled 返回空数组. */
export function skillCenterLayout(claim: unknown): string[][] {
  if (!validateSkillCenterClaim(claim).ok) return [];
  const c = claim as SkillCenterClaim;
  if (!c.enabled) return [];
  const visible = c.sections.filter((e) => c.show_locked || !e.locked);
  const rows: string[][] = [];
  for (let i = 0; i < visible.length; i += c.columns) {
    rows.push(visible.slice(i, i + c.columns).map((e) => e.id));
  }
  return rows;
}

/** 技能中心摘要: 合法启用才出计数串, 空技能明标暂无;
 *  非法/disabled 返回空串 fail-closed. */
export function skillCenterSummary(claim: unknown): string {
  if (!validateSkillCenterClaim(claim).ok) return "";
  const c = claim as SkillCenterClaim;
  if (!c.enabled) return "";
  if (c.skill_count === 0) return "技能中心 · 暂无技能";
  return `技能中心 · ${c.skill_count}个技能 · 自建${c.self_built_count} · 定时${c.scheduled_count}`;
}

/** 规划技能中心: opts 精确键集严格校验 (camelCase 合法、同形字键
 *  仍挡), reducedMotion 关面. 非法返回 ok=false + reason, 不抛错,
 *  price 恒 null, purchasable 恒 false. */
export function planCockpitSkillCenter(opts: {
  activeSection?: string; columns?: number; reducedMotion?: boolean;
} = {}) {
  const fail = (reason: string) =>
    ({ ok: false as const, reason, facade_ready: false as const, price: null });
  if (typeof opts !== "object" || opts === null || Array.isArray(opts)) {
    return fail("opts-not-object");
  }
  const allowed = new Set(["activeSection", "columns", "reducedMotion"]);
  for (const k of Object.keys(opts)) {
    if (k.toLowerCase() !== foldKey(k) || !allowed.has(k)) {
      return fail(`bad-key:${k}`);
    }
  }
  if (opts.reducedMotion !== undefined &&
      typeof opts.reducedMotion !== "boolean") {
    return fail("reducedMotion-must-be-boolean");
  }
  const claim: SkillCenterClaim = {
    ...currentSkillCenterClaim(),
    enabled: !(opts.reducedMotion ?? false),
    ...(opts.activeSection !== undefined
      ? { active_section: opts.activeSection } : {}),
    ...(opts.columns !== undefined ? { columns: opts.columns } : {}),
  };
  const verdict = validateSkillCenterClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const,
    claim,
    layout: skillCenterLayout(claim),
    facade_ready: false as const,
    accepted: false as const,
    price: null,
    purchasable: false,
    summary_zh: claim.enabled
      ? `技能中心 · 当前${SKILL_CENTER_LABELS_ZH[claim.active_section as SkillCenterSectionId]} · ${claim.columns}列`
      : "技能中心静止（减少动态）",
  };
}
