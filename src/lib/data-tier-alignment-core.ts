// T4 three-tier / four-tier alignment (data-category-tier-map
// gap T4). Two caliber sets coexist: legacy three-tier
// (tier-access / data-source-tier: basic/medium/advanced,
// derived from iot_connect + data_interface grants) and the
// canonical four-tier package (package-four-tier, 掌舵人
// 2026-12-23 15:34 supersedes: free/entry/medium/advanced).
// Four-tier is the single truth; three-tier survives only as a
// derived legacy view for old faces. Alignment is explicit,
// never silent: entry has iot_connect + choose_one_data_source
// which legacy grants would misread as medium (own-source) —
// that divergence is named, and legacy derivation from a
// four-tier name never grants own_source/platform_data beyond
// what the four-tier features say. Unknown names fail closed.
// sellable=0, price=null, purchasable=false unchanged.
import { PACKAGE_FOUR_TIER_FEATURES, type PackageFourTierName } from "./package-four-tier-core";
import { resolveTier, type TierName } from "./tier-access-core";

export const FOUR_TO_LEGACY_THREE: Record<PackageFourTierName, TierName> = {
  free: "basic",
  entry: "basic",
  medium: "medium",
  advanced: "advanced",
};

export const LEGACY_THREE_TO_FOUR: Record<TierName, PackageFourTierName[]> = {
  basic: ["free", "entry"],
  medium: ["medium"],
  advanced: ["advanced"],
};

function ownSnap(input: unknown): Record<string, unknown> | null {
  if (!input || typeof input !== "object" || Array.isArray(input)) return null;
  const out: Record<string, unknown> = Object.create(null);
  for (const [k, d] of Object.entries(Object.getOwnPropertyDescriptors(input))) {
    if (d.enumerable && "value" in d) out[k] = d.value;
  }
  return out;
}

export function alignDataTier(input: unknown = {}) {
  const snap = ownSnap(input);
  if (!snap) return { ok: false as const, reason: "invalid_tier_alignment_input", sellable: 0 as const };
  const four = snap.four_tier;
  // Own-key gate only: `in` would let prototype names
  // ("toString"/"constructor"/"__proto__") impersonate a tier
  // and then blow up on features.includes — fail closed named.
  if (
    typeof four !== "string" ||
    !Object.prototype.hasOwnProperty.call(PACKAGE_FOUR_TIER_FEATURES, four)
  ) {
    return { ok: false as const, reason: "unknown_four_tier", sellable: 0 as const };
  }
  const tier = four as PackageFourTierName;
  const features: readonly string[] = PACKAGE_FOUR_TIER_FEATURES[tier];
  // Legacy grants derived from four-tier features, then legacy
  // resolveTier for cross-check.
  const grants = {
    iot_connect: features.includes("iot_connect"),
    data_interface: features.includes("data_api"),
  };
  const legacyByGrants = resolveTier(grants);
  const legacy = FOUR_TO_LEGACY_THREE[tier];
  const divergences: string[] = [];
  if (legacyByGrants !== legacy) {
    divergences.push(
      `legacy_grants_would_say_${legacyByGrants}_canonical_is_${legacy}`,
    );
  }
  if (tier === "entry") divergences.push("entry_iot_and_choose_one_below_medium_own_source");
  return {
    ok: true as const,
    canonical: "four_tier" as const,
    four_tier: tier,
    legacy_three_tier: legacy,
    legacy_by_grants: legacyByGrants,
    aligned: divergences.length === 0,
    divergences,
    own_source: features.includes("own_data_source"),
    platform_data: features.includes("all_data_by_category") || features.includes("choose_one_data_source"),
    data_api: features.includes("data_api"),
    price: null,
    purchasable: false,
    sellable: 0 as const,
  };
}
