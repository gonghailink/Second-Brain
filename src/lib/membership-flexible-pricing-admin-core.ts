// Admin backend face for flexible pricing (灵活定价后台).
//
// 掌舵人 2026-12-23 16:16 价格灵活设置 + 16:30 改数值不发版.
// The pricing core (adminSetPrice) and its D1 store landed with
// no consumer at all — an admin had no route to actually set a
// price, so 改数值不发版 held only in tests. This is the
// mother-internal admin route behind them, same road as the
// tier numeric config backend:
//   GET  /cockpit/admin/api/membership/flexible-pricing  read
//   POST /cockpit/admin/api/membership/flexible-pricing  set one
// Admin-only (the /cockpit/admin gate already forbids members;
// re-checked here on the effective users-row session). Actor
// and timestamp are server-side — the client sends only
// field/value/reason and an optional expected_version lock.
// A corrupt stored row refuses 503 config_invalid and is never
// overwritten. Setting a price never opens payment:
// price=null, purchasable=false, sellable=0 until the reserved
// payment opening.
import type { CockpitSession } from "./cockpit-gate-core";
import { readBodyCappedUtf8 } from "./membership-firewall";
import {
  adminSetPrice,
  adminSetPrices,
  defaultFlexiblePricing,
  validateFlexiblePricingConfig,
  type FlexiblePricingConfig,
} from "./flexible-pricing-core";
import { REGION_PRICING_TIERS } from "./region-pricing-core";

export const FLEXIBLE_PRICING_ADMIN_PATH =
  "/cockpit/admin/api/membership/flexible-pricing";

export interface FlexiblePricingAdminDeps {
  /** Stored config, or null when never set (defaults apply). */
  loadConfig: () => Promise<FlexiblePricingConfig | null>;
  saveConfig: (
    config: FlexiblePricingConfig,
    expectedVersion?: number,
  ) => Promise<void>;
  /** Server clock for the audit timestamp; injectable for tests. */
  now?: () => string;
  /** Re-read account row (role from row, not login snapshot). */
  resolveEffectiveSession?: (
    session: CockpitSession,
  ) => Promise<CockpitSession | null>;
}

const MAX_BODY_BYTES = 16384;

const REASON_ZH: Record<string, string> = {
  unauthorized: "未登录，不能修改价格",
  admin_only: "只有管理员能修改价格",
  method_not_allowed: "请求方法不对",
  config_unavailable: "价格配置暂时读不到，未作修改",
  config_invalid: "价格配置已损坏，拒绝覆盖，请先核查",
  body_too_large: "提交内容太大",
  body_invalid: "提交内容格式不对",
  version_conflict: "配置版本已变化，请刷新后重试",
  config_save_failed: "价格保存失败，未生效",
  input_invalid: "提交内容不完整",
  audit_attribution_required: "改动必须留痕，署名和理由不能为空",
  audit_time_invalid: "改动时间不对",
  unknown_field: "字段不存在，不能修改",
  invalid_price: "价格数值不合法",
  invalid_term_discount: "时效折扣数值不合法",
  invalid_coefficient: "地区系数数值不合法",
  free_tier_fixed_zero: "免费档月价固定为零，不能修改",
  monthly_fixed_one: "月付付1用1固定，不能修改",
  price_unchanged: "数值未变化，不重复留痕",
  tier_price_monotonicity_broken: "高档月价不能低于低档",
  term_discount_monotonicity_broken: "长周期每用月不能比短周期贵",
  region_coefficient_monotonicity_broken: "低收入地区系数不能高于发达地区",
  duplicate_field: "同一字段在批量里重复，不能修改",
  clock_unavailable: "服务器时间暂时读不到，未作修改",
  session_unavailable: "账号信息暂时读不到，未作修改",
};
function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "content-type": "application/json",
      "cache-control": "private, no-store",
    },
  });
}
function fail(status: number, reason: string, extra: object = {}): Response {
  return json(status, {
    ok: false, reason,
    reason_zh: REASON_ZH[reason] ?? "价格修改被拒绝",
    price: null, purchasable: false, sellable: 0,
    ...extra,
  });
}

const TIER_ZH = { entry: "入门档", medium: "中级档", advanced: "高级档" } as const;
const TERM_ZH = {
  monthly: "月付", quarterly: "三个月付",
  semiannual: "半年付", annual: "年付",
} as const;

