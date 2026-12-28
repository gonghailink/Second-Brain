import { describe, expect, it } from "vitest";
import {
  currentDataCenterClaim,
  dataCenterLayout,
  dataCenterSummary,
  planCockpitDataCenter,
  validateDataCenterClaim,
} from "../../src/lib/cockpit-data-center-core";

const good = () => structuredClone(currentDataCenterClaim());

describe("cockpit data center own-enumerable snapshot", () => {
  it("clean claim/layout/summary/plan unchanged sellable=0", () => {
    const c = good();
    c.columns = 2;
    c.item_count = 5;
    c.source_count = 1;
    expect(validateDataCenterClaim(c)).toMatchObject({
      ok: true, sellable: 0,
    });
    expect(dataCenterLayout(c)).toEqual([
      ["overview", "sources"], ["knowledge-graph", "export"],
    ]);
    expect(dataCenterSummary(c)).toContain("5条");
    const plan = planCockpitDataCenter({ columns: 2 });
    expect(plan.ok).toBe(true);
    expect(plan.sellable).toBe(0);
  });

  it("inherited claim/entry fields read absent, never impersonate", () => {
    const proto = good();
    const c = Object.create(proto) as Record<string, unknown>;
    const v = validateDataCenterClaim(c);
    expect(v.ok).toBe(false);
    expect(v.defects).toContain("missing:enabled");
    expect(dataCenterLayout(c)).toEqual([]);
    const d = good();
    d.sections[0] = Object.create(d.sections[0]);
    expect(validateDataCenterClaim(d).ok).toBe(false);
    expect(validateDataCenterClaim(d).defects)
      .toContain("entry0-missing:id");
  });

  it("accessor/hidden/symbol/ghost refused, getter zero calls", () => {
    let calls = 0;
    const c = good() as unknown as Record<string, unknown>;
    Object.defineProperty(c, "enabled", {
      enumerable: true,
      get() { calls++; return true; },
    });
    expect(validateDataCenterClaim(c).ok).toBe(false);
    expect(dataCenterLayout(c)).toEqual([]);
    expect(calls).toBe(0);

    const d = good() as unknown as Record<string, unknown>;
    Object.defineProperty(d, "ghost", { value: 1 });
    expect(validateDataCenterClaim(d).ok).toBe(false);
    const e = good() as unknown as Record<PropertyKey, unknown>;
    e[Symbol("x")] = 1;
    expect(validateDataCenterClaim(e).defects)
      .toContain("bad-key:symbol");

    const f = good();
    Object.defineProperty(f.sections, "ghost", { value: 1 });
    expect(validateDataCenterClaim(f).defects)
      .toContain("sections-not-four");
    const g = good();
    delete (g.sections as unknown[])[1];
    expect(validateDataCenterClaim(g).ok).toBe(false);

    const h = good();
    let entryCalls = 0;
    Object.defineProperty(h.sections[0], "locked", {
      enumerable: true,
      get() { entryCalls++; return false; },
    });
    expect(validateDataCenterClaim(h).ok).toBe(false);
    expect(entryCalls).toBe(0);
  });

  it("plan opts snapshot: inherited absent, accessor zero calls", () => {
    const inherited = Object.create({ columns: 2 });
    const p = planCockpitDataCenter(inherited);
    expect(p.ok).toBe(true);
    if (p.ok) expect(p.claim.columns).toBe(1);

    let calls = 0;
    const opts: Record<string, unknown> = {};
    Object.defineProperty(opts, "columns", {
      enumerable: true,
      get() { calls++; return 2; },
    });
    expect(planCockpitDataCenter(opts as never).ok).toBe(false);
    expect(calls).toBe(0);

    const hidden: Record<string, unknown> = {};
    Object.defineProperty(hidden, "columns", { value: 2 });
    expect(planCockpitDataCenter(hidden as never).ok).toBe(false);
    const sym: Record<PropertyKey, unknown> = { [Symbol("x")]: 1 };
    expect(planCockpitDataCenter(sym as never).ok).toBe(false);
  });
});
