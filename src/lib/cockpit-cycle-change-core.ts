// Cockpit cycle change core — 换周期 + 严格校验 (James
// 2026-12-23: 会员在支付系统里面衍生、套餐整合进母体只连驾驶舱
// 不对外暴露; 价格与所有数值都不写死、灵活设置; price=null
// 未定价未开卖, 收款开通等 James 点头 — 收款未开通即无真实
// 订阅可变更, 示例计数不冒充真数; 变更手动确认、不自动扣费,
// 换周期期末生效, 到期先降级, 不立刻删数据). 与
// upgrade/downgrade-entry 分工: 那两核管单向升/降, 本核管
// 只管同档换周期方向对版 (拉长/缩短/无变更), 升降档不在本核. Pure logic,
// no bindings, no real plan change / money movement. Facade
// is NOT finished: facade_ready pinned strictly false.
// accepted=false, price=null, purchasable=false until
// Commander acceptance / James pricing.
export const CYCLE_CHANGE_SECTION_IDS = [
  "cycle-overview", "cycle-target", "cycle-confirm", "cycle-receipt",
] as const;
export type CycleChangeSectionId = (typeof CYCLE_CHANGE_SECTION_IDS)[number];

export const CYCLE_CHANGE_SECTION_LABELS_ZH: Record<CycleChangeSectionId, string> = {
  "cycle-overview": "周期总览",
  "cycle-target": "目标周期",
  "cycle-confirm": "确认换周期",
  "cycle-receipt": "换周期回执",
};

export const CYCLE_CHANGE_TIER_IDS = ["free", "entry", "mid", "high"] as const;
export const CYCLE_CHANGE_CYCLE_IDS = [
  "monthly", "quarterly", "semiannual", "annual",
] as const;
export const CYCLE_CHANGE_DIRECTION_IDS = [
  "none", "longer", "shorter",
] as const;

export const CYCLE_CHANGE_LIMITS = {
  badge_count_min: 0, badge_count_max: 999,
  columns_min: 1, columns_max: 4,
  cycle_change_count_min: 0, cycle_change_count_max: 9999,
  days_until_expiry_min: 0, days_until_expiry_max: 366,
} as const;

export interface CycleChangeSectionEntry {
  id: string;
  label_zh: string;
  badge_count: number;
  locked: boolean;
  available: boolean;
}

export interface CycleChangeClaim {
  enabled: boolean;
  current_tier: string;
  target_tier: string;
  current_cycle: string;
  target_cycle: string;
  change_direction: string;
  effective_mode: string;
  active_section: string;
  sections: CycleChangeSectionEntry[];
  cycle_change_count: number;
  completed_count: number;
  pending_count: number;
  show_empty: boolean;
  days_until_expiry: number;
  target_cycle_months: number;
  membership_in_payment: boolean;
  configurable: boolean;
  payment_opened: boolean;
  cycle_change_opened: boolean;
  requires_james_nod: boolean;
  downgrade_on_expiry: boolean;
  data_retained_on_cycle_change: boolean;
  delete_on_cycle_change: boolean;
  auto_charge: boolean;
  auto_cycle_change: boolean;
  proration_opened: boolean;
  immediate_switch: boolean;
  columns: number;
  facade_ready: boolean;
  accepted: boolean;
  purchasable: boolean;
  price: number | null;
}

export interface CycleChangeVerdict {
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
  "enabled", "current_tier", "target_tier", "current_cycle",
  "target_cycle", "change_direction", "effective_mode", "active_section",
  "sections", "cycle_change_count", "completed_count", "pending_count",
  "show_empty", "days_until_expiry", "target_cycle_months", "membership_in_payment",
  "configurable", "payment_opened", "cycle_change_opened",
  "requires_james_nod", "downgrade_on_expiry",
  "data_retained_on_cycle_change", "delete_on_cycle_change", "auto_charge",
  "auto_cycle_change", "proration_opened", "immediate_switch", "columns", "facade_ready", "accepted",
  "purchasable", "price",
]);
const ENTRY_KEYS = new Set([
  "id", "label_zh", "badge_count", "locked", "available",
]);

