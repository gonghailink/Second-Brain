import { describe, expect, it } from "vitest";
import {
  currentExportEntryClaim,
  exportEntryLayout,
  exportEntrySummary,
  planCockpitExportEntry,
  validateExportEntryClaim,
} from "../../src/lib/cockpit-export-entry-core";

const good = () => structuredClone(currentExportEntryClaim());

describe("cockpit-export-entry-core strict validation", () => {
  it("current claim passes, layout and summary labelled not-opened", () => {
    expect(validateExportEntryClaim(good()).ok).toBe(true);
    expect(exportEntryLayout(good())).toEqual(
      [["export-scope"], ["export-format"], ["export-history"]]);
    expect(exportEntrySummary(good())).toContain("导出范围");
    expect(exportEntrySummary(good())).toContain("暂无导出");
    expect(exportEntrySummary(good())).toContain("导出未开通");
    expect(exportEntrySummary(good())).toContain("判定待补");
  });

  it("boundary counts/formats/scopes/columns pass", () => {
    for (const format of ["markdown", "pdf", "json", "csv"]) {
      const c = good(); c.export_format = format;
      expect(validateExportEntryClaim(c).ok).toBe(true);
    }
    for (const scope of ["knowledge", "citations", "documents", "data"]) {
      const c = good(); c.export_scope = scope;
      expect(validateExportEntryClaim(c).ok).toBe(true);
    }
    const c = good();
    c.export_count = 99999;
    c.completed_count = 99999;
    c.pending_count = 0;
    c.file_count = 99999;
    c.max_file_mb = 1024;
    c.columns = 2;
    c.sections[0].badge_count = 999;
    expect(validateExportEntryClaim(c).ok).toBe(true);
    expect(exportEntryLayout(c)).toEqual(
      [["export-scope", "export-format"], ["export-history"]]);
    expect(exportEntrySummary(c)).toContain("示例导出 99999");
    const lo = good();
    lo.max_file_mb = 1;
    expect(validateExportEntryClaim(lo).ok).toBe(true);
  });

  it("out-of-range / non-integer / non-finite numbers rejected", () => {
    for (const bad of [-1, 100000, 1.5, "10", true, null,
      Number.NaN, Number.POSITIVE_INFINITY]) {
      const c = good(); c.export_count = bad as never;
      expect(validateExportEntryClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 1025, 2.5, "100", false]) {
      const c = good(); c.max_file_mb = bad as never;
      expect(validateExportEntryClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 3, 1.5, "1", null]) {
      const c = good(); c.columns = bad as never;
      expect(validateExportEntryClaim(c).ok).toBe(false);
    }
    const format = good(); format.export_format = "Markdown";
    expect(validateExportEntryClaim(format).ok).toBe(false);
    const scope = good(); scope.export_scope = "Knowledge";
    expect(validateExportEntryClaim(scope).ok).toBe(false);
  });

  it("non-boolean switches, locked active and open start rejected", () => {
    for (const k of ["enabled", "example_data", "show_example_label",
      "include_source_labels", "official_bite_required",
      "export_opened", "download_available"] as const) {
      const c = good(); c[k] = 1 as never;
      expect(validateExportEntryClaim(c).ok).toBe(false);
    }
    const locked = good();
    locked.active_section = "start-export";
    expect(validateExportEntryClaim(locked).defects)
      .toContain("active-section-locked");
    const open = good();
    open.sections[3].locked = false;
    expect(validateExportEntryClaim(open).defects)
      .toContain("start-export-not-locked");
    const unknown = good();
    unknown.active_section = "Export-Scope";
    expect(validateExportEntryClaim(unknown).ok).toBe(false);
    const history = good();
    history.active_section = "export-history";
    expect(validateExportEntryClaim(history).ok).toBe(true);
  });

  it("example/labels/opened/judgment pinned, counts reconcile", () => {
    const real = good(); real.data_source = "real-brain";
    expect(validateExportEntryClaim(real).defects)
      .toContain("data-source-not-example");
    const hidden = good(); hidden.show_example_label = false;
    expect(validateExportEntryClaim(hidden).defects)
      .toContain("example-label-hidden");
    const noLabels = good(); noLabels.include_source_labels = false;
    expect(validateExportEntryClaim(noLabels).defects)
      .toContain("source-labels-not-included");
    const noBite = good(); noBite.official_bite_required = false;
    expect(validateExportEntryClaim(noBite).defects)
      .toContain("official-bite-not-required");
    const judged = good(); judged.judgment = "pass";
    expect(validateExportEntryClaim(judged).defects)
      .toContain("judgment-not-pending");
    const opened = good(); opened.export_opened = true;
    expect(validateExportEntryClaim(opened).defects)
      .toContain("export-claimed-opened");
    const download = good(); download.download_available = true;
    expect(validateExportEntryClaim(download).defects)
      .toContain("download-claimed-available");
    const mismatch = good();
    mismatch.export_count = 10;
    mismatch.completed_count = 3;
    mismatch.pending_count = 3;
    mismatch.file_count = 3;
    expect(validateExportEntryClaim(mismatch).defects)
      .toContain("completed-plus-pending-mismatch");
    const excessFiles = good();
    excessFiles.export_count = 1; excessFiles.pending_count = 1;
    excessFiles.file_count = 1;
    expect(validateExportEntryClaim(excessFiles).defects)
      .toContain("files-exceed-completed");
    const noFiles = good();
    noFiles.export_count = 2; noFiles.completed_count = 2;
    expect(validateExportEntryClaim(noFiles).defects)
      .toContain("completed-without-files");
    const off = good();
    off.enabled = false;
    off.export_count = 1; off.pending_count = 1;
    expect(validateExportEntryClaim(off).ok).toBe(false);
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    for (const [k, v] of [["facade_ready", true], ["accepted", true],
      ["purchasable", true], ["price", 0], ["price", 9.9]] as const) {
      const c = good(); c[k] = v as never;
      expect(validateExportEntryClaim(c).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys rejected", () => {
    const missing = good() as unknown as Record<string, unknown>;
    delete missing.export_count;
    expect(validateExportEntryClaim(missing).ok).toBe(false);
    const extra = { ...good(), extra_key: 1 };
    expect(validateExportEntryClaim(extra).ok).toBe(false);
    const homo = { ...good(), ["аccepted"]: false };
    expect(validateExportEntryClaim(homo).ok).toBe(false);
    const homoT = { ...good(), ["exporт_count"]: 0 };
    expect(validateExportEntryClaim(homoT).ok).toBe(false);
    const homoD = { ...good(), ["ԁownload_available"]: false };
    expect(validateExportEntryClaim(homoD).ok).toBe(false);
    const zw = { ...good(), ["export_count​"]: 0 };
    expect(validateExportEntryClaim(zw).ok).toBe(false);
    const fw = { ...good(), ["ｅｘport_count"]: 0 };
    expect(validateExportEntryClaim(fw).ok).toBe(false);
    const sym = { ...good(), [Symbol("x")]: 1 };
    expect(validateExportEntryClaim(sym).ok).toBe(false);
    const entryBad = good();
    (entryBad.sections[0] as unknown as Record<string, unknown>)["lоcked"] = false;
    expect(validateExportEntryClaim(entryBad).ok).toBe(false);
  });

  it("section order/labels/count pinned", () => {
    const swapped = good();
    [swapped.sections[0], swapped.sections[1]] =
      [swapped.sections[1], swapped.sections[0]];
    expect(validateExportEntryClaim(swapped).ok).toBe(false);
    const relabel = good();
    relabel.sections[2].label_zh = "记录";
    expect(validateExportEntryClaim(relabel).ok).toBe(false);
    const short = good();
    short.sections = short.sections.slice(0, 3);
    expect(validateExportEntryClaim(short).ok).toBe(false);
  });

  it("non-object fail-closed, disabled empty layout/summary", () => {
    for (const bad of [null, 42, "x", [], true]) {
      expect(validateExportEntryClaim(bad).ok).toBe(false);
    }
    const off = good(); off.enabled = false;
    expect(validateExportEntryClaim(off).ok).toBe(true);
    expect(exportEntryLayout(off)).toEqual([]);
    expect(exportEntrySummary(off)).toBe("");
    expect(exportEntryLayout(null)).toEqual([]);
    expect(exportEntrySummary("x")).toBe("");
  });

  it("plan strict opts, pending recomputed, reducedMotion", () => {
    const p = planCockpitExportEntry({
      exportCount: 25, completedCount: 10, fileCount: 10,
      exportFormat: "pdf", exportScope: "citations", columns: 2,
    });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.claim.pending_count).toBe(15);
      expect(p.summary_zh).toContain("待处理 15");
      expect(p.summary_zh).toContain("导出未开通");
      expect(p.price).toBeNull();
      expect(p.purchasable).toBe(false);
    }
    expect(planCockpitExportEntry(
      { exportCount: 2, completedCount: 5, fileCount: 5 }).ok)
      .toBe(false);
    expect(planCockpitExportEntry(
      { exportCount: 5, completedCount: 5 }).ok).toBe(false);
    expect(planCockpitExportEntry(
      { exportCount: 5, fileCount: 1 }).ok).toBe(false);
    expect(planCockpitExportEntry(
      { bogus: 1 } as never).ok).toBe(false);
    expect(planCockpitExportEntry(
      { reducedMotion: 1 } as never).ok).toBe(false);
    const still = planCockpitExportEntry(
      { exportCount: 10, completedCount: 10, fileCount: 10,
        reducedMotion: true });
    expect(still.ok).toBe(true);
    if (still.ok) {
      expect(still.layout).toEqual([]);
      expect(still.claim.export_count).toBe(0);
      expect(still.claim.file_count).toBe(0);
    }
  });
});
