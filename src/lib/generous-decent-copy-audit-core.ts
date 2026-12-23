// Generous decent copy audit (掌舵人 2026-12-23: 我们够大方又够
// 体面, 满足他们的虚荣心; 10G土豪自我感觉良好的容量). The
// generous wording lives on three faces (vanity prestige,
// package page, package details); this audit cross-checks them
// so copy can never drift into a cost leak, stingy numbers, or
// prestige labels that no longer ladder. Drift fails loudly.
// price=null, nothing purchasable.
import { planVanityPrestige } from "./vanity-prestige-core";
import { planPackagePage } from "./package-page-core";
import { planPackageDetails } from "./package-details-core";

const BANNED = ["成本", "几毛", "毛钱", "利润", "池化", "复用"];
const CAPACITY = ["4 MB", "1 GB", "10 GB"];
const GROUPS = [0, 1, 10];
const PRESTIGE = ["基础体面", "大方体面", "土豪体面"];

function bad(): never {
  throw new Error("bad_generous_decent_copy_input");
}

export function evaluateGenerousDecentCopy(vanity: unknown, page: unknown, details: unknown) {
  if (!vanity || typeof vanity !== "object") bad();
  if (!page || typeof page !== "object") bad();
  if (!details || typeof details !== "object") bad();
  const v = vanity as Record<string, any>;
  const p = page as Record<string, any>;
  const d = details as Record<string, any>;
  if (!Array.isArray(v.tiers) || !Array.isArray(p.cards)) bad();
  const all = JSON.stringify([v, p, d]);
  const checks = [
    { key: "prestige_ladder_decent", pass: v.tiers.length === 3 && v.tiers.every((t: any, i: number) => t && t.prestige_label_zh === PRESTIGE[i]) },
    { key: "capacity_generous_visible", pass: v.capacity_visible === true && v.display_generous === true && v.tiers.every((t: any, i: number) => t.capacity_label === CAPACITY[i]) },
    { key: "group_quota_visible", pass: v.group_quota_visible === true && v.tiers.every((t: any, i: number) => t.group_quota === GROUPS[i]) },
    { key: "advanced_luxury_badge", pass: String(v.tiers[2]?.badge_zh ?? "").includes("奢侈不缺钱") && String(v.tiers[2]?.badge_zh ?? "").includes("10 GB") },
    { key: "page_cards_match_vanity", pass: p.cards.length === 4 && [0, 2, 3].every((ci, i) => p.cards[ci].capacity_label === CAPACITY[i] && p.cards[ci].group_quota === GROUPS[i]) && p.cards[1].capacity_label === "300 MB" },
    { key: "details_copy_generous_decent", pass: d.copy?.generous_decent === true && d.copy?.cost_exposed === false },
    { key: "no_cost_leak", pass: BANNED.every((w) => !all.includes(w)) },
    { key: "anchors_candidate_not_final", pass: p.cards.every((c: any) => c.anchor_is_final_price === false) },
    { key: "cta_disabled_price_pending", pass: p.cards.every((c: any) => c.cta?.disabled === true && c.price === null && c.purchasable === false) },
    { key: "price_pending_not_purchasable", pass: v.price === null && v.purchasable === false && p.price === null && p.purchasable === false && d.price === null && d.purchasable === false },
  ];
  return {
    ok: true as const,
    state: "price_pending" as const,
    headline_zh: "大方体面 · 文案核查",
    aligned: checks.every((x) => x.pass),
    checks,
    cost_exposed: false,
    price: null,
    purchasable: false,
  };
}

export function planGenerousDecentCopyAudit() {
  return evaluateGenerousDecentCopy(planVanityPrestige(), planPackagePage(), planPackageDetails());
}
