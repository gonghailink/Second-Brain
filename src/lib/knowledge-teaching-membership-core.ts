// CMD20261228021: knowledge-teaching column is fused into the existing
// four-tier membership. There is NO separate teaching membership/tier;
// column access follows the member's existing tier. Column not opened,
// not deployed, not sold: sellable=0, price=null, purchasable=false.
export const KNOWLEDGE_TEACHING_TIERS = ["free", "entry", "medium", "advanced"] as const;
export type KnowledgeTeachingTier = (typeof KNOWLEDGE_TEACHING_TIERS)[number];

export interface KnowledgeTeachingVerdict {
  ok: boolean;
  tier: KnowledgeTeachingTier | null;
  separate_teaching_membership: false;
  column_open: false;
  sellable: 0;
  price: null;
  purchasable: false;
  blockers: string[];
}

export function planKnowledgeTeachingAccess(tier: unknown): KnowledgeTeachingVerdict {
  const base = {
    separate_teaching_membership: false as const,
    column_open: false as const,
    sellable: 0 as const,
    price: null,
    purchasable: false as const,
  };
  if (typeof tier !== "string" || !(KNOWLEDGE_TEACHING_TIERS as readonly string[]).includes(tier)) {
    return { ...base, ok: false, tier: null, blockers: [`unknown_tier:${String(tier)}`] };
  }
  return {
    ...base,
    ok: true,
    tier: tier as KnowledgeTeachingTier,
    blockers: ["column_not_opened"],
  };
}
