// Package page display (套餐页展示, 四档 2026-12-23 16:04
// 定版): free/entry/medium/advanced cards derived from the
// four-tier plan + admin tier config — capacity/device/group
// values follow config, never hardcoded (掌舵人: 所有档次
// 数值不要写死, 后期改数值不发版). Anchors are candidates,
// never final prices: price=null, purchasable=false until
// 掌舵人 opens payment.
import { planTierPricingTable } from "./tier-pricing-table-core";
import { planRegionPricing, REGION_PRICING_TIERS } from "./region-pricing-core";
import {
  defaultFlexiblePricing,
  quoteFlexiblePrice,
  validateFlexiblePricingConfig,
  type FlexiblePricingConfig,
  type FlexTerm,
} from "./flexible-pricing-core";
import {
  defaultTierConfig,
  planPackageFourTierWithConfig,
  tierConfigInvalidReasonZh,
  validateTierConfig,
  type TierConfig,
} from "./membership-tier-config-core";
import { planAdvancedTrial } from "./membership-trial-core";

const CHECKLIST: Array<[string, string]> = [
  ["buy_goods", "购买商品"],
  ["single_chat", "单聊"],
  ["iot_connect", "万物互联"],
  ["group_chat", "群聊"],
  ["matrix_group_chat", "矩阵群聊"],
  ["data_api", "数据接口"],
];

function capacityLabel(bytes: number | null): string | null {
  // Invalid config exposes no values at all — never a fake
  // "0 MB" derived from null (数值不写死, 失效不露假数).
  if (bytes === null) return null;
  // Exact only, same rule as cockpit numeric face: an admin-set
  // byte count must never render as a floating MB/GB fraction
  // (300MB+12345B is not "300.011... MB", 1025MB is not
  // "1.0009765625 GB"). Clean GB/MB keep the short label;
  // anything else shows the exact byte count the admin set.
  const gb = 1024 * 1024 * 1024;
  const mb = 1024 * 1024;
  if (bytes >= gb && (bytes * 10) % gb === 0) {
    const v = bytes / gb;
    return `${Number.isInteger(v) ? v : v.toFixed(1)} GB`;
  }
  if (bytes >= mb && bytes % mb === 0) return `${bytes / mb} MB`;
  return `${bytes} 字节`;
}

export interface PackagePageInput {
  admin?: boolean;
  iot_connect?: boolean;
  data_interface?: boolean;
  /** 1G expansion switch: distinguishes medium from entry. */
  storage_expanded?: boolean;
  /** Undefined = defaults; null = corrupt stored config (fail closed). */
  config?: TierConfig | null;
  /** Flexible pricing: undefined = defaults (price=null pending);
   *  null = corrupt stored pricing (fail closed, no fake price). */
  pricing?: FlexiblePricingConfig | null;
  /** Region tier for the quote; default developed (coefficient
   *  itself is admin-set in pricing, never hardcoded here).
   *  Billing country, when present, overrides this: region is
   *  derived from payment country, never self-reported/IP. */
  region_tier?: string;
  /** User billing (payment) country, ISO alpha-2. Derived via
   *  region-pricing single source; unknown/absent honestly
   *  defaults to developed + needs_classification. */
  billing_country?: string;
  /** Advanced 7d trial state (one per account ever): used
   *  blocks repeat even after expiry; expires_at drives
   *  active/expired naming on the advanced card. */
  trial_used?: boolean;
  trial_expires_at?: string | null;
  trial_prior_tier?: string;
  now?: string;
}

const INPUT_KEYS = new Set([
  "admin",
  "iot_connect",
  "data_interface",
  "storage_expanded",
  "config",
  "pricing",
  "region_tier",
  "billing_country",
  "trial_used",
  "trial_expires_at",
  "trial_prior_tier",
  "now",
]);

