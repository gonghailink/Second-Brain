// Package FINAL acceptance 定版总验收 (掌舵人 2026-12-23
// 13:06 暂定套餐 / 13:08 高等10G / 时效四档先收未来钱):
// ONE verdict cross-checking every 定版 face — alignment
// (三档 4M/1G/10G 群0/1/10 锚20-30/50-60 店铺广告另外收费
// 数据只卖高级 腾讯开关融合), term (月/三月/半年/年付10用12),
// 8 details (CMD053), data-source tiers (中等自带/高等我们),
// vanity prestige (大方体面满足虚荣心), big-factory reference
// (竞争力价, 定价前一手核实), rooting stickiness (生根才升价),
// renewal price lock (升价不伤老用户). Any drift aligned=false.
// Honest pending: final price + payment opening + deployment
// stay 掌舵人 reserved — price=null, nothing purchasable.
import { planPackageAlignment } from "./package-alignment-core";
import { planTermAcceptance } from "./term-acceptance-core";
import { planPackageDetails } from "./package-details-core";
import { planDataSourceTier } from "./data-source-tier-core";
import { planVanityPrestige } from "./vanity-prestige-core";
import { planBigFactoryPriceReference } from "./big-factory-price-reference-core";
import { planRootingStickiness, ROOTED_THRESHOLD } from "./rooting-stickiness-core";
import { planRenewalPriceLock, LOCKED_RENEWAL_CYCLES, NOTICE_DAYS_REQUIRED } from "./renewal-price-lock-core";

export function planPackageFinalAcceptance() {
  const align = planPackageAlignment();
  const term = planTermAcceptance();
  const details = planPackageDetails();
  const source = planDataSourceTier({ iot_connect: true, data_interface: true });
  const vanity = planVanityPrestige({});
  const big = planBigFactoryPriceReference();
  const rooting = planRootingStickiness();
  const lock = planRenewalPriceLock();
  const dev = details.items.find((i) => i.key === "iot_device_count") as any;
  const trial = details.items.find((i) => i.key === "trial_annual") as any;
  const checks = [
    { name: "alignment_face_aligned", pass: align.aligned && align.checks.every((c) => c.pass) },
    { name: "term_face_aligned", pass: term.aligned && term.checks.every((c) => c.pass) },
    { name: "tiers_4m_300m_1g_10g_groups_0_0_1_10", pass: align.tiers.map((t) => t.storage_label).join() === "4M,300M,1G,10G" && align.tiers.map((t) => t.group_quota).join() === "0,0,1,10" && align.tiers.map((t) => t.iot_device_quota).join() === "0,2,5,100" },
    { name: "terms_1_3_6_12_annual_pay10use12", pass: term.terms.map((t) => t.months_granted).join() === "1,3,6,12" && term.terms[3].months_paid === 10 },
    { name: "details_8_items_devices_0_2_5_100", pass: details.items.length === 8 && dev?.devices?.free === 0 && dev?.devices?.entry === 2 && dev?.devices?.medium === 5 && dev?.devices?.advanced === 100 },
    { name: "trial_7d_annual_10_12", pass: trial?.advanced_trial_days === 7 && trial?.annual_pay_months === 10 && trial?.annual_use_months === 12 },
    { name: "cost_never_exposed", pass: details.copy.generous_decent && !details.copy.cost_exposed },
    { name: "data_source_tiers_present", pass: source.tiers.length === 3 && source.current_tier === "advanced" },
    { name: "vanity_generous_visible", pass: vanity.display_generous && vanity.capacity_visible && vanity.group_quota_visible && vanity.tiers.length === 3 },
    { name: "big_factory_reference_not_final", pass: !big.reference_is_final_price && big.verification_required_before_pricing && big.references.every((r) => r.verification_status === "needs_first_hand_check") },
    { name: "rooting_raise_gated", pass: rooting.rooted_threshold === ROOTED_THRESHOLD && !rooting.auto_raise && rooting.requires_approval && !rooting.content_read },
    { name: "renewal_lock_protects_old_users", pass: !lock.mid_term_raise && lock.continuous_renewal_locks_old_price && lock.locked_renewal_cycles === LOCKED_RENEWAL_CYCLES && lock.notice_days_required === NOTICE_DAYS_REQUIRED && !lock.auto_raise },
    { name: "price_null_everywhere", pass: [align, term, details, source, vanity, big, rooting, lock].every((f) => f.price === null && f.purchasable === false) },
  ];
  return {
    ok: true as const,
    aligned: checks.every((c) => c.pass),
    checks,
    tiers: align.tiers,
    terms: term.terms,
    pending: ["final_price", "payment_opening", "deployment"] as const,
    price: null,
    sellable: 0 as const,
    purchasable: false,
  };
}