function isFiniteNumber(v: unknown): v is number {
  return typeof v === "number" && Number.isFinite(v);
}
function intIn(v: unknown, min: number, max: number): boolean {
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
    if (Object.getOwnPropertySymbols(rec).length > 0) {
      defects.push(`${prefix}symbol-key`);
      break;
    }
  }
  for (const k of allowed) {
    if (!(k in rec)) defects.push(`${prefix}missing:${k}`);
  }
}

/** 严格校验换周期声明. 精确键集 (多余/缺失/同形字含西里尔
 *  т·ԁ/零宽/全角/Symbol 伪装键一律拒, 条目级同严);
 *  enabled/show_empty 严格 boolean; current/target_tier 四档、
 *  current/target_cycle 四周期、change_direction 三类白名单大小写
 *  敏感且方向恒对版 (longer 目标周期更长、shorter 更短、none 同周期; 目标档恒等于当前档, 升降档冒充换周期拒), 有待生效
 *  变更时 kind 恒非 none; effective_mode 对版 (longer/shorter 恒 period-end 期末生效、none 恒 none);
 *  active_section 四节白名单且恒未锁定可用; sections 恰四项
 *  顺序/中文标签钉死, badge_count 整数 0..999, locked/
 *  available 严格 boolean 且恒互斥, 确认换周期/换周期回执恒灰锁
 *  (未开通不冒充可变更/已发回执); change/completed/pending
 *  整数 0..9999 且已完成+待生效恒等于总数, 藏空态无记录恒
 *  不许启用冒充有内容; 免费档恒无到期倒计时;
 *  membership_in_payment/configurable/requires_james_nod/
 *  downgrade_on_expiry/data_retained_on_cycle_change 恒严格 true;
 *  payment_opened/cycle_change_opened/delete_on_cycle_change/auto_charge/
 *  auto_cycle_change 恒严格 false; columns 整数 1..4; 字符串数/
 *  NaN/Infinity/boolean 冒充数拒; facade_ready/accepted/
 *  purchasable 恒严格 false; price 恒 null. Fail-closed. */
