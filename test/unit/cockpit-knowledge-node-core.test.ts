import { describe, expect, it } from "vitest";
import {
  currentKnowledgeNodeClaim,
  knowledgeNodeSummary,
  planCockpitKnowledgeNode,
  validateKnowledgeNodeClaim,
} from "../../src/lib/cockpit-knowledge-node-core";

const good = () => ({ ...currentKnowledgeNodeClaim() });

describe("cockpit-knowledge-node-core strict validation", () => {
  it("current example claim passes and summary labels example", () => {
    expect(validateKnowledgeNodeClaim(good()).ok).toBe(true);
    expect(knowledgeNodeSummary(good())).toContain("1,284");
    expect(knowledgeNodeSummary(good())).toContain("示例");
  });

  it("boundary counts pass, empty source zero passes", () => {
    expect(validateKnowledgeNodeClaim({
      ...good(), source: "empty", node_count: 0, link_count: 0,
      label_zh: "知识节点",
    }).ok).toBe(true);
    expect(validateKnowledgeNodeClaim({
      ...good(), source: "brain-live", node_count: 10000000,
      link_count: 100000000, label_zh: "知识节点",
    }).ok).toBe(true);
  });

  it("out-of-range / non-integer / non-finite counts rejected", () => {
    for (const bad of [-1, 1.5, NaN, Infinity, 10000001]) {
      expect(validateKnowledgeNodeClaim({ ...good(), node_count: bad }).ok)
        .toBe(false);
    }
    expect(validateKnowledgeNodeClaim({ ...good(), link_count: -1 }).ok)
      .toBe(false);
  });

  it("string/boolean impersonating numbers rejected", () => {
    expect(validateKnowledgeNodeClaim({ ...good(), node_count: "1284" }).ok)
      .toBe(false);
    expect(validateKnowledgeNodeClaim({ ...good(), link_count: true }).ok)
      .toBe(false);
  });

  it("non-boolean enabled and unknown source rejected", () => {
    expect(validateKnowledgeNodeClaim({ ...good(), enabled: 1 }).ok)
      .toBe(false);
    expect(validateKnowledgeNodeClaim({ ...good(), source: "fake" }).ok)
      .toBe(false);
    expect(validateKnowledgeNodeClaim({ ...good(), source: "EXAMPLE" }).ok)
      .toBe(false);
  });

  it("example without 示例 label and empty nonzero rejected", () => {
    expect(validateKnowledgeNodeClaim({ ...good(), label_zh: "知识节点" }).ok)
      .toBe(false);
    expect(validateKnowledgeNodeClaim({
      ...good(), source: "empty", label_zh: "知识节点",
    }).ok).toBe(false);
  });

  it("facade/accepted/price impersonation rejected", () => {
    expect(validateKnowledgeNodeClaim({ ...good(), facade_ready: true }).ok)
      .toBe(false);
    expect(validateKnowledgeNodeClaim({ ...good(), accepted: true }).ok)
      .toBe(false);
    expect(validateKnowledgeNodeClaim({ ...good(), price: 0 }).ok).toBe(false);
    expect(validateKnowledgeNodeClaim({ ...good(), price: "null" }).ok)
      .toBe(false);
  });

  it("missing/extra/homoglyph/zero-width/fullwidth keys rejected", () => {
    const missing = good() as Record<string, unknown>;
    delete missing.node_count;
    expect(validateKnowledgeNodeClaim(missing).ok).toBe(false);
    expect(validateKnowledgeNodeClaim({ ...good(), extra: 1 }).ok).toBe(false);
    // Cyrillic т in "node_counт"
    expect(validateKnowledgeNodeClaim({ ...good(), "node_counт": 1 }).ok)
      .toBe(false);
    expect(validateKnowledgeNodeClaim({ ...good(), "node_count​": 1 }).ok)
      .toBe(false);
    expect(validateKnowledgeNodeClaim({ ...good(), "ｎode_count": 1 }).ok)
      .toBe(false);
  });

  it("non-object fail-closed, disabled summary empty", () => {
    for (const bad of [null, [], "x", 42]) {
      expect(validateKnowledgeNodeClaim(bad).ok).toBe(false);
    }
    expect(knowledgeNodeSummary({ ...good(), enabled: false })).toBe("");
    expect(knowledgeNodeSummary({ ...good(), price: 1 })).toBe("");
  });

  it("plan strict opts and reducedMotion", () => {
    const p = planCockpitKnowledgeNode({});
    expect(p.ok).toBe(true);
    if (p.ok) expect(p.price).toBeNull();
    expect(planCockpitKnowledgeNode({ reducedMotion: true }).ok).toBe(true);
    expect(planCockpitKnowledgeNode(
      { bogus: 1 } as never).ok).toBe(false);
    expect(planCockpitKnowledgeNode(
      { nodeCount: "5" as never }).ok).toBe(false);
  });
});