// Own-enumerable snapshot, read once: the input was bare-read
// all through the plan — an inherited admin:true (or inherited
// config/pricing/trial state) impersonated a declared caller
// state nobody passed, flipping getters judged one tier/config/
// pricing/region and rendered another, and hidden/symbol ghost
// keys were silently swallowed. Only own enumerable declared
// keys count; inherited fields read absent, inherited stray
// sellable/price stay ignored (price=null), ghost own keys keep
// the named unexpected_input_keys refusal with a bounded echo.
function snapshotPackagePageInput(raw: PackagePageInput): PackagePageInput {
  if (!raw || typeof raw !== "object" || Array.isArray(raw))
    throw new Error("bad_input");
  const snap: Record<string, unknown> = Object.create(null);
  const extra: string[] = [];
  for (const key of Reflect.ownKeys(raw)) {
    if (typeof key === "symbol") throw new Error("bad_input");
    const desc = Object.getOwnPropertyDescriptor(raw, key);
    if (!desc || !desc.enumerable) throw new Error("bad_input");
    if (!INPUT_KEYS.has(key)) { extra.push(key); continue; }
    try {
      snap[key] = "value" in desc ? desc.value : desc.get?.call(raw);
    } catch {
      throw new Error("bad_input");
    }
  }
  if (extra.length) {
    const echo = extra.slice(0, 8)
      .map((k) => (/^[A-Za-z0-9_]{1,64}$/.test(k) ? k : "?")).join(",");
    throw new Error(`unexpected_input_keys:${echo}`);
  }
  return snap as PackagePageInput;
}