// Latest-change zh single source, same road as the tier-config
// backend (audit_count/audit_latest): the face returned only the
// raw audit chain inside config, so the admin had to parse
// field keys (region:low) and raw values to see what last
// changed, and a null new value read as zero/missing instead of
// 改回待定. Derive from the audit tail itself; no audit is an
// honest null, never an invented entry.
function fieldZhOf(field: string): string {
  const [kind, key] = field.split(":");
  return kind === "tier" ? `${TIER_ZH[key as keyof typeof TIER_ZH] ?? "未知档位"}月价`
    : kind === "pack" ? `数据包${key}月价`
    : kind === "addon" ? `${key === "virtual_shop" ? "虚拟世界店铺" : key === "virtual_ads" ? "广告位" : "未知附加项"}月价`
    : kind === "term" ? `${TERM_ZH[key.replace(/_months_paid$/, "") as keyof typeof TERM_ZH] ?? "未知时效"}付月数`
    : kind === "region" ? `${REGION_PRICING_TIERS.find((t) => t.tier === key)?.label_zh ?? "未知地区"}系数`
    : "未知字段";
}
function valueZhOf(field: string, v: number | null): string {
  const kind = field.split(":")[0];
  return v === null ? "待定"
    : kind === "tier" || kind === "pack" || kind === "addon" ? `${v}美分`
    : String(v);
}
function auditLatestZh(config: FlexiblePricingConfig) {
  const a = config.audit[config.audit.length - 1];
  return {
    ...a,
    summary_zh: `最近改动：${fieldZhOf(a.field)} ${valueZhOf(a.field, a.old_value)} 改为 ${valueZhOf(a.field, a.new_value)}，理由：${a.reason}`,
  };
}

