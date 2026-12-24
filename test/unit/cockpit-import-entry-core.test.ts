import { describe, expect, it } from "vitest";
import {
  currentImportEntryClaim,
  importEntryLayout,
  importEntrySummary,
  planCockpitImportEntry,
  validateImportEntryClaim,
} from "../../src/lib/cockpit-import-entry-core";

const good = () => structuredClone(currentImportEntryClaim());

describe("cockpit-import-entry-core strict validation", () => {
  it("current claim passes, layout and summary labelled not-opened", () => {
    expect(validateImportEntryClaim(good()).ok).toBe(true);
    expect(importEntryLayout(good())).toEqual(
      [["import-scope"], ["import-format"], ["import-history"]]);
    expect(importEntrySummary(good())).toContain("导入范围");
    expect(importEntrySummary(good())).toContain("暂无导入");
    expect(importEntrySummary(good())).toContain("导入未开通");
    expect(importEntrySummary(good())).toContain("判定待补");
  });

  it("boundary counts/formats/scopes/columns pass", () => {
    for (const format of ["markdown", "text", "json", "csv"]) {
      const c = good(); c.import_format = format;
      expect(validateImportEntryClaim(c).ok).toBe(true);
    }
    for (const scope of ["knowledge", "citations", "documents", "data"]) {
      const c = good(); c.import_scope = scope;
      expect(validateImportEntryClaim(c).ok).toBe(true);
    }
    const c = good();
    c.import_count = 99999;
    c.completed_count = 99999;
    c.pending_count = 0;
    c.file_count = 99999;
    c.max_file_mb = 1024;
    c.columns = 2;
    c.sections[0].badge_count = 999;
    expect(validateImportEntryClaim(c).ok).toBe(true);
    expect(importEntryLayout(c)).toEqual(
      [["import-scope", "import-format"], ["import-history"]]);
    expect(importEntrySummary(c)).toContain("示例导入 99999");
    const lo = good();
    lo.max_file_mb = 1;
    expect(validateImportEntryClaim(lo).ok).toBe(true);
  });

  it("out-of-range / non-integer / non-finite numbers rejected", () => {
    for (const bad of [-1, 100000, 1.5, "10", true, null,
      Number.NaN, Number.POSITIVE_INFINITY]) {
      const c = good(); c.import_count = bad as never;
      expect(validateImportEntryClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 1025, 2.5, "100", false]) {
      const c = good(); c.max_file_mb = bad as never;
      expect(validateImportEntryClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 3, 1.5, "1", null]) {
      const c = good(); c.columns = bad as never;
      expect(validateImportEntryClaim(c).ok).toBe(false);
    }
    const format = good(); format.import_format = "Markdown";
    expect(validateImportEntryClaim(format).ok).toBe(false);
    const scope = good(); scope.import_scope = "Knowledge";
    expect(validateImportEntryClaim(scope).ok).toBe(false);
  });

  it("non-boolean switches, locked active and open start rejected", () => {
    for (const k of ["enabled", "example_data", "show_example_label",
      "require_source_labels", "official_bite_required",
      "import_opened", "upload_available"] as const) {
      const c = good(); c[k] = 1 as never;
      expect(validateImportEntryClaim(c).ok).toBe(false);
    }
    const locked = good();
    locked.active_section = "start-import";
    expect(validateImportEntryClaim(locked).defects)
      .toContain("active-section-locked");
    const open = good();
    open.sections[3].locked = false;
    expect(validateImportEntryClaim(open).defects)
      .toContain("start-import-not-locked");
    const unknown = good();
    unknown.active_section = "Import-Scope";
    expect(validateImportEntryClaim(unknown).ok).toBe(false);
    const history = good();
    history.active_section = "import-history";
    expect(validateImportEntryClaim(history).ok).toBe(true);
  });

  it("example/labels/opened/judgment pinned, counts reconcile", () => {
    const real = good(); real.data_source = "real-brain";
    expect(validateImportEntryClaim(real).defects)
      .toContain("data-source-not-example");
    const hidden = good(); hidden.show_example_label = false;
    expect(validateImportEntryClaim(hidden).defects)
      .toContain("example-label-hidden");
    const noLabels = good(); noLabels.require_source_labels = false;
    expect(validateImportEntryClaim(noLabels).defects)
      .toContain("source-labels-not-required");
    const noBite = good(); noBite.official_bite_required = false;
    expect(validateImportEntryClaim(noBite).defects)
      .toContain("official-bite-not-required");
    const judged = good(); judged.judgment = "pass";
    expect(validateImportEntryClaim(judged).defects)
      .toContain("judgment-not-pending");
    const opened = good(); opened.import_opened = true;
    expect(validateImportEntryClaim(opened).defects)
      .toContain("import-claimed-opened");
    const upload = good(); upload.upload_available = true;
    expect(validateImportEntryClaim(upload).defects)
      .toContain("upload-claimed-available");
    const mismatch = good();
    mismatch.import_count = 10;
    mismatch.completed_count = 3;
    mismatch.pending_count = 3;
    mismatch.file_count = 3;
    expect(validateImportEntryClaim(mismatch).defects)
      .toContain("completed-plus-pending-mismatch");
    const excessFiles = good();
    excessFiles.import_count = 1; excessFiles.pending_count = 1;
    excessFiles.file_count = 1;
    expect(validateImportEntryClaim(excessFiles).defects)
      .toContain("files-exceed-completed");
    const noFiles = good();
    noFiles.import_count = 2; noFiles.completed_count = 2;
    expect(validateImportEntryClaim(noFiles).defects)
      .toContain("completed-without-files");
    const off = good();
    off.enabled = false;
    off.import_count = 1; off.pending_count = 1;
    expect(validateImportEntryClaim(off).ok).toBe(false);
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    for (const [k, v] of [["facade_ready", true], ["accepted", true],
      ["purchasable", true], ["price", 0], ["price", 9.9]] as const) {
      const c = good(); c[k] = v as never;
      expect(validateImportEntryClaim(c).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys rejected", () => {
    const missing = good() as unknown as Record<string, unknown>;
    delete missing.import_count;
    expect(validateImportEntryClaim(missing).ok).toBe(false);
    const extra = { ...good(), extra_key: 1 };
    expect(validateImportEntryClaim(extra).ok).toBe(false);
    const homo = { ...good(), ["аccepted"]: false };
    expect(validateImportEntryClaim(homo).ok).toBe(false);
    const homoT = { ...good(), ["exporт_count"]: 0 };
    expect(validateImportEntryClaim(homoT).ok).toBe(false);
    const homoD = { ...good(), ["ԁownload_available"]: false };
    expect(validateImportEntryClaim(homoD).ok).toBe(false);
    const zw = { ...good(), ["import_count​"]: 0 };
    expect(validateImportEntryClaim(zw).ok).toBe(false);
    const fw = { ...good(), ["ｅｘport_count"]: 0 };
    expect(validateImportEntryClaim(fw).ok).toBe(false);
    const sym = { ...good(), [Symbol("x")]: 1 };
    expect(validateImportEntryClaim(sym).ok).toBe(false);
    const entryBad = good();
    (entryBad.sections[0] as unknown as Record<string, unknown>)["lоcked"] = false;
    expect(validateImportEntryClaim(entryBad).ok).toBe(false);
  });

  it("section order/labels/count pinned", () => {
    const swapped = good();
    [swapped.sections[0], swapped.sections[1]] =
      [swapped.sections[1], swapped.sections[0]];
    expect(validateImportEntryClaim(swapped).ok).toBe(false);
    const relabel = good();
    relabel.sections[2].label_zh = "记录";
    expect(validateImportEntryClaim(relabel).ok).toBe(false);
    const short = good();
    short.sections = short.sections.slice(0, 3);
    expect(validateImportEntryClaim(short).ok).toBe(false);
  });

  it("non-object fail-closed, disabled empty layout/summary", () => {
    for (const bad of [null, 42, "x", [], true]) {
      expect(validateImportEntryClaim(bad).ok).toBe(false);
    }
    const off = good(); off.enabled = false;
    expect(validateImportEntryClaim(off).ok).toBe(true);
    expect(importEntryLayout(off)).toEqual([]);
    expect(importEntrySummary(off)).toBe("");
    expect(importEntryLayout(null)).toEqual([]);
    expect(importEntrySummary("x")).toBe("");
  });

  it("plan strict opts, pending recomputed, reducedMotion", () => {
    const p = planCockpitImportEntry({
      importCount: 25, completedCount: 10, fileCount: 10,
      importFormat: "text", importScope: "citations", columns: 2,
    });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.claim.pending_count).toBe(15);
      expect(p.summary_zh).toContain("待处理 15");
      expect(p.summary_zh).toContain("导入未开通");
      expect(p.price).toBeNull();
      expect(p.purchasable).toBe(false);
    }
    expect(planCockpitImportEntry(
      { importCount: 2, completedCount: 5, fileCount: 5 }).ok)
      .toBe(false);
    expect(planCockpitImportEntry(
      { importCount: 5, completedCount: 5 }).ok).toBe(false);
    expect(planCockpitImportEntry(
      { importCount: 5, fileCount: 1 }).ok).toBe(false);
    expect(planCockpitImportEntry(
      { bogus: 1 } as never).ok).toBe(false);
    expect(planCockpitImportEntry(
      { reducedMotion: 1 } as never).ok).toBe(false);
    const still = planCockpitImportEntry(
      { importCount: 10, completedCount: 10, fileCount: 10,
        reducedMotion: true });
    expect(still.ok).toBe(true);
    if (still.ok) {
      expect(still.layout).toEqual([]);
      expect(still.claim.import_count).toBe(0);
      expect(still.claim.file_count).toBe(0);
    }
  });
});
