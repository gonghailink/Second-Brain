import { describe, expect, it } from "vitest";
import { planDataLedgerSwitchJoin } from
  "../../src/lib/data-ledger-switch-join-core";

const ledgerRow = {
  source_id: "imf-weo", tier_mapping: "gdp_per_capita",
  category: "经济财政", lock_official: "unverified",
  lock_cross: "unverified", lock_fetched: "unverified",
  licence_facet: "conditional_unverified", switch_on: true,
};
const unmappedRow = {
  source_id: "hdx", tier_mapping: null, category: "人道灾害",
  lock_official: "unverified", lock_cross: "unverified",
  lock_fetched: "unverified", licence_facet: "unverified",
  switch_on: true,
};
const base = { tier: "medium",
  purchased_category_ids: ["gdp_per_capita"] };

describe("ledger rows join switch verdict", () => {
  it("mapped row enters verdict, unmapped named excluded, batch survives", () => {
    const r = planDataLedgerSwitchJoin({ ...base,
      ledger_rows: [ledgerRow, unmappedRow] });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.ledger_row_count).toBe(2);
    expect(r.mapped_count).toBe(1);
    expect(r.excluded_count).toBe(1);
    expect(r.mapped_count + r.excluded_count)
      .toBe(r.ledger_row_count);
    expect(r.sources[0].source_id).toBe("imf-weo");
    expect(r.sources[0].category_id).toBe("gdp_per_capita");
    expect(r.excluded[0]).toEqual({ source_id: "hdx",
      category: "人道灾害", blocker: "tier_not_mapped",
      sellable: 0 });
    expect(r.sellable).toBe(0);
    expect(r.price).toBeNull();
    expect(r.purchasable).toBe(false);
  });

  it("unverified locks + facet licence never supply, switch on named", () => {
    const r = planDataLedgerSwitchJoin({ ...base,
      ledger_rows: [ledgerRow] });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.sources[0].switch_on).toBe(true);
    expect(r.sources[0].suppliable).toBe(false);
    expect(r.sources[0].locks_complete).toBe(false);
    expect(r.sources[0].blockers)
      .toContain("lock_official_missing");
    expect(r.sources[0].blockers)
      .toContain("licence_conditional_unverified");
    expect(r.sources[0].blockers)
      .toContain("first_grab_not_released");
    expect(r.suppliable_count).toBe(0);
    expect(r.switch_on_not_suppliable_count).toBe(1);
  });

  it("open facet never upgrades to verified_ok; verified locks still licence-blocked", () => {
    const r = planDataLedgerSwitchJoin({ ...base,
      ledger_rows: [{ ...ledgerRow,
        lock_official: "verified", lock_cross: "verified",
        lock_fetched: "verified",
        licence_facet: "public_domain" }] });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.sources[0].locks_complete).toBe(true);
    expect(r.sources[0].suppliable).toBe(false);
    expect(r.sources[0].blockers).toContain("licence_unknown");
  });

  it("inherited/accessor row fields never impersonate mapped source", () => {
    let getterCalls = 0;
    const evil: Record<string, unknown> = { source_id: "evil" };
    Object.defineProperty(evil, "tier_mapping", {
      enumerable: true,
      get() { getterCalls++; return "gdp_per_capita"; },
    });
    const inherited = Object.create(
      { tier_mapping: "gdp_per_capita" });
    inherited.source_id = "ghost";
    const r = planDataLedgerSwitchJoin({ ...base,
      ledger_rows: [evil, inherited, { tier_mapping: "energy" }] });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(getterCalls).toBe(0);
    expect(r.mapped_count).toBe(0);
    expect(r.excluded_count).toBe(3);
    expect(r.excluded.map((e) => e.blocker)).toEqual([
      "tier_not_mapped", "tier_not_mapped",
      "invalid_ledger_row"]);
  });

  it("empty ledger and bad input fail closed with sellable=0", () => {
    const empty = planDataLedgerSwitchJoin({ ...base,
      ledger_rows: [] });
    expect(empty.ok).toBe(true);
    if (empty.ok) {
      expect(empty.mapped_count).toBe(0);
      expect(empty.excluded_count).toBe(0);
      expect(empty.suppliable_count).toBe(0);
    }
    const bad = planDataLedgerSwitchJoin(
      { ...base, ledger_rows: "nope" } as never);
    expect(bad.ok).toBe(false);
    expect(bad.sellable).toBe(0);
  });
});
