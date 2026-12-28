// Data chain diagram core (CMD20261228013; 掌舵人 2026-12-28
// 17:10 钉死链路): 数据 -> 总线 -> 会员等级 -> 用户选择数据类型.
// Four segments, each with one owner and named blockers; no
// segment does another segment's job:
//   1 data       classification + card-tier bridge
//                (blockers: unclassified / unbridged)
//   2 bus        supply face + can_use wire check ONLY;
//                the bus never judges quota
//                (blockers: gap / license_blocked / can_use_denied)
//   3 membership tier judgement ONLY (quota / depth)
//                (blockers: over_quota / tier_insufficient)
//   4 user       selects a data type inside the entitlement
//                (blocker: selection_outside_entitlement)
// Entitlement is never supply: locks unverified keep
// supply_ready=false, sellable=0, price=null,
// purchasable=false until 掌舵人 opens payment + legal review.
import { validateCardClassification } from
  "./data-source-card-classification-core";
import { tierMappingForCardCategory } from
  "./data-card-tier-bridge-core";
import {
  DATA_CATEGORY_REGISTRY,
  planDataCategoryTierMatrix,
} from "./data-category-registry-core";

// One-sentence caliber for Skill / catalog sync (CMD013 ⑤).
export const DATA_CHAIN_SENTENCE =
  "数据→总线→会员等级→用户选择数据类型；总线只供给与核验 can_use、不判 quota，会员只判等级，用户只选类型。";

export const DATA_CHAIN_SEGMENTS = [
  { segment: "data", owner: "data_source",
    duty: "classification_and_bridge" },
  { segment: "bus", owner: "bus_gw",
    duty: "supply_and_can_use_wire_check_only" },
  { segment: "membership", owner: "membership",
    duty: "tier_quota_depth_judgement_only" },
  { segment: "user", owner: "user",
    duty: "select_data_type_within_entitlement" },
] as const;

// Card categories with no bridge are named-retained, never
// silently unbridged and never stuffed into an empty tier row
// (CMD005/CMD010/CMD012): INTERNAL_ONLY stays off the selling
// face, HOLD waits for its release condition.
const RETAINED: Record<string, string> = {
  "人道灾害": "internal_only", "地理空间": "internal_only",
  "文化图书": "internal_only",
  "通用知识图谱/网页语料": "internal_only",
  "生物生态": "hold", "新闻事件": "hold",
};

function ownSnapshot(
  input: unknown, allowed: readonly string[],
): Record<string, unknown> | null {
  if (!input || typeof input !== "object" || Array.isArray(input))
    return null;
  const out: Record<string, unknown> = Object.create(null);
  for (const key of Reflect.ownKeys(input)) {
    if (typeof key !== "string" || !allowed.includes(key))
      return null;
    const d = Object.getOwnPropertyDescriptor(input, key)!;
    if (!d.enumerable || !("value" in d)) return null;
    out[key] = d.value;
  }
  return out;
}

type Seg = {
  segment: string; owner: string; ok: boolean;
  blocker: string | null;
};

