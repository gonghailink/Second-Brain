// Cockpit channel entry core — 渠道入口 + 严格校验 (James
// 2026-12-23 四档定版: 价格与所有数值灵活配置不写死;
// 会员在支付系统内衍生, 套餐只连驾驶舱; 用户仓全
// Cloudflare, 注册自动免费仓、付费自动升级, 真建仓等
// James 点头; 到期/退费/超限先降级不删, 渠道只作站内预检
// 数据不立刻降级删除; 超额计费/自动扣费未开通).
// 与 reminder-entry 分工: 那核管提醒计划面, 本核管
// 渠道面 (站内渠道、外部渠道灰锁与渠道记录灰锁; 外部发送未开通).
// Pure logic, no bindings, no real metering/billing.
// Facade NOT finished: facade_ready pinned strictly false —
// 未完成不冒充. accepted=false, price=null,
// purchasable=false, sellable=0 until Commander acceptance. Not deployed.
export const CHANNEL_SECTION_IDS = [
  "overview", "in-app", "external", "history",
] as const;
export type ChannelSectionId = (typeof CHANNEL_SECTION_IDS)[number];

export const CHANNEL_SECTION_LABELS_ZH:
  Record<ChannelSectionId, string> = {
  "overview": "渠道总览",
  "in-app": "站内渠道",
  "external": "外部渠道",
  "history": "渠道记录",
};

export const CHANNEL_TIERS = [
  "free", "entry", "mid", "high",
] as const;
export type ChannelTier = (typeof CHANNEL_TIERS)[number];

export const CHANNEL_BILLING_CYCLES = [
  "monthly", "quarterly", "semiannual", "annual",
] as const;
export type ChannelBillingCycle =
  (typeof CHANNEL_BILLING_CYCLES)[number];

export const CHANNEL_ENTRY_LIMITS = {
  badge_count_min: 0, badge_count_max: 999,
  columns_min: 1, columns_max: 4,
  event_count_min: 0, event_count_max: 9999,
  period_days_min: 1, period_days_max: 366,
  threshold_pct_min: 50, threshold_pct_max: 100,
  retry_interval_days_min: 1, retry_interval_days_max: 30,
  channel_count_min: 0, channel_count_max: 99,
  max_channels_min: 1, max_channels_max: 10,
} as const;

export interface ChannelSectionEntry {
  id: string;
  label_zh: string;
  available: boolean;
  badge_count: number;
}

export interface ChannelEntryClaim {
  enabled: boolean;
  show_channels: boolean;
  channels_active: boolean;
  tier: string;
  billing_cycle: string;
  sections: ChannelSectionEntry[];
  locked_channel_count: number;
  enabled_channel_count: number;
  retry_interval_days: number;
  channel_count: number;
  in_app_channel_count: number;
  external_channel_count: number;
  max_channels: number;
  period_days: number;
  days_remaining: number;
  warning_threshold_pct: number;
  critical_threshold_pct: number;
  configurable: boolean;
  membership_in_payment: boolean;
  payment_opened: boolean;
  warehouse_created: boolean;
  real_creation_requires_james_nod: boolean;
  downgrade_after_grace: boolean;
  immediate_downgrade: boolean;
  data_retained_in_grace: boolean;
  delete_on_over_limit: boolean;
  overage_billing_opened: boolean;
  auto_charge: boolean;
  external_sending_opened: boolean;
  email_sending_opened: boolean;
  sms_sending_opened: boolean;
  push_sending_opened: boolean;
  columns: number;
  facade_ready: boolean;
  accepted: boolean;
  purchasable: boolean;
  sellable: 0;
  price: number | null;
}

export interface ChannelEntryVerdict {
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
    if (ch === "\u200b" || ch === "\u200c" || ch === "\u200d" ||
        ch === "\ufeff") continue;
    out += FOLD[ch] ?? FOLD[ch.toLowerCase()] ?? ch;
  }
  return out.toLowerCase();
}

