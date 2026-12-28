import { describe, expect, it } from "vitest";
import {
  DATA_CHAIN_SEGMENTS, DATA_CHAIN_SENTENCE, planDataChain,
} from "./data-chain-core";

const eduCard = { category_primary: "教育科研",
  category_secondary: null, geo_code: "GLOBAL",
  level: "dataset" };
const govPortal = { category_primary: "政府公共",
  category_secondary: null, geo_code: "GLOBAL",
  level: "portal" };

describe("data chain 数据→总线→会员等级→用户选择 (CMD013)", () => {
  it("four segments, one owner each, one-sentence caliber", () => {
    expect(DATA_CHAIN_SEGMENTS.map((s) => s.segment))
      .toEqual(["data", "bus", "membership", "user"]);
    expect(DATA_CHAIN_SENTENCE).toContain("不判 quota");
    const r = planDataChain({ card: eduCard, tier: "free",
      can_use: true, selected_category_id: "education" });
    expect(r.ok && r.reachable).toBe(true);
    expect(r.ok && r.depth).toBe("headline");
    expect(r.ok && r.segments).toHaveLength(4);
    expect(r.ok && r.sellable).toBe(0);
    expect(r.ok && r.price).toBeNull();
    expect(r.ok && r.purchasable).toBe(false);
    expect(r.ok && r.supply_ready).toBe(false);
    expect(r.ok && r.locks_total).toBe(19);
    expect(r.ok && r.locks_verified).toBe(0);
  });

  it("segment1 blockers: unclassified / unbridged named-retained", () => {
    const bad = planDataChain({ card: { category_primary: "x" },
      can_use: true });
    expect(bad.ok && bad.blocker).toBe("unclassified");
    const held = planDataChain({ can_use: true, card: {
      category_primary: "人道灾害", category_secondary: null,
      geo_code: "GLOBAL", level: "dataset" } });
    expect(held.ok && held.blocker).toBe("unbridged");
    expect(held.ok && held.retained).toBe("internal_only");
    const hold = planDataChain({ can_use: true, card: {
      category_primary: "新闻事件", category_secondary: null,
      geo_code: "GLOBAL", level: "dataset" } });
    expect(hold.ok && hold.retained).toBe("hold");
  });

  it("segment2 bus: can_use wire check only, gap named", () => {
    const denied = planDataChain({ card: eduCard, tier: "free" });
    expect(denied.ok && denied.blocker).toBe("can_use_denied");
    expect(denied.ok && denied.segments[1].owner).toBe("bus_gw");
    // Education row coverage=gap: deep entitlement still
    // blocked by gap, supply never fabricated.
    const deep = planDataChain({ card: eduCard, tier: "entry",
      chosen_category_ids: ["education"], can_use: true,
      want_deep: true, selected_category_id: "education" });
    expect(deep.ok && deep.entitled_deep).toBe(true);
    expect(deep.ok && deep.blocker).toBe("gap");
    expect(deep.ok && deep.supply_ready).toBe(false);
  });

  it("segment3 membership: over_quota / tier_insufficient", () => {
    const over = planDataChain({ card: eduCard, tier: "entry",
      chosen_category_ids: ["education", "health"],
      can_use: true });
    expect(over.ok && over.blocker).toBe("over_quota");
    expect(over.ok && over.segments.at(-1)?.segment)
      .toBe("membership");
    const low = planDataChain({ card: eduCard, tier: "free",
      can_use: true, want_deep: true });
    expect(low.ok && low.blocker).toBe("tier_insufficient");
    expect(low.ok && low.depth).toBe("headline");
  });

  it("segment4 user selection + portal cap + dirty input", () => {
    const out = planDataChain({ card: eduCard, tier: "free",
      can_use: true, selected_category_id: "health" });
    expect(out.ok && out.blocker)
      .toBe("selection_outside_entitlement");
    const portal = planDataChain({ card: govPortal,
      tier: "advanced", purchased_category_ids: ["governance"],
      can_use: true, selected_category_id: "governance" });
    expect(portal.ok && portal.depth).toBe("headline");
    expect(portal.ok && portal.blocker)
      .toBe("portal_topic_unexpanded");
    let calls = 0;
    const evil = Object.defineProperty({}, "card",
      { enumerable: true, get() { calls++; return eduCard; } });
    expect(planDataChain(evil).ok).toBe(false);
    expect(calls).toBe(0);
    expect(planDataChain({ card: eduCard, can_use: "yes" }).ok)
      .toBe(false);
    expect(planDataChain({ card: eduCard, ghost: 1 }).ok)
      .toBe(false);
  });
});
