// agency_proto.mjs — 数据源代理样机（本地纯逻辑，未接总线/未部署/未收费）
// 定版依据（James 2026-12-20/21）：
//  - 数据源代理是一个开关，默认关、fail-closed，符合条件才打开。
//  - 代理商须为厂商或开发者且有一定用户体量；普通付费用户开关只自用、无转售权。
//  - 分成平台说了算：平台最少 60%、必要时可提高到 70%，代理留 40-30% 保生存；
//    数值灵活配置不写死，但配置越出 60-70 区间一律拒（护栏）。
//  - 军师 API 永不卖（James 2026-12-21）：只卖其它引擎数据，军师接口硬拒、无开关可开。
//  - 法律门未过拒开；首收/价格 James 裁，sellable=0、charging=false、price=null。
//  - 许可未双过的数据源不得进代理目录（share-alike 只进开放衍生面，不进封闭售卖）。

export const DEFAULT_CONFIG = Object.freeze({
  agencySwitchOn: false,          // 代理开关默认关
  legalGatePassed: false,         // 法律门默认未过
  platformSharePct: 60,           // 平台分成默认 60（可配 60-70）
  minUserBase: 1000,              // 用户体量门槛（可配，不写死业务值）
  sellable: 0,
  charging: false,
  price: null,
});

// 永不售卖清单：军师 API 及核心能力，任何开关/档位/资格都开不了。
export const NEVER_SELL = Object.freeze(new Set([
  "strategist_api", "junshi_api", "military_advisor_api",
]));

const ELIGIBLE_ROLES = new Set(["vendor", "developer"]);

function fail(reason, extra = {}) {
  return { allowed: false, reason, sellable: 0, charging: false, price: null, ...extra };
}

export function validateConfig(cfg = {}) {
  const c = { ...DEFAULT_CONFIG, ...cfg };
  if (typeof c.platformSharePct !== "number" || !Number.isFinite(c.platformSharePct)
      || c.platformSharePct < 60 || c.platformSharePct > 70) {
    return fail("platform_share_out_of_range_60_70");
  }
  if (typeof c.minUserBase !== "number" || !(c.minUserBase > 0)) {
    return fail("bad_min_user_base");
  }
  if (c.sellable !== 0 || c.charging !== false || c.price !== null) {
    return fail("sellable_locked_zero");
  }
  return { allowed: true, reason: "config_ok", config: c };
}

// 申请代理资格判定。applicant: {role, userBase, tier}
// 返回 allowed 仅表示"资格面通过"；开关/法律门在 openAgency 再闸。
export function checkEligibility(applicant = {}, cfg = {}) {
  const v = validateConfig(cfg);
  if (!v.allowed) return v;
  const c = v.config;
  if (!applicant || typeof applicant !== "object") return fail("bad_applicant");
  if (applicant.role === "ordinary_user" || applicant.role === "paid_user") {
    return fail("ordinary_user_no_resale"); // 普通付费用户只自用
  }
  if (!ELIGIBLE_ROLES.has(applicant.role)) return fail("role_not_vendor_or_developer");
  if (typeof applicant.userBase !== "number" || applicant.userBase < c.minUserBase) {
    return fail("user_base_below_threshold", { minUserBase: c.minUserBase });
  }
  return { allowed: true, reason: "eligible", role: applicant.role,
           platformSharePct: c.platformSharePct, agentSharePct: 100 - c.platformSharePct,
           sellable: 0, charging: false, price: null };
}

// 打开代理开关判定（fail-closed 闸序）：
// 军师永不卖 -> 法律门 -> 代理开关 -> 资格 -> 数据源许可面。
// product: {id, kind: 'data_source'|'strategist_api'|..., licence: 'pass'|'conditional'|'share_alike'|'fail'}
export function openAgency(applicant = {}, product = {}, cfg = {}) {
  const v = validateConfig(cfg);
  if (!v.allowed) return v;
  const c = v.config;
  if (!product || typeof product.id !== "string" || !product.id) return fail("bad_product");
  if (NEVER_SELL.has(product.id) || product.kind === "strategist_api") {
    return fail("strategist_api_never_sold"); // 硬拒：无开关可开
  }
  if (product.kind !== "data_source") return fail("only_data_source_agency");
  if (!c.legalGatePassed) return fail("legal_gate_not_passed");
  if (!c.agencySwitchOn) return fail("agency_switch_off");
  const e = checkEligibility(applicant, c);
  if (!e.allowed) return e;
  if (product.licence === "share_alike") return fail("share_alike_open_derivative_only");
  if (product.licence !== "pass") return fail("licence_not_double_passed");
  return { allowed: true, reason: "agency_open_proto_only",
           platformSharePct: c.platformSharePct, agentSharePct: 100 - c.platformSharePct,
           sellable: 0, charging: false, price: null };
}

