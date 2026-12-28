import { describe, expect, it } from "vitest";
import {
  currentKnowledgeTeachingClaim,
  planCockpitKnowledgeTeaching,
} from "../../src/lib/cockpit-knowledge-teaching-core";

const base = () => ({ ...currentKnowledgeTeachingClaim() });

describe("cockpit knowledge teaching reserved (CMD20261228017)", () => {
  it("greyed off-reserved slot, 筹备中 + named blockers, no fake courses", () => {
    const r = planCockpitKnowledgeTeaching(base());
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.nav_slot.label_zh).toBe("知识教学");
    expect(r.nav_slot.switch_state).toBe("off-reserved");
    expect(r.nav_slot.greyed).toBe(true);
    expect(r.nav_slot.enabled).toBe(false);
    expect(r.nav_slot.panel_zh).toBe("筹备中");
    expect(r.nav_slot.courses).toEqual([]);
    expect(r.nav_slot.blockers).toContain(
      "knowledge_teaching_off_reserved");
    expect(r.nav_slot.blockers).toContain("three_locks_0_of_19");
    expect(r.sellable).toBe(0);
    expect(r.charging).toBe(false);
    expect(r.price).toBeNull();
    expect(r.purchasable).toBe(false);
    expect(r.supply_ready).toBe(false);
    expect(r.locks_verified).toBe(0);
    expect(r.locks_total).toBe(19);
    expect(r.true_numbers).toBe(0);
    expect(r.true_numbers_total).toBe(118);
  });

  it("admin same greyed, no backdoor", () => {
    const r = planCockpitKnowledgeTeaching({ ...base(), is_admin: true,
      tier: "advanced", education_purchased: true });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.nav_slot.greyed).toBe(true);
    expect(r.nav_slot.enabled).toBe(false);
    expect(r.nav_slot.admin_same_greyed).toBe(true);
    expect(r.membership.accessible_now).toBe(false);
    expect(r.nav_slot.courses).toEqual([]);
  });

  it("supply chain pinned + three slots with source/freshness/geo/gap", () => {
    const r = planCockpitKnowledgeTeaching(base());
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.supply_chain).toEqual([
      "education_row", "gw_bus_supply",
      "membership_tier_can_use", "user_selects_by_tier",
    ]);
    expect(r.slots.map((s) => s.slot_id)).toEqual([
      "education-statistics", "research-literature", "national-emis",
    ]);
    for (const s of r.slots) {
      expect(s.source_zh.length).toBeGreaterThan(0);
      expect(s.freshness_zh).toBe("待补");
      expect(s.geo_tag.length).toBeGreaterThan(0);
      expect(s.gap.length).toBeGreaterThan(0);
      expect(s.supply_ready).toBe(false);
    }
    expect(r.slots[0].source_zh).toContain("UNESCO UIS");
    expect(r.slots[1].source_zh).toContain("8 卡");
    expect(r.slots[2].gap).toContain("no_padding");
  });

  it("membership depth: free headline, entry chosen deep, superset", () => {
    const depth = (patch: object) => {
      const r = planCockpitKnowledgeTeaching({ ...base(), ...patch });
      expect(r.ok).toBe(true);
      return r.ok ? r.membership : null;
    };
    expect(depth({ tier: "free" })?.depth).toBe("headline");
    expect(depth({ tier: "entry" })?.depth).toBe("headline");
    expect(depth({ tier: "entry", education_chosen: true })?.depth)
      .toBe("deep");
    expect(depth({ tier: "medium", education_purchased: true })?.depth)
      .toBe("deep");
    expect(depth({ tier: "advanced", education_purchased: true })?.depth)
      .toBe("deep_api");
    const adv = depth({ tier: "advanced", education_chosen: true });
    expect(adv?.superset_includes_lower).toBe(true);
    expect(adv?.addon_switch).toBe("off-reserved");
    expect(adv?.price).toBeNull();
  });

  it("greyed/switch/enabled flip named-rejected", () => {
    expect(planCockpitKnowledgeTeaching({ ...base(), greyed: false }))
      .toMatchObject({ ok: false,
        error: "knowledge_teaching_greyed_must_stay_true" });
    expect(planCockpitKnowledgeTeaching(
      { ...base(), switch_state: "on" })).toMatchObject({ ok: false,
        error: "knowledge_teaching_switch_must_stay_off_reserved" });
    expect(planCockpitKnowledgeTeaching({ ...base(), enabled: true }))
      .toMatchObject({ ok: false,
        error: "knowledge_teaching_enabled_must_stay_false" });
  });

  it("sellable flip 1/string/null/missing named-rejected", () => {
    for (const v of [1, "0", null, true]) {
      expect(planCockpitKnowledgeTeaching({ ...base(), sellable: v }))
        .toMatchObject({ ok: false, error: "sellable_must_stay_0",
          sellable: 0 });
    }
    const missing = base() as Record<string, unknown>;
    delete missing.sellable;
    expect(planCockpitKnowledgeTeaching(missing))
      .toMatchObject({ ok: false, error: "missing_sellable" });
  });

  it("price/purchasable/supply_ready/charging flips named-rejected", () => {
    expect(planCockpitKnowledgeTeaching({ ...base(), price: 0 }))
      .toMatchObject({ ok: false, error: "price_must_stay_null" });
    expect(planCockpitKnowledgeTeaching({ ...base(), purchasable: true }))
      .toMatchObject({ ok: false, error: "purchasable_must_stay_false" });
    expect(planCockpitKnowledgeTeaching({ ...base(), supply_ready: true }))
      .toMatchObject({ ok: false, error: "supply_ready_must_stay_false" });
    expect(planCockpitKnowledgeTeaching({ ...base(), charging: true }))
      .toMatchObject({ ok: false, error: "charging_must_stay_false" });
  });

  it("dirty input / getter named-rejected with zero getter calls", () => {
    let calls = 0;
    const evil = base() as Record<string, unknown>;
    Object.defineProperty(evil, "sellable", {
      enumerable: true,
      get() { calls++; return 0; },
    });
    expect(planCockpitKnowledgeTeaching(evil))
      .toMatchObject({ ok: false,
        error: "invalid_knowledge_teaching_input" });
    expect(calls).toBe(0);
    for (const bad of [null, [], "x", 1, { ...base(), extra: 1 },
      { ...base(), tier: "vip" }, { ...base(), is_admin: "yes" }]) {
      expect(planCockpitKnowledgeTeaching(bad).ok).toBe(false);
    }
    const nonEnum = base() as Record<string, unknown>;
    Object.defineProperty(nonEnum, "greyed",
      { enumerable: false, value: true });
    expect(planCockpitKnowledgeTeaching(nonEnum))
      .toMatchObject({ ok: false,
        error: "invalid_knowledge_teaching_input" });
  });
});