export function validateCycleChangeClaim(
  input: unknown,
): CycleChangeVerdict {
  const defects: string[] = [];
  const done = (): CycleChangeVerdict => ({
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
  for (const k of ["enabled", "show_empty"] as const) {
    if (k in rec && typeof rec[k] !== "boolean") {
      defects.push(`${k.replaceAll("_", "-")}-not-boolean`);
    }
  }
  const tiers = CYCLE_CHANGE_TIER_IDS as readonly string[];
  const cycles = CYCLE_CHANGE_CYCLE_IDS as readonly string[];
  for (const k of ["current_tier", "target_tier"] as const) {
    if (k in rec && !tiers.includes(rec[k] as string)) {
      defects.push(`${k.replaceAll("_", "-")}-not-allowed`);
    }
  }
  for (const k of ["current_cycle", "target_cycle"] as const) {
    if (k in rec && !cycles.includes(rec[k] as string)) {
      defects.push(`${k.replaceAll("_", "-")}-not-allowed`);
    }
  }
  if ("change_direction" in rec &&
      !(CYCLE_CHANGE_DIRECTION_IDS as readonly string[]).includes(
        rec.change_direction as string)) {
    defects.push("change-direction-not-allowed");
  }
  // 方向对版: direction 必须与档/周期差一致, 冒充方向拒.
  {
    const cur = tiers.indexOf(rec.current_tier as string);
    const tgt = tiers.indexOf(rec.target_tier as string);
    const curC = cycles.indexOf(rec.current_cycle as string);
    const tgtC = cycles.indexOf(rec.target_cycle as string);
    if (cur >= 0 && tgt >= 0 && curC >= 0 && tgtC >= 0) {
      if (tgt !== cur) defects.push("tier-change-not-cycle-change");
      const want = tgtC > curC ? "longer"
        : tgtC < curC ? "shorter" : "none";
      if (rec.change_direction !== want) {
        defects.push("change-direction-mismatch");
      }
      const wantMode = want === "none" ? "none" : "period-end";
      if ("effective_mode" in rec && rec.effective_mode !== wantMode) {
        defects.push("effective-mode-mismatch");
      }
      if (want === "none" &&
          intIn(rec.pending_count, 1, CYCLE_CHANGE_LIMITS.cycle_change_count_max)) {
        defects.push("no-cycle-change-pending-claimed");
      }
    } else if ("effective_mode" in rec &&
        !["period-end", "none"].includes(
          rec.effective_mode as string)) {
      defects.push("effective-mode-not-allowed");
    }
  }
  const activeOk = "active_section" in rec &&
    (CYCLE_CHANGE_SECTION_IDS as readonly string[]).includes(
      rec.active_section as string);
  if ("active_section" in rec && !activeOk) {
    defects.push("active-section-not-allowed");
  }
  for (const k of ["cycle_change_count", "completed_count", "pending_count"] as const) {
    if (k in rec &&
        !intIn(rec[k], CYCLE_CHANGE_LIMITS.cycle_change_count_min,
          CYCLE_CHANGE_LIMITS.cycle_change_count_max)) {
      defects.push(`${k.replaceAll("_", "-")}-out-of-range`);
    }
  }
  if (intIn(rec.cycle_change_count, 0, CYCLE_CHANGE_LIMITS.cycle_change_count_max) &&
      intIn(rec.completed_count, 0, CYCLE_CHANGE_LIMITS.cycle_change_count_max) &&
      intIn(rec.pending_count, 0, CYCLE_CHANGE_LIMITS.cycle_change_count_max) &&
      (rec.completed_count as number) + (rec.pending_count as number) !==
        rec.cycle_change_count) {
    defects.push("cycle-change-count-mismatch");
  }
  if (rec.enabled === true && rec.show_empty === false &&
      rec.cycle_change_count === 0) {
    defects.push("hidden-empty-cycle-change-claimed");
  }
  if ("days_until_expiry" in rec &&
      !intIn(rec.days_until_expiry,
        CYCLE_CHANGE_LIMITS.days_until_expiry_min,
        CYCLE_CHANGE_LIMITS.days_until_expiry_max)) {
    defects.push("days-until-expiry-out-of-range");
  }
  if (rec.current_tier === "free" &&
      intIn(rec.days_until_expiry, 1,
        CYCLE_CHANGE_LIMITS.days_until_expiry_max)) {
    defects.push("free-tier-expiry-countdown");
  }
  {
    const months: Record<string, number> = {
      monthly: 1, quarterly: 3, semiannual: 6, annual: 12,
    };
    if ("target_cycle_months" in rec &&
        rec.target_cycle_months !== months[rec.target_cycle as string]) {
      defects.push("target-cycle-months-mismatch");
    }
  }
  const pinnedTrue: Array<[string, string]> = [
    ["membership_in_payment", "membership-not-in-payment"],
    ["configurable", "cycle-change-not-configurable"],
    ["requires_james_nod", "james-nod-not-required-claimed"],
    ["downgrade_on_expiry", "downgrade-on-expiry-not-claimed"],
    ["data_retained_on_cycle_change", "data-not-retained-on-cycle-change-claimed"],
  ];
  for (const [k, d] of pinnedTrue) {
    if (k in rec && rec[k] !== true) defects.push(d);
  }
  const pinnedFalse: Array<[string, string]> = [
    ["payment_opened", "payment-opened-claimed"],
    ["cycle_change_opened", "cycle-change-opened-claimed"],
    ["delete_on_cycle_change", "delete-on-cycle-change-claimed"],
    ["auto_charge", "auto-charge-claimed"],
    ["auto_cycle_change", "auto-cycle-change-claimed"],
    ["proration_opened", "proration-opened-claimed"],
    ["immediate_switch", "immediate-switch-claimed"],
    ["facade_ready", "facade-claimed-ready"],
    ["accepted", "accepted-claimed"],
    ["purchasable", "purchasable-claimed"],
  ];
  for (const [k, d] of pinnedFalse) {
    if (k in rec && rec[k] !== false) defects.push(d);
  }
  if ("columns" in rec &&
      !intIn(rec.columns, CYCLE_CHANGE_LIMITS.columns_min,
        CYCLE_CHANGE_LIMITS.columns_max)) {
    defects.push("columns-out-of-range");
  }
  if ("sections" in rec) {
    const sections = rec.sections;
    if (!Array.isArray(sections) ||
        sections.length !== CYCLE_CHANGE_SECTION_IDS.length) {
      defects.push("sections-not-four");
    } else {
      sections.forEach((entry, i) => {
        const wantId = CYCLE_CHANGE_SECTION_IDS[i];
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
            e.label_zh !== CYCLE_CHANGE_SECTION_LABELS_ZH[wantId]) {
          defects.push(`entry-label-mismatch:${i}`);
        }
        if ("badge_count" in e &&
            !intIn(e.badge_count, CYCLE_CHANGE_LIMITS.badge_count_min,
              CYCLE_CHANGE_LIMITS.badge_count_max)) {
          defects.push(`badge-count-out-of-range:${i}`);
        }
        for (const k of ["locked", "available"] as const) {
          if (k in e && typeof e[k] !== "boolean") {
            defects.push(`${k}-not-boolean:${i}`);
          }
        }
        if (typeof e.locked === "boolean" &&
            typeof e.available === "boolean" &&
            e.available === e.locked) {
          defects.push(`locked-available-mismatch:${i}`);
        }
        if ((wantId === "cycle-confirm" || wantId === "cycle-receipt") &&
            (e.locked !== true || e.available !== false)) {
          defects.push(`cycle-section-not-locked:${i}`);
        }
        if (activeOk && wantId === rec.active_section &&
            (e.locked === true || e.available === false)) {
          defects.push("active-section-locked");
        }
      });
    }
  }
  if ("price" in rec && rec.price !== null) {
    defects.push("price-claimed");
  }
  return done();
}

/** 当前默认声明: 免费档月周期、无变更、停在周期总览、
 *  前两节可用、确认/回执灰锁、换周期计数全 0. */
export function currentCycleChangeClaim(): CycleChangeClaim {
  return {
    enabled: true,
    current_tier: "free",
    target_tier: "free",
    current_cycle: "monthly",
    target_cycle: "monthly",
    change_direction: "none",
    effective_mode: "none",
    active_section: "cycle-overview",
    sections: CYCLE_CHANGE_SECTION_IDS.map((id) => {
      const locked = id === "cycle-confirm" || id === "cycle-receipt";
      return {
        id,
        label_zh: CYCLE_CHANGE_SECTION_LABELS_ZH[id],
        badge_count: 0,
        locked,
        available: !locked,
      };
    }),
    cycle_change_count: 0,
    completed_count: 0,
    pending_count: 0,
    show_empty: true,
    days_until_expiry: 0,
    target_cycle_months: 1,
    membership_in_payment: true,
    configurable: true,
    payment_opened: false,
    cycle_change_opened: false,
    requires_james_nod: true,
    downgrade_on_expiry: true,
    data_retained_on_cycle_change: true,
    delete_on_cycle_change: false,
    auto_charge: false,
    auto_cycle_change: false,
    proration_opened: false,
    immediate_switch: false,
    columns: 2,
    facade_ready: false,
    accepted: false,
    purchasable: false,
    price: null,
  };
}

/** 换周期布局: 合法且 enabled 时只排可用节; 否则空. */
export function cycleChangeLayout(claim: unknown): string[][] {
  if (!validateCycleChangeClaim(claim).ok) return [];
  const c = claim as CycleChangeClaim;
  if (!c.enabled) return [];
  const ids = c.sections.filter((e) => e.available).map((e) => e.id);
  const rows: string[][] = [];
  for (let i = 0; i < ids.length; i += c.columns) {
    rows.push(ids.slice(i, i + c.columns));
  }
  return rows;
}

/** 换周期摘要: 合法启用才出, 空记录明标暂无. */
export function cycleChangeSummary(claim: unknown): string {
  if (!validateCycleChangeClaim(claim).ok) return "";
  const c = claim as CycleChangeClaim;
  if (!c.enabled) return "";
  const count = c.cycle_change_count === 0
    ? "暂无换周期记录"
    : `换周期${c.cycle_change_count}笔`;
  return `换周期 · 当前${c.current_tier} · ${count}` +
    " · 同档换周期 · 期末生效 · 不补差价未开通 · 数据保留不删 · 换周期未开通";
}

/** 规划换周期: opts 精确键集严格校验, direction/mode 由周期
 *  差自动对版, reducedMotion 关面. 非法 ok=false, price null. */
export function planCockpitCycleChange(opts: {
  currentTier?: string; targetTier?: string;
  currentCycle?: string; targetCycle?: string;
  activeSection?: string; columns?: number;
  daysUntilExpiry?: number; reducedMotion?: boolean;
} = {}) {
  const fail = (reason: string) =>
    ({ ok: false as const, reason, facade_ready: false as const, price: null });
  if (typeof opts !== "object" || opts === null || Array.isArray(opts)) {
    return fail("opts-not-object");
  }
  const allowed = new Set([
    "currentTier", "targetTier", "currentCycle", "targetCycle",
    "activeSection", "columns", "daysUntilExpiry", "reducedMotion",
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
  const base = currentCycleChangeClaim();
  const currentTier = opts.currentTier ?? base.current_tier;
  const targetTier = opts.targetTier ?? currentTier;
  const currentCycle = opts.currentCycle ?? base.current_cycle;
  const targetCycle = opts.targetCycle ?? currentCycle;
  const tiers = CYCLE_CHANGE_TIER_IDS as readonly string[];
  const cycles = CYCLE_CHANGE_CYCLE_IDS as readonly string[];
  void tiers;
  const direction = cycles.indexOf(targetCycle) > cycles.indexOf(currentCycle)
    ? "longer"
    : cycles.indexOf(targetCycle) < cycles.indexOf(currentCycle)
      ? "shorter" : "none";
  const claim: CycleChangeClaim = {
    ...base,
    enabled: !(opts.reducedMotion ?? false),
    current_tier: currentTier,
    target_tier: targetTier,
    current_cycle: currentCycle,
    target_cycle: targetCycle,
    target_cycle_months: [1, 3, 6, 12][cycles.indexOf(targetCycle)] ?? 0,
    change_direction: direction,
    effective_mode: direction === "none" ? "none" : "period-end",
    ...(opts.activeSection !== undefined
      ? { active_section: opts.activeSection } : {}),
    ...(opts.columns !== undefined ? { columns: opts.columns } : {}),
    ...(opts.daysUntilExpiry !== undefined
      ? { days_until_expiry: opts.daysUntilExpiry } : {}),
  };
  const verdict = validateCycleChangeClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const,
    claim,
    layout: cycleChangeLayout(claim),
    facade_ready: false as const,
    accepted: false as const,
    price: null,
    purchasable: false,
    summary_zh: claim.enabled
      ? cycleChangeSummary(claim)
      : "换周期静止（减少动态）",
  };
}