const ALLOWED_KEYS = new Set([
  "enabled", "show_channels", "channels_active", "tier", "billing_cycle",
  "sections", "locked_channel_count", "enabled_channel_count",
  "retry_interval_days", "channel_count", "in_app_channel_count",
  "external_channel_count", "max_channels",
  "period_days", "days_remaining",
  "warning_threshold_pct", "critical_threshold_pct",
  "configurable", "membership_in_payment", "payment_opened",
  "warehouse_created", "real_creation_requires_james_nod",
  "downgrade_after_grace", "immediate_downgrade",
  "data_retained_in_grace", "delete_on_over_limit",
  "overage_billing_opened", "auto_charge",
  "external_sending_opened", "email_sending_opened",
  "sms_sending_opened", "push_sending_opened", "columns",
  "facade_ready", "accepted", "purchasable", "sellable", "price",
]);
const ENTRY_KEYS = new Set([
  "id", "label_zh", "available", "badge_count",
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
  if (Object.getOwnPropertySymbols(rec).length > 0) {
    defects.push(`${prefix}symbol-key`);
  }
}

function checkIntRange(
  rec: Record<string, unknown>,
  key: string,
  min: number,
  max: number,
  defects: string[],
): void {
  if (!(key in rec)) return;
  const v = rec[key];
  if (!isFiniteNumber(v) || !Number.isInteger(v) || v < min || v > max) {
    defects.push(`${key.replaceAll("_", "-")}-out-of-range`);
  }
}

/** 严格校验渠道入口声明. 精确键集 (多余/缺失/同形字含
 *  西里尔 т·ԁ U+0501/零宽/全角/Symbol 伪装键一律拒,
 *  条目级同严); enabled/show_channels/channels_active 严格 boolean;
 *  tier 四档、billing_cycle 四周期白名单大小写敏感;
 *  sections 恰四节顺序/中文标签钉死, 渠道总览恒可见、
 *  渠道记录恒灰锁 (外部发送未开通不冒充已有记录),
 *  badge_count 整数 0..999; 已启用+灰锁恒等于渠道数且
 *  站内+外部恒等于渠道数, 外部恒 0, 启用恒有已启用渠道, 未启用计数恒 0;
 *  external_channel_count 不超 max_channels; period/days 与
 *  warning<critical 对版; configurable/membership/
 *  james-nod/downgrade-after/data-retained 恒严格 true;
 *  payment/warehouse/immediate-downgrade/delete/
 *  overage-billing/auto-charge/external-sent 恒严格
 *  false, 未建仓时渠道计数恒 0 且不许启用渠道;
 *  columns 整数 1..4; 冒充数拒; facade/accepted/
 *  purchasable 恒严格 false; price 恒 null. Fail-closed. */
export function validateChannelEntryClaim(
  input: unknown,
): ChannelEntryVerdict {
  const defects: string[] = [];
  const done = (): ChannelEntryVerdict => ({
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
  for (const k of ["enabled", "show_channels", "channels_active"]) {
    if (k in rec && typeof rec[k] !== "boolean") {
      defects.push(`${k.replaceAll("_", "-")}-not-boolean`);
    }
  }
  if ("tier" in rec &&
      !(CHANNEL_TIERS as readonly unknown[]).includes(rec.tier)) {
    defects.push("tier-not-whitelisted");
  }
  if ("billing_cycle" in rec &&
      !(CHANNEL_BILLING_CYCLES as readonly unknown[])
        .includes(rec.billing_cycle)) {
    defects.push("billing-cycle-not-whitelisted");
  }
  const pinnedTrue: Array<[string, string]> = [
    ["configurable", "channel-values-hardcoded"],
    ["membership_in_payment", "membership-outside-payment"],
    ["real_creation_requires_james_nod", "james-nod-gate-denied"],
    ["downgrade_after_grace", "downgrade-after-grace-denied"],
    ["data_retained_in_grace", "data-retained-in-grace-denied"],
  ];
  for (const [k, defect] of pinnedTrue) {
    if (k in rec && rec[k] !== true) defects.push(defect);
  }
  const pinnedFalse: Array<[string, string]> = [
    ["payment_opened", "payment-opened-claimed"],
    ["warehouse_created", "warehouse-created-claimed"],
    ["immediate_downgrade", "immediate-downgrade-claimed"],
    ["delete_on_over_limit", "delete-on-over-limit-claimed"],
    ["overage_billing_opened", "overage-billing-opened-claimed"],
    ["auto_charge", "auto-charge-claimed"],
    ["external_sending_opened", "external-sending-opened-claimed"],
    ["email_sending_opened", "email-sending-opened-claimed"],
    ["sms_sending_opened", "sms-sending-opened-claimed"],
    ["push_sending_opened", "push-sending-opened-claimed"],
  ];
  for (const [k, defect] of pinnedFalse) {
    if (k in rec && rec[k] !== false) defects.push(defect);
  }
  for (const k of ["locked_channel_count", "enabled_channel_count"]) {
    checkIntRange(rec, k,
      CHANNEL_ENTRY_LIMITS.event_count_min,
      CHANNEL_ENTRY_LIMITS.event_count_max, defects);
  }
  checkIntRange(rec, "retry_interval_days",
    CHANNEL_ENTRY_LIMITS.retry_interval_days_min,
    CHANNEL_ENTRY_LIMITS.retry_interval_days_max, defects);
  checkIntRange(rec, "channel_count",
    CHANNEL_ENTRY_LIMITS.channel_count_min,
    CHANNEL_ENTRY_LIMITS.channel_count_max, defects);
  checkIntRange(rec, "in_app_channel_count",
    CHANNEL_ENTRY_LIMITS.channel_count_min,
    CHANNEL_ENTRY_LIMITS.channel_count_max, defects);
  checkIntRange(rec, "external_channel_count",
    CHANNEL_ENTRY_LIMITS.channel_count_min,
    CHANNEL_ENTRY_LIMITS.channel_count_max, defects);
  checkIntRange(rec, "max_channels",
    CHANNEL_ENTRY_LIMITS.max_channels_min,
    CHANNEL_ENTRY_LIMITS.max_channels_max, defects);
  checkIntRange(rec, "period_days",
    CHANNEL_ENTRY_LIMITS.period_days_min,
    CHANNEL_ENTRY_LIMITS.period_days_max, defects);
  checkIntRange(rec, "days_remaining", 0,
    CHANNEL_ENTRY_LIMITS.period_days_max, defects);
  for (const k of ["warning_threshold_pct", "critical_threshold_pct"]) {
    checkIntRange(rec, k,
      CHANNEL_ENTRY_LIMITS.threshold_pct_min,
      CHANNEL_ENTRY_LIMITS.threshold_pct_max, defects);
  }
  checkIntRange(rec, "columns",
    CHANNEL_ENTRY_LIMITS.columns_min,
    CHANNEL_ENTRY_LIMITS.columns_max, defects);
  if (isFiniteNumber(rec.days_remaining) &&
      isFiniteNumber(rec.period_days) &&
      rec.days_remaining > rec.period_days) {
    defects.push("days-remaining-exceeds-period");
  }
  if (isFiniteNumber(rec.warning_threshold_pct) &&
      isFiniteNumber(rec.critical_threshold_pct) &&
      rec.warning_threshold_pct >= rec.critical_threshold_pct) {
    defects.push("warning-not-below-critical");
  }
  if (isFiniteNumber(rec.external_channel_count) &&
      isFiniteNumber(rec.max_channels) &&
      rec.external_channel_count > rec.max_channels) {
    defects.push("external-channels-exceed-max");
  }
  if (isFiniteNumber(rec.enabled_channel_count) &&
      isFiniteNumber(rec.locked_channel_count) &&
      isFiniteNumber(rec.channel_count) &&
      rec.enabled_channel_count + rec.locked_channel_count !==
        rec.channel_count) {
    defects.push("channel-counts-mismatch");
  }
  if (isFiniteNumber(rec.channel_count) &&
      isFiniteNumber(rec.max_channels) &&
      rec.channel_count > rec.max_channels) {
    defects.push("channels-exceed-max");
  }
  if (isFiniteNumber(rec.in_app_channel_count) &&
      isFiniteNumber(rec.external_channel_count) &&
      isFiniteNumber(rec.channel_count) &&
      rec.in_app_channel_count + rec.external_channel_count !==
        rec.channel_count) {
    defects.push("channel-kind-counts-mismatch");
  }
  if (isFiniteNumber(rec.external_channel_count) &&
      rec.external_channel_count !== 0) {
    defects.push("external-channels-before-opening");
  }
  if (isFiniteNumber(rec.enabled_channel_count) &&
      isFiniteNumber(rec.in_app_channel_count) &&
      rec.enabled_channel_count > rec.in_app_channel_count) {
    defects.push("enabled-exceeds-in-app");
  }
  if (rec.channels_active === true) {
    if (isFiniteNumber(rec.enabled_channel_count) &&
        rec.enabled_channel_count === 0) {
      defects.push("active-without-enabled");
    }
    if (isFiniteNumber(rec.channel_count) &&
        rec.channel_count === 0) {
      defects.push("active-without-channels");
    }
  }
  if (rec.channels_active === false) {
    for (const k of [
      "channel_count", "locked_channel_count",
      "enabled_channel_count", "external_channel_count",
      "in_app_channel_count",
    ]) {
      if (isFiniteNumber(rec[k]) && rec[k] !== 0) {
        defects.push("channel-counts-without-active");
        break;
      }
    }
  }
  if (rec.warehouse_created === false) {
    for (const k of [
      "locked_channel_count", "enabled_channel_count",
      "channel_count", "external_channel_count",
    ]) {
      if (isFiniteNumber(rec[k]) && rec[k] !== 0) {
        defects.push("counts-before-creation");
        break;
      }
    }
    if (rec.channels_active === true) {
      defects.push("active-before-creation");
    }
  }
  if ("sections" in rec) {
    const sections = rec.sections;
    if (!Array.isArray(sections) ||
        sections.length !== CHANNEL_SECTION_IDS.length) {
      defects.push("sections-not-four");
    } else {
      sections.forEach((entry, i) => {
        const wantId = CHANNEL_SECTION_IDS[i];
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
            e.label_zh !== CHANNEL_SECTION_LABELS_ZH[wantId]) {
          defects.push(`entry-label-mismatch:${i}`);
        }
        if ("available" in e && typeof e.available !== "boolean") {
          defects.push(`available-not-boolean:${i}`);
        }
        if (wantId === "overview" && e.available === false) {
          defects.push("overview-entry-hidden");
        }
        if (wantId === "external" && e.available === true) {
          defects.push("external-entry-opened-claimed");
        }
        if (wantId === "history" && e.available === true) {
          defects.push("history-entry-opened-claimed");
        }
        if ("badge_count" in e) {
          const v = e.badge_count;
          if (!isFiniteNumber(v) || !Number.isInteger(v) ||
              v < CHANNEL_ENTRY_LIMITS.badge_count_min ||
              v > CHANNEL_ENTRY_LIMITS.badge_count_max) {
            defects.push(`badge-count-out-of-range:${i}`);
          }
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
  if ("sellable" in rec && rec.sellable !== 0) {
    defects.push("sellable-claimed");
  }
  if ("price" in rec && rec.price !== null) {
    defects.push("price-claimed");
  }
  return done();
}

/** 当前默认声明: 免费档月付渠道总览可见, 站内/外部/
 *  记录灰置待真建仓点头, 渠道计数恒 0 示例不冒充真数,
 *  预警 80% 危急 95%, 重试间隔 7 天未启用, 渠道上限 3. */
export function currentChannelEntryClaim(): ChannelEntryClaim {
  return {
    enabled: true,
    show_channels: true,
    channels_active: false,
    tier: "free",
    billing_cycle: "monthly",
    sections: CHANNEL_SECTION_IDS.map((id) => ({
      id,
      label_zh: CHANNEL_SECTION_LABELS_ZH[id],
      available: id === "overview",
      badge_count: 0,
    })),
    locked_channel_count: 0,
    enabled_channel_count: 0,
    retry_interval_days: 7,
    channel_count: 0,
    in_app_channel_count: 0,
    external_channel_count: 0,
    max_channels: 3,
    period_days: 30,
    days_remaining: 30,
    warning_threshold_pct: 80,
    critical_threshold_pct: 95,
    configurable: true,
    membership_in_payment: true,
    payment_opened: false,
    warehouse_created: false,
    real_creation_requires_james_nod: true,
    downgrade_after_grace: true,
    immediate_downgrade: false,
    data_retained_in_grace: true,
    delete_on_over_limit: false,
    overage_billing_opened: false,
    auto_charge: false,
    external_sending_opened: false,
    email_sending_opened: false,
    sms_sending_opened: false,
    push_sending_opened: false,
    columns: 1,
    facade_ready: false,
    accepted: false,
    purchasable: false,
    sellable: 0,
    price: null,
  };
}

/** 渠道入口布局: 合法且 enabled/show_channels 时按列切分
 *  可用节 id 行; 不合法/disabled/藏渠道返回空数组. */
export function channelEntryLayout(claim: unknown): string[][] {
  if (!validateChannelEntryClaim(claim).ok) return [];
  const c = claim as ChannelEntryClaim;
  if (!c.enabled || !c.show_channels) return [];
  const usable = c.sections.filter((s) => s.available);
  const rows: string[][] = [];
  for (let i = 0; i < usable.length; i += c.columns) {
    rows.push(usable.slice(i, i + c.columns).map((e) => e.id));
  }
  return rows;
}

/** 渠道启用百分比: 合法启用且渠道启用、渠道数 >0 才出
 *  已启用占渠道 0..100 整数; 未启用/非法/disabled 返 null. */
export function channelEnabledPct(claim: unknown): number | null {
  if (!validateChannelEntryClaim(claim).ok) return null;
  const c = claim as ChannelEntryClaim;
  if (!c.enabled || !c.channels_active ||
      c.channel_count <= 0) return null;
  return Math.round(
    (c.enabled_channel_count / c.channel_count) * 100);
}

/** 渠道入口摘要: 合法启用才出档位/周期/渠道串, 非法空串. */
export function channelEntrySummary(claim: unknown): string {
  if (!validateChannelEntryClaim(claim).ok) return "";
  const c = claim as ChannelEntryClaim;
  if (!c.enabled) return "";
  const state = c.channels_active
    ? `已启用${c.enabled_channel_count}个站内渠道`
    : "暂无渠道 · 真建仓待点头";
  return `渠道 · ${c.tier}档 · ${c.billing_cycle} · ${state}` +
    ` · 重试间隔${c.retry_interval_days}天 · 外部发送未开通 · 不自动扣费`;
}

/** 规划渠道入口: opts 精确键集严格校验 (camelCase 合法,
 *  同形字键仍挡), reducedMotion 关面. 非法返回
 *  ok=false + reason, 不抛错, price 恒 null. */
export function planCockpitChannelEntry(opts: {
  tier?: string; billingCycle?: string; showChannels?: boolean;
  columns?: number; reducedMotion?: boolean;
} = {}) {
  const fail = (reason: string) => ({
    ok: false as const, reason, facade_ready: false as const,
    sellable: 0 as const, price: null,
  });
  if (typeof opts !== "object" || opts === null || Array.isArray(opts)) {
    return fail("opts-not-object");
  }
  const allowed = new Set([
    "tier", "billingCycle", "showChannels", "columns", "reducedMotion",
  ]);
  for (const k of Object.keys(opts)) {
    if (k.toLowerCase() !== foldKey(k) || !allowed.has(k)) {
      return fail(`bad-key:${k}`);
    }
  }
  if (Object.getOwnPropertySymbols(opts).length > 0) {
    return fail("symbol-key");
  }
  for (const k of ["showChannels", "reducedMotion"] as const) {
    if (opts[k] !== undefined && typeof opts[k] !== "boolean") {
      return fail(`${k}-must-be-boolean`);
    }
  }
  const claim: ChannelEntryClaim = {
    ...currentChannelEntryClaim(),
    enabled: !(opts.reducedMotion ?? false),
    ...(opts.tier !== undefined ? { tier: opts.tier } : {}),
    ...(opts.billingCycle !== undefined
      ? { billing_cycle: opts.billingCycle } : {}),
    ...(opts.showChannels !== undefined
      ? { show_channels: opts.showChannels } : {}),
    ...(opts.columns !== undefined ? { columns: opts.columns } : {}),
  };
  const verdict = validateChannelEntryClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const,
    claim,
    layout: channelEntryLayout(claim),
    facade_ready: false as const,
    accepted: false as const,
    sellable: 0 as const,
    price: null,
    purchasable: false,
    summary_zh: claim.enabled
      ? channelEntrySummary(claim)
      : "渠道入口静止（减少动态）",
  };
}
