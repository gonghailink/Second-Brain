import { describe, expect, it } from "vitest";
import {
  KNOWLEDGE_TEACHING_TIERS,
  planKnowledgeTeachingAccess,
} from "../../src/lib/knowledge-teaching-membership-core";

describe("knowledge teaching fused into existing membership (CMD021)", () => {
  it("all four existing tiers map, no separate teaching membership", () => {
    expect(KNOWLEDGE_TEACHING_TIERS).toEqual(["free", "entry", "medium", "advanced"]);
    for (const tier of KNOWLEDGE_TEACHING_TIERS) {
      const v = planKnowledgeTeachingAccess(tier);
      expect(v.ok).toBe(true);
      expect(v.tier).toBe(tier);
      expect(v.separate_teaching_membership).toBe(false);
      expect(v.column_open).toBe(false);
      expect(v.sellable).toBe(0);
      expect(v.price).toBeNull();
      expect(v.purchasable).toBe(false);
    }
  });
  it("a would-be teaching tier is rejected by name", () => {
    for (const bad of ["teaching", "education", "knowledge", "", null, 1]) {
      const v = planKnowledgeTeachingAccess(bad);
      expect(v.ok).toBe(false);
      expect(v.blockers[0]).toMatch(/^unknown_tier:/);
      expect(v.sellable).toBe(0);
      expect(v.price).toBeNull();
    }
  });
});
