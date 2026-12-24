import { describe, expect, it } from "vitest";
import {
  chartGridCss,
  currentChartGridClaim,
  planCockpitChartGrid,
  validateChartGridClaim,
} from "../../src/lib/cockpit-chart-grid-core";

const good = () => structuredClone(currentChartGridClaim()) as any;

describe("cockpit-chart-grid-core strict validation", () => {
  it("current claim passes, 2 unlocked / 4 locked", () => {
    expect(validateChartGridClaim(good()).ok).toBe(true);
    const plan = planCockpitChartGrid({ claim: good() });
    expect(plan.ok).toBe(true);
    expect(plan.unlocked).toBe(2);
    expect(plan.locked).toBe(4);
    expect(plan.facade_ready).toBe(false);
  });

  it("boundary values pass", () => {
    const c = good();
    c.columns = 6; c.rows = 1; c.gap_px = 0; c.cell_min_px = 80;
    c.concentration = 0; c.template = "solid";
    expect(validateChartGridClaim(c).ok).toBe(true);
    const d = good();
    d.columns = 3; d.rows = 2; d.gap_px = 32; d.cell_min_px = 480;
    d.concentration = 100;
    d.cells[0].span = 3;
    expect(validateChartGridClaim(d).ok).toBe(true);
  });

  it("out-of-range / non-integer / non-finite rejected", () => {
    for (const [k, v] of [
      ["columns", 0], ["columns", 7], ["columns", 2.5],
      ["rows", 0], ["gap_px", -1], ["gap_px", 33],
      ["cell_min_px", 79], ["cell_min_px", 481], ["cell_min_px", 160.5],
      ["concentration", -1], ["concentration", 101],
      ["concentration", 50.5], ["gap_px", Number.NaN],
      ["gap_px", Number.POSITIVE_INFINITY],
    ] as const) {
      const c = good(); c[k] = v;
      expect(validateChartGridClaim(c).ok, `${k}=${v}`).toBe(false);
    }
    const small = good(); small.columns = 2; small.rows = 2;
    expect(validateChartGridClaim(small).defects)
      .toContain("grid-too-small-for-six-cells");
  });

  it("string numbers / boolean impostors / bad template rejected", () => {
    for (const [k, v] of [
      ["columns", "2"], ["gap_px", "12"], ["concentration", true],
      ["enabled", 1], ["enabled", "true"], ["template", "Crystal"],
      ["template", "neon"], ["template", 6],
    ] as const) {
      const c = good(); c[k] = v;
      expect(validateChartGridClaim(c).ok, `${k}=${v}`).toBe(false);
    }
  });

  it("facade/accepted/price impostors rejected", () => {
    for (const [k, v] of [
      ["facade_ready", true], ["facade_ready", 0], ["accepted", true],
      ["price", 0], ["price", "null"], ["price", undefined],
    ] as const) {
      const c = good(); c[k] = v;
      expect(validateChartGridClaim(c).ok, `${k}=${v}`).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth keys rejected", () => {
    const missing = good(); delete missing.rows;
    expect(validateChartGridClaim(missing).ok).toBe(false);
    const extra = good(); extra.purchasable = true;
    expect(validateChartGridClaim(extra).ok).toBe(false);
    const homo = good(); homo["сolumns"] = 2; // Cyrillic с
    expect(validateChartGridClaim(homo).ok).toBe(false);
    const zw = good(); zw["rows​"] = 3;
    expect(validateChartGridClaim(zw).ok).toBe(false);
    const fw = good(); fw["ｒows"] = 3;
    expect(validateChartGridClaim(fw).ok).toBe(false);
  });

  it("cells: exactly six, exact keys, dup id, locked boolean, span", () => {
    const five = good(); five.cells = five.cells.slice(0, 5);
    expect(validateChartGridClaim(five).ok).toBe(false);
    const dup = good(); dup.cells[1].chart_id = dup.cells[0].chart_id;
    expect(validateChartGridClaim(dup).ok).toBe(false);
    const badId = good(); badId.cells[0].chart_id = "Chart 1";
    expect(validateChartGridClaim(badId).ok).toBe(false);
    const badLock = good(); badLock.cells[2].locked = 1;
    expect(validateChartGridClaim(badLock).ok).toBe(false);
    const extraKey = good(); extraKey.cells[0].price = 9;
    expect(validateChartGridClaim(extraKey).ok).toBe(false);
    const homoKey = good(); homoKey.cells[0]["loсked"] = false;
    expect(validateChartGridClaim(homoKey).ok).toBe(false);
    const spanWide = good(); spanWide.cells[0].span = 3; // columns=2
    expect(validateChartGridClaim(spanWide).defects)
      .toContain("cell-0-span-exceeds-columns");
    const spanBad = good(); spanBad.cells[0].span = 0;
    expect(validateChartGridClaim(spanBad).ok).toBe(false);
  });

  it("non-object fail-closed, css empty when invalid/disabled", () => {
    for (const v of [null, undefined, 42, "grid", [], true]) {
      expect(validateChartGridClaim(v).ok).toBe(false);
      expect(chartGridCss(v)).toBe("");
    }
    const off = good(); off.enabled = false;
    expect(validateChartGridClaim(off).ok).toBe(true);
    expect(chartGridCss(off)).toBe("");
    expect(chartGridCss(good())).toContain("repeat(2,minmax(160px,1fr))");
  });

  it("plan strict opts", () => {
    expect(planCockpitChartGrid({ claim: good(), reducedMotion: true }).ok)
      .toBe(true);
    expect(planCockpitChartGrid({ claim: good(), extra: 1 }).ok).toBe(false);
    expect(planCockpitChartGrid({}).ok).toBe(false);
    expect(planCockpitChartGrid({ claim: good(), reducedMotion: "yes" }).ok)
      .toBe(false);
    expect(planCockpitChartGrid(null).ok).toBe(false);
    const bad = good(); bad.price = 100;
    expect(planCockpitChartGrid({ claim: bad }).ok).toBe(false);
  });
});