function face(config: FlexiblePricingConfig, source: "default" | "stored") {
  // Pending summary single source: the old summary counted only
  // priced tiers, so "已定价3档" read as ready while quarterly/
  // semiannual terms and null-priced packs still quote
  // price_pending. Name every pending leg from the config
  // itself; counts derive from the same lists, never restated.
  const pendingTiers = (Object.keys(TIER_ZH) as (keyof typeof TIER_ZH)[])
    .filter((t) => config.tier_monthly_cents[t] === null);
  const packEntries = Object.entries(config.data_pack_monthly_cents);
  const pendingPacks = packEntries.filter(([, v]) => v === null).map(([k]) => k);
  const addonEntries = Object.entries(config.addon_monthly_cents ?? { virtual_shop: null, virtual_ads: null });
  const pendingAddons = addonEntries.filter(([, v]) => v === null).map(([k]) => k);
  const pendingTerms = (Object.keys(TERM_ZH) as (keyof typeof TERM_ZH)[])
    .filter((t) => config.term_months_paid[t] === null);
  const priced = 3 - pendingTiers.length;
  const pendingZh = [
    ...pendingTiers.map((t) => `${TIER_ZH[t]}价格待定`),
    ...pendingTerms.map((t) => `${TERM_ZH[t]}时效待定`),
    ...pendingPacks.map((k) => `数据包${k}价格待定`),
    ...pendingAddons.map((k) => `${k === "virtual_shop" ? "虚拟世界店铺" : "广告位"}价格待定`),
  ].join(" · ");
  // Pending legs machine list, same naming as the quote face
  // (pending_legs tier:/term:/pack:): the admin face carried
  // only counts and a zh string, so a consumer rendering the
  // set-forms had to re-scan the config for nulls and rebuild
  // the leg order itself, free to drift from the counts/zh
  // beside it. Derive all three lists here, once; counts and
  // zh already derive from the same lists.
  const pendingLegs = [
    ...pendingTiers.map((t) => `tier:${t}`),
    ...pendingTerms.map((t) => `term:${t}`),
    ...pendingPacks.map((k) => `pack:${k}`),
    ...pendingAddons.map((k) => `addon:${k}`),
  ];
  // Priced legs complement, same road as the tier-config
  // backend configured/unconfigured pair: pending legs got a
  // machine list, priced legs stayed counts only, so a
  // consumer rendering the set-forms still had to re-scan the
  // config for non-nulls to name what is already priced, free
  // to drift from the pending list beside it. Derive both
  // sides from the same config read; priced + pending is the
  // whole leg set, and a leg cleared back to null leaves the
  // priced list the same round it rejoins pending.
  const pricedTiers = (Object.keys(TIER_ZH) as (keyof typeof TIER_ZH)[])
    .filter((t) => config.tier_monthly_cents[t] !== null);
  const pricedTerms = (Object.keys(TERM_ZH) as (keyof typeof TERM_ZH)[])
    .filter((t) => config.term_months_paid[t] !== null);
  const pricedPacks = packEntries.filter(([, v]) => v !== null).map(([k]) => k);
  const pricedAddons = addonEntries.filter(([, v]) => v !== null).map(([k]) => k);
  const pricedLegs = [
    ...pricedTiers.map((t) => `tier:${t}`),
    ...pricedTerms.map((t) => `term:${t}`),
    ...pricedPacks.map((k) => `pack:${k}`),
    ...pricedAddons.map((k) => `addon:${k}`),
  ];
  const pricedZh = [
    ...pricedTiers.map((t) => `${TIER_ZH[t]}已定价`),
    ...pricedTerms.map((t) => `${TERM_ZH[t]}时效已定`),
    ...pricedPacks.map((k) => `数据包${k}已定价`),
    ...pricedAddons.map((k) => `${k === "virtual_shop" ? "虚拟世界店铺" : "广告位"}已定价`),
  ].join(" · ");
  // Ever/never-changed legs, same road as the tier-config
  // backend ever/never pair: priced/pending name only the
  // current state, so a leg priced then cleared back to null
  // reads identical to one never touched — the admin cannot
  // tell 待定-because-cleared from 待定-because-never-set, and
  // region coefficients (never pending, never priced legs)
  // are invisible to both lists. Derive from the audit chain
  // itself (term audit fields carry _months_paid; leg naming
  // strips it to match pending/priced legs); never is the
  // complement over the whole leg universe incl. regions.
  const legOfAuditField = (field: string): string => {
    const [kind, key] = field.split(":");
    return kind === "term"
      ? `term:${key.replace(/_months_paid$/, "")}` : field;
  };
  const everSet = new Set(config.audit.map((a) => legOfAuditField(a.field)));
  const allLegs = [
    ...(Object.keys(TIER_ZH) as string[]).map((t) => `tier:${t}`),
    ...(Object.keys(TERM_ZH) as string[]).map((t) => `term:${t}`),
    ...packEntries.map(([k]) => `pack:${k}`),
    ...addonEntries.map(([k]) => `addon:${k}`),
    ...REGION_PRICING_TIERS.map((t) => `region:${t.tier}`),
  ];
  const everChangedLegs = allLegs.filter((l) => everSet.has(l));
  const neverChangedLegs = allLegs.filter((l) => !everSet.has(l));
  const legZh = (leg: string): string => {
    const [kind, key] = leg.split(":");
    return fieldZhOf(kind === "term" ? `term:${key}_months_paid` : leg);
  };
  return {
    ok: true,
    source,
    config,
    config_version: config.version,
    priced_tier_count: priced,
    pending_tier_count: pendingTiers.length,
    priced_pack_count: packEntries.length - pendingPacks.length,
    pending_pack_count: pendingPacks.length,
    priced_addon_count: addonEntries.length - pendingAddons.length,
    pending_addon_count: pendingAddons.length,
    pending_addons: pendingAddons,
    priced_addons: pricedAddons,
    pending_term_count: pendingTerms.length,
    pending_tiers: pendingTiers,
    pending_terms: pendingTerms,
    pending_packs: pendingPacks,
    pending_legs: pendingLegs,
    pending_leg_count: pendingLegs.length,
    pending_zh: pendingZh,
    priced_tiers: pricedTiers,
    priced_terms: pricedTerms,
    priced_packs: pricedPacks,
    priced_legs: pricedLegs,
    priced_leg_count: pricedLegs.length,
    priced_zh: pricedZh,
    ever_changed_legs: everChangedLegs,
    ever_changed_leg_count: everChangedLegs.length,
    ever_changed_zh: everChangedLegs.map((l) => `${legZh(l)}曾改`).join(" · "),
    never_changed_legs: neverChangedLegs,
    never_changed_leg_count: neverChangedLegs.length,
    never_changed_zh: neverChangedLegs.map((l) => `${legZh(l)}从未改`).join(" · "),
    audit_count: config.audit.length,
    audit_latest: config.audit.length ? auditLatestZh(config) : null,
    summary_zh: (priced === 0
      ? "四档价格待定"
      : `已定价${priced}档`) +
      `，时效待定${pendingTerms.length}项，数据包待定${pendingPacks.length}个，店铺广告待定${pendingAddons.length}项，改数值不发版，未开售`,
    price: null,
    purchasable: false,
    sellable: 0,
  };
}

