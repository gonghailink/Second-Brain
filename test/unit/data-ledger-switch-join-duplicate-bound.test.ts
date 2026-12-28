import { describe, expect, it } from "vitest";
import { planDataLedgerSwitchJoin } from
  "../../src/lib/data-ledger-switch-join-core";

const row = {
  source_id: "imf-weo", tier_mapping: "gdp_per_capita",
  category: "经济财政", lock_official: "unverified",
  lock_cross: "unverified", lock_fetched: "unverified",
  licence_facet: "conditional_unverified", switch_on: true,
};
const base = { tier: "medium",
  purchased_category_ids: ["gdp_per_capita"] };

describe("ledger join duplicate/accessor bound (sellable=0)", () => {
  it("duplicate source_id named excluded, batch survives, closure holds", () => {
    const r = planDataLedgerSwitchJoin({ ...base,
      ledger_rows: [row, { ...row }, { ...row, source_id: "hdx",
        tier_mapping: null, category: "人道灾害" }] });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.ledger_row_count).toBe(3);
    expect(r.mapped_count).toBe(1);
    expect(r.excluded_count).toBe(2);
    expect(r.mapped_count + r.excluded_count)
      .toBe(r.ledger_row_count);
    expect(r.excluded[0].blocker).toBe("duplicate_source_id");
    expect(r.excluded[0].source_id).toBe("imf-weo");
    expect(r.sellable).toBe(0);
  });

  it("element accessor zero-call excluded; polluted array fails closed", () => {
    let calls = 0;
    const rows: unknown[] = [row];
    Object.defineProperty(rows, "1", {
      enumerable: true,
      get() { calls++; return row; },
    });
    rows.length = 2;
    const r = planDataLedgerSwitchJoin({ ...base,
      ledger_rows: rows });
    expect(calls).toBe(0);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.mapped_count).toBe(1);
    expect(r.excluded[0].blocker).toBe("invalid_ledger_row");

    const polluted: unknown[] = [row];
    (polluted as unknown as Record<string, unknown>).ghost = row;
    const bad = planDataLedgerSwitchJoin({ ...base,
      ledger_rows: polluted });
    expect(bad.ok).toBe(false);
    expect(bad.sellable).toBe(0);
  });
});
