import { describe, expect, it } from "vitest";
import { planDataSourceSwitchVerdict } from "../../src/lib/data-source-switch-verdict-core";

const full = {
  source_id: "imf-weo", category_id: "gdp_per_capita",
  switch_on: true,
  locks: { official: true, cross: true, liveGrab: true },
  licence: "verified_ok", first_grab_released: true,
  commercial_double_pass: true,
};
const base = { tier: "medium",
  purchased_category_ids: ["gdp_per_capita"] };

describe("switch verdict source list bound", () => {
  it("clean list still suppliable, sellable 0; over cap named", () => {
    const ok = planDataSourceSwitchVerdict({ ...base, sources: [full] });
    expect(ok.ok && ok.sources[0].suppliable).toBe(true);
    expect(ok.sellable).toBe(0);
    const many = Array.from({ length: 1025 }, (_, i) =>
      ({ ...full, source_id: `s${i}` }));
    const r = planDataSourceSwitchVerdict({ ...base, sources: many });
    expect(!r.ok && r.error).toBe("too_many_sources");
  });
  it("element accessor never called, hidden/sparse/ghost rejected", () => {
    let called = 0;
    const acc: unknown[] = [];
    Object.defineProperty(acc, "0", { enumerable: true,
      get() { called++; return full; } });
    acc.length = 1;
    const r1 = planDataSourceSwitchVerdict({ ...base, sources: acc });
    expect(called).toBe(0);
    expect(!r1.ok && r1.error).toBe("invalid_switch_verdict_input");

    const hidden: unknown[] = [];
    Object.defineProperty(hidden, "0",
      { enumerable: false, value: full });
    hidden.length = 1;
    const r2 = planDataSourceSwitchVerdict({ ...base, sources: hidden });
    expect(!r2.ok && r2.error).toBe("invalid_switch_verdict_input");

    const sparse: unknown[] = [];
    sparse.length = 1;
    const r3 = planDataSourceSwitchVerdict({ ...base, sources: sparse });
    expect(!r3.ok && r3.error).toBe("invalid_switch_verdict_input");

    const ghost = [full] as unknown[] & Record<string, unknown>;
    ghost.extra = full;
    const r4 = planDataSourceSwitchVerdict({ ...base, sources: ghost });
    expect(!r4.ok && r4.error).toBe("invalid_switch_verdict_input");
    expect(r4.sellable).toBe(0);
  });
});
