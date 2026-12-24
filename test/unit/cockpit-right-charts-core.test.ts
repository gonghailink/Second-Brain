import { describe, expect, it } from "vitest";
import {
  currentRightChartsClaim,
  planCockpitRightCharts,
  rightChartsCells,
  validateRightChartsClaim,
} from "../../src/lib/cockpit-right-charts-core";

const good = () => ({ ...currentRightChartsClaim() });

describe("cockpit-right-charts-core", () => {
  it("current claim passes, cells 2 real / 4 locked", () => {
    expect(validateRightChartsClaim(good()).ok).toBe(true);
    const cells = rightChartsCells(good());
    expect(cells).toHaveLength(6);
    expect(cells.filter((c) => !c.locked)).toHaveLength(2);
    expect(cells.filter((c) => c.locked && c.show_upgrade_hint)).toHaveLength(4);
  });

  it("boundaries: 0/6, 6/0, width/gap edges pass; outside fails", () => {
    expect(validateRightChartsClaim({ ...good(), real_charts: 0, locked_charts: 6 }).ok).toBe(true);
    expect(validateRightChartsClaim({ ...good(), real_charts: 6, locked_charts: 0 }).ok).toBe(true);
    expect(validateRightChartsClaim({ ...good(), width_px: 280, gap_px: 0 }).ok).toBe(true);
    expect(validateRightChartsClaim({ ...good(), width_px: 520, gap_px: 32 }).ok).toBe(true);
    expect(validateRightChartsClaim({ ...good(), width_px: 279 }).ok).toBe(false);
    expect(validateRightChartsClaim({ ...good(), gap_px: 33 }).ok).toBe(false);
    expect(validateRightChartsClaim({ ...good(), real_charts: 3 }).ok).toBe(false); // sum
    expect(validateRightChartsClaim({ ...good(), total_charts: 5 }).ok).toBe(false);
    expect(validateRightChartsClaim({ ...good(), panel_title: "Charts" }).ok).toBe(false);
  });

  it("example numbers must be labelled; brain/none source pinned", () => {
    expect(validateRightChartsClaim({ ...good(), example_data: false }).ok).toBe(false);
    expect(validateRightChartsClaim({
      ...good(), data_source: "brain", example_data: false,
    }).ok).toBe(true);
    expect(validateRightChartsClaim({ ...good(), data_source: "brain" }).ok).toBe(false);
    expect(validateRightChartsClaim({
      ...good(), data_source: "none", example_data: false,
      knowledge_nodes: 0, knowledge_links: 0,
    }).ok).toBe(true);
    expect(validateRightChartsClaim({
      ...good(), data_source: "none", example_data: false,
    }).ok).toBe(false);
    expect(validateRightChartsClaim({ ...good(), data_source: "mock" }).ok).toBe(false);
  });

  it("strict types: string/NaN/Infinity/boolean numbers rejected", () => {
    for (const bad of ["2", Number.NaN, Number.POSITIVE_INFINITY, true, 2.5, null]) {
      expect(validateRightChartsClaim({ ...good(), real_charts: bad }).ok).toBe(false);
    }
    expect(validateRightChartsClaim({ ...good(), knowledge_nodes: -1 }).ok).toBe(false);
    expect(validateRightChartsClaim({ ...good(), enabled: 1 }).ok).toBe(false);
    expect(validateRightChartsClaim({ ...good(), show_upgrade_hint: "yes" }).ok).toBe(false);
  });

  it("facade/accepted/price impersonation rejected", () => {
    expect(validateRightChartsClaim({ ...good(), facade_ready: true }).ok).toBe(false);
    expect(validateRightChartsClaim({ ...good(), accepted: true }).ok).toBe(false);
    expect(validateRightChartsClaim({ ...good(), price: 0 }).ok).toBe(false);
    expect(validateRightChartsClaim({ ...good(), price: "null" }).ok).toBe(false);
  });

  it("exact keys: extra/missing/homoglyph/zero-width/fullwidth rejected", () => {
    expect(validateRightChartsClaim({ ...good(), purchasable: true }).ok).toBe(false);
    const { gap_px: _g, ...missing } = good();
    expect(validateRightChartsClaim(missing).ok).toBe(false);
    expect(validateRightChartsClaim({ ...good(), "тotal_charts": 6 }).ok).toBe(false);
    expect(validateRightChartsClaim({ ...good(), "ԁata_source": "example" }).ok).toBe(false);
    expect(validateRightChartsClaim({ ...good(), "width​_px": 360 }).ok).toBe(false);
    expect(validateRightChartsClaim({ ...good(), "ｗidth_px": 360 }).ok).toBe(false);
  });

  it("non-object fail-closed, cells empty when invalid/disabled", () => {
    for (const bad of [null, [], "x", 6, undefined]) {
      expect(validateRightChartsClaim(bad).ok).toBe(false);
      expect(rightChartsCells(bad)).toEqual([]);
    }
    expect(rightChartsCells({ ...good(), enabled: false })).toEqual([]);
  });

  it("plan strict opts", () => {
    expect(planCockpitRightCharts(good(), {}).ok).toBe(true);
    expect(planCockpitRightCharts(good(), { reducedMotion: true }).cells).toHaveLength(6);
    expect(planCockpitRightCharts(good(), { reducedMotion: "yes" }).ok).toBe(false);
    expect(planCockpitRightCharts(good(), { purchasable: true }).ok).toBe(false);
    expect(planCockpitRightCharts({ ...good(), price: 1 }, {}).ok).toBe(false);
  });
});