export function planDataChain(input: unknown = {}) {
  const fail = (error: string) => ({ ok: false as const, error,
    sellable: 0 as const, price: null, purchasable: false,
    supply_ready: false });
  const snap = ownSnapshot(input,
    ["card", "tier", "chosen_category_ids",
     "purchased_category_ids", "entry_category_quota",
     "can_use", "selected_category_id", "want_deep"]);
  if (!snap) return fail("invalid_data_chain_input");
  if (snap.can_use !== undefined &&
      typeof snap.can_use !== "boolean")
    return fail("invalid_can_use");
  if (snap.want_deep !== undefined &&
      typeof snap.want_deep !== "boolean")
    return fail("invalid_want_deep");
  const segments: Seg[] = [];
  const push = (i: number, ok: boolean, blocker: string | null) =>
    segments.push({ segment: DATA_CHAIN_SEGMENTS[i].segment,
      owner: DATA_CHAIN_SEGMENTS[i].owner, ok, blocker });
  type VerdictExtra = {
    reachable: boolean; depth: string | null;
    blocker: string | null; detail?: string;
    retained?: string | null;
    card_category_primary?: string;
    tier_category_id: string | null;
    tier?: string; entitled_deep?: boolean;
  };
  const verdict = (extra: VerdictExtra) => ({
    ok: true as const,
    chain: DATA_CHAIN_SENTENCE,
    segments,
    // Supply never fabricated: locks unverified, licence and
    // gap rows named, sellable hard gate stays shut.
    supply_ready: false,
    locks_verified: 0,
    locks_total: DATA_CATEGORY_REGISTRY.length,
    sellable: 0 as const, price: null, purchasable: false,
    ...extra,
  });

  // Segment 1 — data: classified, then bridged or named-retained.
  const card = validateCardClassification(snap.card);
  if (!card.ok) {
    push(0, false, "unclassified");
    return verdict({ reachable: false, depth: null,
      blocker: "unclassified", detail: card.error,
      tier_category_id: null });
  }
  const tierCategoryId = tierMappingForCardCategory(
    card.category_primary);
  if (!tierCategoryId) {
    push(0, false, "unbridged");
    return verdict({ reachable: false, depth: null,
      blocker: "unbridged",
      retained: RETAINED[card.category_primary] ?? null,
      card_category_primary: card.category_primary,
      tier_category_id: null });
  }
  push(0, true, null);
  const row = DATA_CATEGORY_REGISTRY.find(
    (c) => c.id === tierCategoryId)!;

  // Segment 2 — bus: supply face + can_use wire check only.
  // Quota is NOT judged here; that is membership's segment.
  if (row.license_blocked) {
    push(1, false, "license_blocked");
    return verdict({ reachable: false, depth: "headline",
      blocker: "license_blocked",
      tier_category_id: tierCategoryId });
  }
  if (snap.can_use !== true) {
    push(1, false, "can_use_denied");
    return verdict({ reachable: false, depth: null,
      blocker: "can_use_denied",
      tier_category_id: tierCategoryId });
  }
  push(1, true, row.coverage === "gap" ? "gap" : null);

  // Segment 3 — membership: tier quota/depth judgement only.
  const matrix = planDataCategoryTierMatrix({
    tier: snap.tier,
    chosen_category_ids: snap.chosen_category_ids,
    purchased_category_ids: snap.purchased_category_ids,
    entry_category_quota: snap.entry_category_quota,
  });
  if (!matrix.ok) {
    const blocker = matrix.error ===
      "entry_category_quota_exceeded"
      ? "over_quota" : matrix.error;
    push(2, false, blocker);
    return verdict({ reachable: false, depth: null, blocker,
      tier_category_id: tierCategoryId });
  }
  const mrow = matrix.categories.find(
    (c) => c.category_id === tierCategoryId)!;
  const wantDeep = snap.want_deep === true;
  if (wantDeep && !mrow.entitled_deep) {
    push(2, false, "tier_insufficient");
    return verdict({ reachable: true, depth: "headline",
      blocker: "tier_insufficient", tier: matrix.tier,
      tier_category_id: tierCategoryId });
  }
  push(2, true, null);

  // Segment 4 — user: selects a data type inside entitlement.
  const selected = snap.selected_category_id;
  if (selected !== undefined && selected !== tierCategoryId) {
    push(3, false, "selection_outside_entitlement");
    return verdict({ reachable: false, depth: null,
      blocker: "selection_outside_entitlement",
      tier: matrix.tier, tier_category_id: tierCategoryId });
  }
  push(3, true, null);

  const portal = card.level === "portal";
  const depth = portal ? "headline" as const : mrow.depth;
  return verdict({
    reachable: true,
    depth,
    // Deep entitlement still waits on supply: gap rows and
    // unverified locks are named, never padded into supply.
    blocker: depth === "headline"
      ? (portal ? "portal_topic_unexpanded" : null)
      : row.coverage === "gap" ? "gap" : "locks_unverified",
    tier: matrix.tier,
    card_category_primary: card.category_primary,
    tier_category_id: tierCategoryId,
    entitled_deep: !portal && mrow.entitled_deep,
  });
}