// 分成结算模拟（只算比例，不收真钱）：金额单位分，平台取整向上、代理余数。
export function splitRevenue(amountCents, cfg = {}) {
  const v = validateConfig(cfg);
  if (!v.allowed) return v;
  if (!Number.isInteger(amountCents) || amountCents < 0) return fail("bad_amount");
  const platform = Math.ceil(amountCents * v.config.platformSharePct / 100);
  return { allowed: true, platformCents: platform, agentCents: amountCents - platform,
           platformSharePct: v.config.platformSharePct, charging: false };
}

function selftest() {
  let pass = 0, failN = 0;
  const t = (name, cond) => { if (cond) pass++; else { failN++; console.error("FAIL", name); } };
  const vendor = { role: "vendor", userBase: 5000 };
  const dev = { role: "developer", userBase: 1000 };
  const src = { id: "worldbank", kind: "data_source", licence: "pass" };
  const openCfg = { agencySwitchOn: true, legalGatePassed: true };

  // 默认关 + 法律门未过
  t("default_switch_off", DEFAULT_CONFIG.agencySwitchOn === false);
  t("default_legal_not_passed", openAgency(vendor, src).reason === "legal_gate_not_passed");
  t("legal_pass_switch_off", openAgency(vendor, src, { legalGatePassed: true }).reason === "agency_switch_off");
  // 军师永不卖：全开也拒
  t("strategist_never", openAgency(vendor, { id: "strategist_api", kind: "strategist_api", licence: "pass" }, openCfg).reason === "strategist_api_never_sold");
  t("strategist_kind_never", openAgency(vendor, { id: "x", kind: "strategist_api", licence: "pass" }, openCfg).reason === "strategist_api_never_sold");
  t("strategist_before_legal", openAgency(vendor, { id: "junshi_api", kind: "data_source", licence: "pass" }).reason === "strategist_api_never_sold");
  // 资格
  t("vendor_eligible", checkEligibility(vendor).allowed === true);
  t("dev_at_threshold", checkEligibility(dev).allowed === true);
  t("ordinary_no_resale", checkEligibility({ role: "paid_user", userBase: 99999 }).reason === "ordinary_user_no_resale");
  t("small_base_reject", checkEligibility({ role: "developer", userBase: 999 }).reason === "user_base_below_threshold");
  t("bad_role_reject", checkEligibility({ role: "admin", userBase: 99999 }).allowed === false);
  t("threshold_configurable", checkEligibility({ role: "developer", userBase: 50 }, { minUserBase: 10 }).allowed === true);
  // 全通（样机面）
  const ok = openAgency(vendor, src, openCfg);
  t("open_proto_ok", ok.allowed === true && ok.sellable === 0 && ok.price === null);
  // 许可面
  t("share_alike_reject", openAgency(vendor, { ...src, licence: "share_alike" }, openCfg).reason === "share_alike_open_derivative_only");
  t("conditional_reject", openAgency(vendor, { ...src, licence: "conditional" }, openCfg).reason === "licence_not_double_passed");
  t("non_data_reject", openAgency(vendor, { id: "engine", kind: "engine", licence: "pass" }, openCfg).reason === "only_data_source_agency");
  // 分成护栏 60-70
  t("share_60_ok", validateConfig({ platformSharePct: 60 }).allowed === true);
  t("share_70_ok", validateConfig({ platformSharePct: 70 }).allowed === true);
  t("share_59_reject", validateConfig({ platformSharePct: 59 }).allowed === false);
  t("share_71_reject", validateConfig({ platformSharePct: 71 }).allowed === false);
  t("split_60_40", (() => { const s = splitRevenue(10000); return s.platformCents === 6000 && s.agentCents === 4000; })());
  t("split_70_30", (() => { const s = splitRevenue(10000, { platformSharePct: 70 }); return s.platformCents === 7000 && s.agentCents === 3000; })());
  t("split_bad_amount", splitRevenue(-1).allowed === false);
  t("sellable_locked", validateConfig({ sellable: 1 }).allowed === false);
  t("agent_share_complement", checkEligibility(vendor, { platformSharePct: 65 }).agentSharePct === 35);

  console.log(`selftest ${failN === 0 ? "ok" : "FAIL"} pass=${pass} fail=${failN} switchDefault=off legalGateDefault=not_passed platformShare=60-70 sellable=0 charging=false price=null`);
  process.exit(failN === 0 ? 0 : 1);
}

if (process.argv.includes("--selftest")) selftest();
else console.log(JSON.stringify({ ...DEFAULT_CONFIG, neverSell: [...NEVER_SELL] }, null, 2));