export function planPackagePage(rawInput: PackagePageInput = {}) {
  // Exact input shape, same rule as the pinned envelope:
  // ghost sellable/purchasable/price/current_tier keys were
  // silently swallowed while the core planned price=null and
  // derived the tier itself — a caller believing its override
  // took effect. Non-object input is refused by name, never
  // a bare TypeError. Declared undefined optionals stay legal.
  const input = snapshotPackagePageInput(rawInput);
  for (const k of ["admin", "iot_connect", "data_interface", "storage_expanded"] as const) {
    if (input[k] !== undefined && typeof input[k] !== "boolean")
      throw new Error(`bad_entitlement:${k}`);
  }
  // Entry includes iot_connect (2 devices) too: iot alone is
  // entry, never medium — medium adds the 1G storage expansion
  // (and group chat). Deriving medium from iot alone showed an
  // entry user the medium card as 当前套餐, entry never current.
  const current_tier: "free" | "entry" | "medium" | "advanced" =
    input.admin === true || (input.iot_connect === true && input.data_interface === true)
      ? "advanced"
      : input.iot_connect === true && input.storage_expanded === true
        ? "medium"
        : input.iot_connect === true
          ? "entry"
          : "free";
  const config = (input.config === undefined
    ? defaultTierConfig()
    : input.config) as TierConfig;
  const verdict = validateTierConfig(config);
  const plan = planPackageFourTierWithConfig(config);
  const current_index = plan.tiers.findIndex((t: any) => t.tier === current_tier);
  // Flexible-pricing quote single source: cards carried
  // price:null hardcoded, so an admin-set monthly price in
  // the pricing backend never reached the page. Quote every
  // tier x term through quoteFlexiblePrice (same source as
  // order/renewal); unset legs stay honestly 价格待定, corrupt
  // pricing exposes no price at all. Setting a price never
  // opens payment: purchasable stays false, sellable 0.
  const pricing = input.pricing === undefined ? defaultFlexiblePricing() : input.pricing;
  const pricing_valid = pricing !== null && validateFlexiblePricingConfig(pricing).ok;
  // Region derivation single source: billing country (payment
  // country, anti-proxy) decides the coefficient tier through
  // planRegionPricing; a bare self-reported region_tier never
  // overrides it. Unknown/absent billing country honestly
  // defaults to developed and flags needs_classification —
  // never guessed into a cheaper tier.
  const region = (() => {
    if (typeof input.billing_country === "string" && input.billing_country.trim()) {
      const r = planRegionPricing({ country: input.billing_country });
      if (r.ok) {
        if (r.selected_tier)
          return { tier: r.selected_tier as string, country: (r as { country: string }).country, needs: false };
        return { tier: "developed", country: (r as { country: string }).country, needs: true };
      }
      return { tier: "developed", country: null, needs: true };
    }
    if (typeof input.region_tier === "string" && input.region_tier)
      return { tier: input.region_tier, country: null, needs: false };
    return { tier: "developed", country: null, needs: true };
  })();
  const region_tier = region.tier;
  const TERM_LABEL: Array<[FlexTerm, string]> = [
    ["monthly", "月付"], ["quarterly", "三个月付"],
    ["semiannual", "半年付"], ["annual", "年付"],
  ];
  const quoteFor = (tier: string) => !pricing_valid || !plan.config_valid ? null : TERM_LABEL.map(([term, label_zh]) => {
    const q = quoteFlexiblePrice(pricing as FlexiblePricingConfig,
      { tier: tier as never, term, region_tier, data_packs: [] });
    return { term, label_zh, price_cents: q.price_cents, pending_zh: q.pending_zh };
  });
  const cards = plan.tiers.map((t: any, i: number) => {
    const is_current = t.tier === current_tier;
    const quotes = quoteFor(t.tier);
    const capacity_label = capacityLabel(t.storage_quota_bytes);
    // Data line single source: the frontend rebuilt it and
    // the advanced finite-quota branch dropped 选择性单独
    // 购买 while medium kept it — advanced data read as
    // bundled against the 定版 selective single-buy. Quota
    // follows admin config; invalid config exposes no line.
    const data_line_zh = !plan.config_valid
      ? null
      : t.tier === "free"
        ? "数据头条浅层 · 无数据接口"
        : t.tier === "entry"
          ? `数据源${t.data_source_quota}个`
          : t.tier === "medium"
            ? t.data_source_quota == null
              ? "物联数据 · 数据源选择性单独购买"
              : `物联数据 · 数据源${t.data_source_quota}个 · 选择性单独购买`
            : t.data_source_quota == null
              ? "全部数据按类型 · 数据源选择性单独购买"
              : `全部数据 · 数据源${t.data_source_quota}个 · 选择性单独购买`;
    return {
      tier: t.tier,
      label_zh: t.label_zh,
      audience_zh: t.audience_zh,
      audience_line_zh: `适合：${t.audience_zh}`,
      capacity_label,
      storage_quota_bytes: t.storage_quota_bytes,
      iot_device_quota: t.iot_device_quota,
      group_quota: t.group_quota,
      data_source_quota: t.data_source_quota ?? null,
      data_mode: t.data?.mode ?? null,
      data_line_zh,
      // Quota line single source: capacity/device/group/data
      // was the last line rebuilt in the frontend, unpinned
      // against the card — a drift could drop the device or
      // group counts the admin set. Values follow config
      // (改数值不发版); invalid config exposes no line.
      quota_line_zh: plan.config_valid
        ? `${capacity_label} · ${t.iot_device_quota}台设备 · ${t.group_quota}个群 · ${data_line_zh}`
        : null,
      candidate_anchor_band_usd_monthly: plan.config_valid ? t.candidate_anchor_band_usd_monthly : null,
      // Anchor line single source: the frontend rebuilt it
      // (参考锚 band + annual pair + 价格待定 / 免费), unpinned
      // against the card — a drift could drop the 价格待定
      // suffix and read the candidate anchor as final price.
      // Free is fixed zero, never pending; invalid config
      // exposes no line.
      anchor_line_zh: !plan.config_valid
        ? null
        : t.candidate_anchor_band_usd_monthly
          ? `参考锚 $${t.candidate_anchor_band_usd_monthly.low}–$${t.candidate_anchor_band_usd_monthly.high}/月 · 年付付10用12 · ${t.price_cents == null ? "价格待定" : "尚未开售"}`
          : "免费",
      anchor_is_final_price: false as const,
      // Configured monthly price single source: plan tiers
      // carry the admin-set monthly_cents, but the card
      // dropped it — after the admin sets a monthly price
      // the card still read only candidate anchor + 价格待定,
      // drifting from the tier-config face (月价已设定N/3档).
      // Name it per card (改数值不发版); free fixed zero,
      // unset honestly pending, invalid config none. Still
      // not on sale: price=null, purchasable=false.
      configured_monthly_cents: plan.config_valid ? t.price_cents : null,
      configured_monthly_price_zh: !plan.config_valid
        ? null
        : t.tier === "free"
          ? "月价固定为零"
          : t.price_cents == null
            ? "月价待设定"
            : `月价已设定${t.price_cents}美分/月（尚未开售）`,
      checklist: CHECKLIST.map(([key, label_zh]) => ({
        key,
        label_zh,
        included: Array.isArray(t.features) && t.features.includes(key),
      })),
      // Checklist line single source: boolean-only checklist
      // left the frontend rebuilding ✓/— symbols, with no
      // Chinese line naming included/excluded features to
      // reconcile against the superset. Features do not
      // depend on config numerics, so invalid config still
      // names it; all-included carries no empty 不包含 tail.
      checklist_line_zh: (() => {
        const inc = CHECKLIST.filter(([k]) => Array.isArray(t.features) && t.features.includes(k)).map(([, l]) => l);
        const exc = CHECKLIST.filter(([k]) => !(Array.isArray(t.features) && t.features.includes(k))).map(([, l]) => l);
        return `包含：${inc.join("、")}` + (exc.length ? ` · 不包含：${exc.join("、")}` : "");
      })(),
      // Recommend medium only below it: an advanced user was
      // "recommended" a downgrade, a medium user saw 当前+推荐
      // double badges. Free/entry keep the 推荐 guidance.
      recommended:
        plan.config_valid &&
        t.tier === "medium" &&
        (current_tier === "free" || current_tier === "entry"),
      is_current,
      // Relation to current tier single source: lower cards
      // carried the same 价格待定/免费档 CTA as the upgrade
      // card, reading as a separate purchase — against the
      // superset rule (高档包含低档所有功能). Name it:
      // current / already included / above current. Depends
      // on entitlement only, so invalid config still names it.
      relation_zh: is_current
        ? "当前套餐"
        : i < current_index
          ? "已包含在当前套餐内"
          : "高于当前套餐",
      // Upgrade gain single source: higher cards listed only
      // their own quotas, so what upgrading actually gains
      // over the current tier was named nowhere and users had
      // to subtract card by card. Derive the delta from config
      // values (改数值不发版, monotonic superset so never
      // negative); current/lower honestly null (already
      // included, never a downgrade pitch), invalid config
      // null (no fake numbers). Data quota null = unlimited:
      // finite→unlimited and both-unlimited named in words.
      // Feature gain rides the same line: numeric deltas alone
      // never named what a higher tier unlocks (entry 万物
      // 互联, medium 群聊, advanced 矩阵群聊/数据接口), left
      // to diffing checklists card by card.
      vs_current_line_zh: (() => {
        if (!plan.config_valid || i <= current_index) return null;
        const cur = plan.tiers[current_index];
        if (cur.storage_quota_bytes === null || cur.iot_device_quota === null || cur.group_quota === null) return null;
        const curDataQuota = cur.data_source_quota;
        const data =
          t.data_source_quota == null
            ? cur.data_source_quota == null
              ? "数据源同为不限量"
              : "数据源不限量"
            : curDataQuota === null ? "数据源不限量" : `数据源+${t.data_source_quota - curDataQuota}个`;
        const gained = CHECKLIST.filter(
          ([k]) =>
            Array.isArray(t.features) && t.features.includes(k) &&
            !(Array.isArray(cur.features) && (cur.features as readonly string[]).includes(k)),
        ).map(([, l]) => l);
        return (
          `比当前多：容量+${capacityLabel(t.storage_quota_bytes - cur.storage_quota_bytes)}` +
          ` · 设备+${t.iot_device_quota - cur.iot_device_quota}台` +
          ` · 群+${t.group_quota - cur.group_quota}个 · ${data}` +
          (gained.length ? ` · 新增功能：${gained.join("、")}` : "")
        );
      })(),
      // Monthly + term prices from the quote single source;
      // frontend renders price_line_zh, never computes. Free
      // honest 0, unset honest null + 价格待定, corrupt pricing
      // null line (no fake price). Invalid tier config still
      // Invalid tier config exposes none, same as quotas.
      monthly_price_cents: quotes ? quotes[0].price_cents : null,
      term_prices: quotes,
      price_line_zh: (() => {
        const q = quotes;
        if (!q) return null;
        if (t.tier === "free") return "免费 · 未开售";
        return q.map((x) => x.price_cents === null
          ? `${x.label_zh}价格待定`
          : `${x.term === "monthly" ? "月价" : x.label_zh}${x.price_cents}美分`).join(" · ") + " · 未开售";
      })(),
      cta: {
        // Free tier monthly price is fixed zero, never pending:
        // a non-current free card must not carry the paid
        // cards' 价格待定 (page rendered "免费 · 价格待定").
        label_zh: is_current
          ? "当前套餐"
          : t.tier === "free"
            ? "免费档"
            : (plan.config_valid && t.price_cents != null) || quotes?.[0].price_cents != null
              ? "尚未开售"
              : "价格待定",
        disabled: true as const,
      },
      // Advanced trial entry single source (高级档7天试用):
      // only the advanced card carries it; state derives
      // from trial core (eligible/active/expired/used/
      // already_advanced), repeat blocked after expiry.
      trial: t.tier === "advanced"
        ? planAdvancedTrial({
            current_tier,
            trial_used: input.trial_used === true,
            trial_expires_at: input.trial_expires_at ?? null,
            prior_tier: input.trial_prior_tier,
            now: input.now,
          })
        : null,
      // Order entry single source: the card button must name
      // the sku place_order gates on (tier:<tier>, same naming
      // as flexible-pricing legs) or the frontend invents its
      // own mapping and drifts from the backend gate. Free
      // honestly null (no order for the free tier); invalid
      // config still names it (structure, not numerics).
      // Entry exists, sale does not: price=null,
      // purchasable=false, gate rejects until payment opens.
      order_sku: t.tier === "free" ? null : `tier:${t.tier}`,
      price: null,
      purchasable: false as const,
    };
  });
  return {
    ok: true as const,
    state: (plan.config_valid ? "price_pending" : "config_invalid") as
      | "price_pending"
      | "config_invalid",
    // State was machine-only: the summary named config
    // numerics but never the sale state in words, so
    // "not yet on sale" lived only in disabled buttons.
    // Name it single source; both states are honestly
    // not-on-sale until 掌舵人 opens payment (price=null).
    state_zh: plan.config_valid
      ? "套餐状态：价格待定，尚未开售"
      : "套餐状态：数值配置无效，尚未开售",
    config_invalid_reason: verdict.ok ? null : verdict.reason,
    config_invalid_reason_zh: verdict.ok ? null : tierConfigInvalidReasonZh(verdict.reason),
    summary_zh: plan.config_valid
      ? "四档数值由管理员后台设置，改完即生效，不用重新发布版本"
      : "数值配置无效，套餐数值暂不显示，不露写死数值",
    current_tier,
    // Current tier was machine-only at top level: the page
    // named it nowhere in words except a badge on one card,
    // so the summary could not be reconciled against the
    // entitlement derivation. Name it from the current card
    // single source; invalid config still names it (the
    // derivation does not depend on tier config numerics).
    current_tier_zh: `当前套餐：${cards.find((c) => c.is_current)!.label_zh}`,
    // Recommendation lived only as a badge on the medium
    // card: the summary never named the recommended tier, so
    // it could not be reconciled against current_tier.
    // Derive from the card badge single source — medium only
    // below it, honestly null at/above it and invalid config.
    recommended_tier: cards.find((c) => c.recommended)?.tier ?? null,
    recommended_tier_zh: cards.find((c) => c.recommended)
      ? `推荐套餐：${cards.find((c) => c.recommended)!.label_zh}`
      : null,
    // Recommendation distance was named nowhere: a free user
    // is recommended medium while the next tier is entry, so
    // the recommendation silently skips a tier. Derive from
    // the card badge single source — distance above current,
    // naming skipped tiers; honestly null with no badge.
    recommended_tiers_above: cards.findIndex((c) => c.recommended) >= 0
      ? cards.findIndex((c) => c.recommended) - current_index
      : null,
    recommended_tiers_above_zh: (() => {
      const rec = cards.findIndex((c) => c.recommended);
      if (rec < 0) return null;
      const dist = rec - current_index;
      if (dist === 1) return "推荐套餐即下一档";
      const skipped = cards.slice(current_index + 1, rec).map((c) => c.label_zh).join("、");
      return `推荐套餐在当前之上${dist}档（跳过${skipped}）`;
    })(),
    // Next tier was named nowhere: a free user is recommended
    // medium yet the adjacent entry tier never appears as the
    // upgrade path, and advanced gets no "already highest".
    // Derive from card order single source; entitlement only,
    // so invalid config still names it.
    next_tier: cards[current_index + 1]?.tier ?? null,
    next_tier_zh: cards[current_index + 1]
      ? `下一档：${cards[current_index + 1].label_zh}`
      : "已是最高档",
    // Tiers above current was named nowhere: free (three
    // upgrades to advanced) and medium (one) both read as
    // merely "has a next tier", so the upgrade path length
    // was invisible. Derive from card order single source;
    // entitlement only, invalid config still names it.
    tiers_above_current: cards.length - 1 - current_index,
    tiers_above_current_zh:
      cards.length - 1 - current_index > 0
        ? `还可升${cards.length - 1 - current_index}档到${cards[cards.length - 1].label_zh}`
        : "已是最高档，无更高档位",
    // Tiers below current was named nowhere at top level:
    // lower cards each say 已包含, but the included set as a
    // whole (superset rule 高档包含低档所有功能) could not be
    // reconciled at a glance. Derive count + labels from card
    // order single source; entitlement only, invalid config
    // still names it, free honestly zero.
    tiers_below_current: current_index,
    tiers_below_current_zh:
      current_index > 0
        ? `已包含以下${current_index}档：${cards
            .slice(0, current_index)
            .map((c) => c.label_zh)
            .join("、")}`
        : "无更低档位",
    cards,
    annual: plan.config_valid ? planTierPricingTable().annual : null,
    // 四档时效 (月付/三个月付/半年付/年付) from the pricing
    // table single source: the page only exposed the annual
    // pair, quarterly/semiannual never reached users. Exact
    // shape, no spread; quarterly/semiannual months_paid stays
    // null (discount pending, never invented). Invalid config
    // exposes no terms, same as annual.
    billing_terms: plan.config_valid
      ? planTierPricingTable().billing_terms.map((t) => ({
          term: t.term,
          label_zh: t.label_zh,
          months_paid: t.months_paid,
          months_granted: t.months_granted,
          discount_pending_pricing: t.discount_pending_pricing,
          prepaid_future_money: t.prepaid_future_money,
          price: null,
          purchasable: false as const,
        }))
      : [],
    // Terms line single source: the frontend rebuilt it and
    // dropped months_granted for discount-pending terms
    // ("三个月付折扣待定" never said 用3个月). Backend names
    // granted months for every term; pending discount stays
    // honestly pending. Invalid config exposes no line.
    billing_terms_zh: plan.config_valid
      ? planTierPricingTable().billing_terms
          .map((t) =>
            t.discount_pending_pricing
              ? `${t.label_zh}用${t.months_granted}个月折扣待定`
              : `${t.label_zh}付${t.months_paid}用${t.months_granted}个月`,
          )
          .join(" · ") + " · 价格待定"
      : null,
    // Addons are a separate extra-charge section, never part
    // of any tier: heading/count say so, each addon carries
    // the same disabled 价格待定 CTA as the cards so it never
    // reads as purchasable. Invalid config exposes no section.
    addons_heading_zh: plan.config_valid
      ? "附加项 · 另外收费（不含在任何档位内）"
      : null,
    addon_count: plan.config_valid ? planTierPricingTable().addons.length : 0,
    // Count was machine-only; summary makes the section size
    // visible in the same words the frontend pins. Invalid
    // config exposes no summary (no fake section).
    addons_summary_zh: plan.config_valid
      ? `共${planTierPricingTable().addons.length}项附加项 · 另外收费 · ${
          pricing_valid && planTierPricingTable().addons.every(
            (a) => ((pricing as FlexiblePricingConfig).addon_monthly_cents ?? {})[a.sku] != null)
            ? "尚未开售" : "价格待定"}`
      : null,
    addons: plan.config_valid
      ? planTierPricingTable().addons.map((a) => ({
          // Exact shape, no spread: a future pricing-table field
          // must not leak onto the page unreviewed (ghost keys
          // could read as sellable/free while price=null).
          sku: a.sku,
          label_zh: a.label_zh,
          // Shop/ads shared one merchant note and read as the
          // same thing; each addon says what it actually is.
          description_zh:
            a.sku === "virtual_shop"
              ? "在虚拟世界开店卖商品"
              : "在虚拟世界投放广告",
          switch_kind: a.switch_kind,
          note_zh: a.note_zh,
          eligibility_zh: a.eligibility_zh,
          extra_charge: a.extra_charge,
          included_in_tiers: a.included_in_tiers,
          // Merchant addon price single source: admin-set in
          // flexible pricing (addon leg, 改数值不发版); unset or
          // corrupt pricing honestly pending, priced still
          // 尚未开售 (sellable=0), never purchasable here.
          configured_monthly_cents: pricing_valid
            ? ((pricing as FlexiblePricingConfig).addon_monthly_cents ?? {})[a.sku] ?? null
            : null,
          price_zh: pricing_valid &&
              ((pricing as FlexiblePricingConfig).addon_monthly_cents ?? {})[a.sku] != null
            ? `${((pricing as FlexiblePricingConfig).addon_monthly_cents ?? {})[a.sku]}美分/月（尚未开售）`
            : "价格待定",
          order_sku: a.sku,
          price: null,
          purchasable: false as const,
          cta: { label_zh: pricing_valid &&
              ((pricing as FlexiblePricingConfig).addon_monthly_cents ?? {})[a.sku] != null
              ? "尚未开售" : "价格待定", disabled: true as const },
        }))
      : [],
    // Data-pack single-buy entry (数据包单独购买, 四档定版):
    // pricing config carried data_pack_monthly_cents and the
    // quote gated tier eligibility, but the page listed no
    // packs and place_order knew no pack sku — medium/
    // advanced selective single-buy and entry one-source had
    // no entry. List derives from the same pricing config
    // (admin adds/prices packs, 改数值不发版); unset pack
    // price honestly pending, corrupt pricing/config lists
    // none. Entry exists, sale does not: price=null.
    data_packs_heading_zh: plan.config_valid && pricing_valid
      ? "数据包 · 单独购买（选择性）" : null,
    data_pack_count: plan.config_valid && pricing_valid
      ? Object.keys((pricing as FlexiblePricingConfig).data_pack_monthly_cents).length : 0,
    data_packs_summary_zh: !plan.config_valid || !pricing_valid ? null
      : Object.keys((pricing as FlexiblePricingConfig).data_pack_monthly_cents).length === 0
        ? "暂无数据包上架 · 管理员设定后显示"
        : `共${Object.keys((pricing as FlexiblePricingConfig).data_pack_monthly_cents).length}个数据包 · 单独购买 · 尚未开售`,
    data_packs: plan.config_valid && pricing_valid
      ? Object.entries((pricing as FlexiblePricingConfig).data_pack_monthly_cents)
          .sort(([a], [b]) => a.localeCompare(b))
          .map(([pack, cents]) => ({
            pack,
            order_sku: `pack:${pack}`,
            monthly_cents: cents,
            price_zh: cents == null ? "价格待定" : `${cents}美分/月（尚未开售）`,
            eligibility_zh: "入门选1个数据源 · 中级/高级选择性单独购买",
            eligible_for_current: current_tier !== "free",
            price: null,
            purchasable: false as const,
            cta: { label_zh: cents == null ? "价格待定" : "尚未开售", disabled: true as const },
          }))
      : [],
    region_tier,
    region_tier_zh: REGION_PRICING_TIERS.find((t) => t.tier === region_tier)?.label_zh ?? null,
    region_basis: "billing_country" as const,
    billing_country: region.country,
    region_needs_classification: region.needs,
    pricing_config_version: pricing_valid ? (pricing as FlexiblePricingConfig).version : null,
    pricing_valid,
    config_version: plan.config_version,
    // Version was machine-only and never rendered: card
    // values follow the admin config (改数值不发版), so the
    // page must name which config version it shows or an
    // admin edit cannot be reconciled against it. Invalid
    // config exposes no version line (no fake version).
    config_version_zh: plan.config_valid
      ? `数值配置版本${plan.config_version}`
      : null,
    config_valid: plan.config_valid,
    price: null,
    purchasable: false as const,
    sellable: 0 as const,
  };
}