// Server clock is server-generated, never client input: a
// throwing/garbage clock is a server fault (503), never a
// client 400 blaming the admin. Same road as tier-config.
function serverNow(deps: FlexiblePricingAdminDeps): string | null {
  let at: unknown;
  try {
    at = deps.now ? deps.now() : new Date().toISOString();
  } catch {
    return null;
  }
  if (typeof at !== "string" || !at || at !== at.trim()) return null;
  return at;
}

export async function handleFlexiblePricingAdminRoute(
  request: Request,
  session: CockpitSession | null,
  deps: FlexiblePricingAdminDeps,
): Promise<Response> {
  if (!session) return fail(401, "unauthorized");
  let effective: CockpitSession | null;
  try {
    effective = deps.resolveEffectiveSession
      ? await deps.resolveEffectiveSession(session)
      : session;
  } catch {
    return fail(503, "session_unavailable");
  }
  if (!effective) return fail(401, "unauthorized");
  if (effective.role !== "admin") return fail(403, "admin_only");
  if (request.method !== "GET" && request.method !== "POST") {
    return fail(405, "method_not_allowed");
  }

  let stored: FlexiblePricingConfig | null;
  try {
    stored = await deps.loadConfig();
  } catch (e) {
    // Corrupt row is damaged, not temporarily unreadable:
    // name it so the admin核查 instead of retrying; never
    // overwritten either way.
    return e instanceof Error &&
        e.message === "flexible_pricing_stored_invalid"
      ? fail(503, "config_invalid")
      : fail(503, "config_unavailable");
  }
  const source = stored === null ? "default" : "stored";
  const config = stored ?? defaultFlexiblePricing();
  if (!validateFlexiblePricingConfig(config).ok) {
    return fail(503, "config_invalid");
  }
  if (request.method === "GET") return json(200, face(config, source));

  const read = await readBodyCappedUtf8(request, MAX_BODY_BYTES);
  if (!read.ok) {
    return read.error === "body_too_large"
      ? fail(413, "body_too_large")
      : fail(400, "body_invalid");
  }
  const raw = read.text;
  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return fail(400, "body_invalid");
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return fail(400, "body_invalid");
  }
  const bb = body as Record<string, unknown>;
  const keys = Object.keys(bb);
  // Single {field,value} or batch {changes:[{field,value}]}
  // (atomic whole repricing); both at once is ambiguous.
  const isBatch = keys.includes("changes");
  const allowed = isBatch
    ? ["changes", "reason", "expected_version", "preview"]
    : ["field", "value", "reason", "expected_version", "preview"];
  const changeShape = (c: unknown): boolean =>
    !!c && typeof c === "object" && !Array.isArray(c) &&
    Object.keys(c as object).length === 2 &&
    typeof (c as Record<string, unknown>).field === "string" &&
    ((c as Record<string, unknown>).value === null ||
      typeof (c as Record<string, unknown>).value === "number");
  if (keys.some((k) => !allowed.includes(k)) ||
      typeof bb.reason !== "string" ||
      (isBatch
        ? !Array.isArray(bb.changes) || bb.changes.length === 0 ||
          !bb.changes.every(changeShape)
        : !["field", "value"].every((k) => keys.includes(k)) ||
          typeof bb.field !== "string" ||
          (bb.value !== null && typeof bb.value !== "number")) ||
      (bb.preview !== undefined && typeof bb.preview !== "boolean") ||
      (bb.expected_version !== undefined &&
        (!Number.isSafeInteger(bb.expected_version) ||
          (bb.expected_version as number) < 0))) {
    return fail(400, "body_invalid");
  }
  if (bb.expected_version !== undefined &&
      bb.expected_version !== config.version) {
    return fail(409, "version_conflict", { config_version: config.version });
  }
  const at = serverNow(deps);
  if (at === null) return fail(503, "clock_unavailable");
  const applied = isBatch
    ? adminSetPrices(config, {
        actor_is_admin: true,
        actor: effective.userId,
        changes: (bb.changes as { field: string; value: number | null }[])
          .map((c) => ({ field: c.field, price_cents: c.value })),
        at,
        reason: bb.reason,
      })
    : adminSetPrice(config, {
        actor_is_admin: true,
        actor: effective.userId,
        field: bb.field as string,
        price_cents: bb.value as number | null,
        at,
        reason: bb.reason,
      });
  if (!applied.ok) {
    if (applied.reason === "audit_time_invalid") {
      return fail(503, "clock_unavailable");
    }
    const failedField = "failed_field" in applied ? applied.failed_field : undefined;
    return fail(400, applied.reason,
      failedField ? { failed_field: failedField } : {});
  }
  // Preview (照数值配置后台单值/批量预览同路): the tier-config
  // backend lets the admin see the diff before saving, flexible
  // pricing did not — a whole repricing was applied blind, and a
  // monotonicity refusal only surfaced after submit. Preview
  // runs the same core gate on a working copy and returns the
  // would-be face (pending legs/counts after the change) marked
  // 未生效/未保存; nothing is saved, no audit lands, and the
  // stored config/version stay untouched until a real submit.
  if (bb.preview === true) {
    const would = face(applied.config, source);
    // Per-change diff, same road as the tier-config preview:
    // the would-be face alone forced the admin to diff the
    // whole config by hand to see what a repricing actually
    // changes — old/new per field and raise/lower/set/clear
    // direction were nowhere named. Derive from the new audit
    // entries the core just wrote on the working copy (single
    // source, never re-derived from the request), so preview
    // and the eventual real submit describe the same changes.
    const previewChanges = applied.config.audit
      .slice(config.audit.length)
      .map((a) => {
        const direction = a.old_value === null ? "set"
          : a.new_value === null ? "clear"
          : a.new_value > a.old_value ? "raise" : "lower";
        return {
          field: a.field,
          old_value: a.old_value,
          new_value: a.new_value,
          direction,
          summary_zh: `${fieldZhOf(a.field)} ${valueZhOf(a.field, a.old_value)} 改为 ${valueZhOf(a.field, a.new_value)}`,
        };
      });
    const countDir = (d: string) =>
      previewChanges.filter((c) => c.direction === d).length;
    return json(200, {
      ...would,
      preview: true,
      saved: false,
      preview_changes: previewChanges,
      preview_change_count: previewChanges.length,
      preview_raise_count: countDir("raise"),
      preview_lower_count: countDir("lower"),
      preview_set_count: countDir("set"),
      preview_clear_count: countDir("clear"),
      summary_zh: `预览${previewChanges.length}项（未生效，未保存）：${previewChanges.map((c) => c.summary_zh).join("；")}。${would.summary_zh}；确认无误后提交生效`,
    });
  }
  try {
    await deps.saveConfig(applied.config, config.version);
  } catch (e) {
    if (e instanceof Error &&
        e.message === "flexible_pricing_version_race") {
      let configVersion: number | undefined;
      try {
        const current = await deps.loadConfig();
        if (current && Number.isSafeInteger(current.version)) {
          configVersion = current.version;
        }
      } catch { /* keep the 409, version unknown */ }
      return fail(409, "version_conflict",
        configVersion === undefined ? {} : { config_version: configVersion });
    }
    return fail(503, "config_save_failed");
  }
  // Read-back acceptance: a resolving save is not proof it
  // landed; require the stored config byte-equal to the
  // applied one before saying 已生效.
  let landed: FlexiblePricingConfig | null;
  try {
    landed = await deps.loadConfig();
  } catch {
    return fail(503, "config_save_failed");
  }
  if (!landed || !validateFlexiblePricingConfig(landed).ok ||
      JSON.stringify(landed) !== JSON.stringify(applied.config)) {
    return fail(503, "config_save_failed");
  }
  return json(200, face(applied.config, "stored"));
}
