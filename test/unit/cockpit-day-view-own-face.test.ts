import { describe, expect, it } from "vitest";
import {
  currentDayViewClaim,
  dayViewLayout,
  dayViewSummary,
  planCockpitDayView,
  validateDayViewClaim,
} from "../../src/lib/cockpit-day-view-core";

const good = () => structuredClone(currentDayViewClaim());

describe("cockpit-day-view own face", () => {
  it("clean claim passes with sellable=0", () => {
    const v = validateDayViewClaim(good());
    expect(v.ok).toBe(true);
    expect(v.sellable).toBe(0);
    expect(dayViewLayout(good())).toEqual([
      ["day-overview", "day-grid"], ["day-events"],
    ]);
    const p = planCockpitDayView({ selectedTier: "mid", columns: 3 });
    expect(p.ok).toBe(true);
    expect(p.sellable).toBe(0);
  });

  it("inherited fields read absent, cannot impersonate claim", () => {
    const inherited = Object.create(good());
    const v = validateDayViewClaim(inherited);
    expect(v.ok).toBe(false);
    expect(v.defects).toContain("not-plain-object");
    expect(dayViewLayout(inherited)).toEqual([]);
    expect(dayViewSummary(inherited)).toBe("");
    const partial = { ...good() } as Record<string, unknown>;
    delete partial.columns;
    Object.setPrototypeOf(partial, { columns: 2 });
    expect(validateDayViewClaim(partial).ok).toBe(false);
    const entryInherited = good();
    entryInherited.sections[0] = Object.create(
      entryInherited.sections[0]) as never;
    expect(validateDayViewClaim(entryInherited).ok).toBe(false);
  });

  it("accessor rejected named and getter never called", () => {
    let calls = 0;
    const c = good() as unknown as Record<string, unknown>;
    Object.defineProperty(c, "columns", {
      enumerable: true,
      get() { calls++; return 2; },
    });
    const v = validateDayViewClaim(c);
    expect(v.ok).toBe(false);
    expect(v.defects).toContain("accessor-key:columns");
    expect(dayViewLayout(c)).toEqual([]);
    const entryAcc = good();
    Object.defineProperty(entryAcc.sections[0], "available", {
      enumerable: true,
      get() { calls++; return true; },
    });
    expect(validateDayViewClaim(entryAcc).defects)
      .toContain("entry0-accessor-key:available");
    const arrayAcc = good();
    Object.defineProperty(arrayAcc.sections, "0", {
      enumerable: true,
      get() { calls++; return arrayAcc.sections[1]; },
    });
    expect(validateDayViewClaim(arrayAcc).defects)
      .toContain("entry-accessor:0");
    expect(calls).toBe(0);
  });

  it("hidden/symbol/ghost keys rejected", () => {
    const hidden = good() as unknown as Record<string, unknown>;
    Object.defineProperty(hidden, "extra", { value: 1, enumerable: false });
    expect(validateDayViewClaim(hidden).defects)
      .toContain("hidden-key:extra");
    const sym = { ...good(), [Symbol("x")]: 1 };
    expect(validateDayViewClaim(sym).defects).toContain("symbol-key");
    const ghost = { ...good(), sellable: 1 };
    expect(validateDayViewClaim(ghost).ok).toBe(false);
    const arrayGhost = good() as unknown as Record<string, unknown>;
    (arrayGhost.sections as unknown as Record<string, unknown>).extra = 1;
    expect(validateDayViewClaim(arrayGhost).defects)
      .toContain("sections-bad-key:extra");
    const sparse = good();
    delete (sparse.sections as unknown[])[1];
    expect(validateDayViewClaim(sparse).ok).toBe(false);
  });

  it("opts inherited absent, accessor/hidden/symbol/ghost rejected", () => {
    let calls = 0;
    const inherited = Object.create({ selectedTier: "mid", columns: 3 });
    const p = planCockpitDayView(inherited);
    expect(p.ok).toBe(true);
    if (p.ok) expect(p.claim.selected_tier).toBe("free");
    const acc: Record<string, unknown> = {};
    Object.defineProperty(acc, "columns", {
      enumerable: true,
      get() { calls++; return 3; },
    });
    expect(planCockpitDayView(acc as never).ok).toBe(false);
    expect(calls).toBe(0);
    const hidden: Record<string, unknown> = {};
    Object.defineProperty(hidden, "columns",
      { value: 3, enumerable: false });
    expect(planCockpitDayView(hidden as never).ok).toBe(false);
    expect(planCockpitDayView({ [Symbol("x")]: 1 } as never).ok)
      .toBe(false);
    expect(planCockpitDayView({ sellable: 1 } as never).ok).toBe(false);
  });
});
