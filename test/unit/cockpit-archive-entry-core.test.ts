import { describe, expect, it } from "vitest";
import {
  currentArchiveEntryClaim,
  archiveEntryLayout,
  archiveEntrySummary,
  planCockpitArchiveEntry,
  validateArchiveEntryClaim,
} from "../../src/lib/cockpit-archive-entry-core";

const good = () => structuredClone(currentArchiveEntryClaim());

describe("cockpit-archive-entry-core strict validation", () => {
  it("current claim passes, layout and summary labelled not-opened", () => {
    expect(validateArchiveEntryClaim(good()).ok).toBe(true);
    expect(archiveEntryLayout(good())).toEqual(
      [["archive-scope"], ["archive-format"], ["archive-record"]]);
    expect(archiveEntrySummary(good())).toContain("归档范围");
    expect(archiveEntrySummary(good())).toContain("暂无归档记录");
    expect(archiveEntrySummary(good())).toContain("归档未开通");
    expect(archiveEntrySummary(good())).toContain("判定待补");
  });

  it("boundary counts/formats/scopes/columns pass", () => {
    for (const format of ["manual", "scheduled", "cold-tier", "full"]) {
      const c = good(); c.archive_mode = format;
      expect(validateArchiveEntryClaim(c).ok).toBe(true);
    }
    for (const scope of ["brain", "user-data", "team", "system"]) {
      const c = good(); c.archive_scope = scope;
      expect(validateArchiveEntryClaim(c).ok).toBe(true);
    }
    const c = good();
    c.archive_count = 99999;
    c.completed_count = 99999;
    c.pending_count = 0;
    c.file_count = 99999;
    c.max_archive_mb = 1024;
    c.archive_retention_days = 3650;
    c.cold_copy_count = 2;
    c.columns = 2;
    c.sections[0].badge_count = 999;
    expect(validateArchiveEntryClaim(c).ok).toBe(true);
    expect(archiveEntryLayout(c)).toEqual(
      [["archive-scope", "archive-format"], ["archive-record"]]);
    expect(archiveEntrySummary(c)).toContain("示例归档记录 99999");
    const lo = good();
    lo.max_archive_mb = 1;
    lo.archive_retention_days = 1;
    expect(validateArchiveEntryClaim(lo).ok).toBe(true);
  });

  it("out-of-range / non-integer / non-finite numbers rejected", () => {
    for (const bad of [-1, 100000, 1.5, "10", true, null,
      Number.NaN, Number.POSITIVE_INFINITY]) {
      const c = good(); c.archive_count = bad as never;
      expect(validateArchiveEntryClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 1025, 2.5, "100", false]) {
      const c = good(); c.max_archive_mb = bad as never;
      expect(validateArchiveEntryClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 3651, 1.5, "365", false]) {
      const c = good(); c.archive_retention_days = bad as never;
      expect(validateArchiveEntryClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 3, 1.5, "1", null]) {
      const c = good(); c.columns = bad as never;
      expect(validateArchiveEntryClaim(c).ok).toBe(false);
    }
    const format = good(); format.archive_mode = "Markdown";
    expect(validateArchiveEntryClaim(format).ok).toBe(false);
    const scope = good(); scope.archive_scope = "Knowledge";
    expect(validateArchiveEntryClaim(scope).ok).toBe(false);
  });

  it("non-boolean switches, locked active and open start rejected", () => {
    for (const k of ["enabled", "example_data", "show_example_label",
      "integrity_check_required", "encryption_required", "official_bite_required",
      "archive_opened", "start_available"] as const) {
      const c = good(); c[k] = 1 as never;
      expect(validateArchiveEntryClaim(c).ok).toBe(false);
    }
    const locked = good();
    locked.active_section = "start-archive";
    expect(validateArchiveEntryClaim(locked).defects)
      .toContain("active-section-locked");
    const open = good();
    open.sections[3].locked = false;
    expect(validateArchiveEntryClaim(open).defects)
      .toContain("start-archive-not-locked");
    const unknown = good();
    unknown.active_section = "Archive-Scope";
    expect(validateArchiveEntryClaim(unknown).ok).toBe(false);
    const history = good();
    history.active_section = "archive-record";
    expect(validateArchiveEntryClaim(history).ok).toBe(true);
  });

  it("example/labels/opened/judgment pinned, counts reconcile", () => {
    const real = good(); real.data_source = "real-brain";
    expect(validateArchiveEntryClaim(real).defects)
      .toContain("data-source-not-example");
    const hidden = good(); hidden.show_example_label = false;
    expect(validateArchiveEntryClaim(hidden).defects)
      .toContain("example-label-hidden");
    const noLabels = good(); noLabels.integrity_check_required = false;
    expect(validateArchiveEntryClaim(noLabels).defects)
      .toContain("integrity-check-not-required");
    const noConfirm = good(); noConfirm.confirmation_required = false;
    expect(validateArchiveEntryClaim(noConfirm).defects)
      .toContain("confirmation-not-required");
    const noEnc = good(); noEnc.encryption_required = false;
    expect(validateArchiveEntryClaim(noEnc).defects)
      .toContain("encryption-not-required");
    const noBite = good(); noBite.official_bite_required = false;
    expect(validateArchiveEntryClaim(noBite).defects)
      .toContain("official-bite-not-required");
    const judged = good(); judged.judgment = "pass";
    expect(validateArchiveEntryClaim(judged).defects)
      .toContain("judgment-not-pending");
    const opened = good(); opened.archive_opened = true;
    expect(validateArchiveEntryClaim(opened).defects)
      .toContain("archive-claimed-opened");
    const upload = good(); upload.start_available = true;
    expect(validateArchiveEntryClaim(upload).defects)
      .toContain("start-claimed-available");
    const mismatch = good();
    mismatch.archive_count = 10;
    mismatch.completed_count = 3;
    mismatch.pending_count = 3;
    mismatch.file_count = 3;
    expect(validateArchiveEntryClaim(mismatch).defects)
      .toContain("completed-plus-pending-mismatch");
    const excessFiles = good();
    excessFiles.archive_count = 1; excessFiles.pending_count = 1;
    excessFiles.file_count = 1;
    expect(validateArchiveEntryClaim(excessFiles).defects)
      .toContain("files-exceed-completed");
    const noFiles = good();
    noFiles.archive_count = 2; noFiles.completed_count = 2;
    expect(validateArchiveEntryClaim(noFiles).defects)
      .toContain("completed-without-files");
    const off = good();
    off.enabled = false;
    off.archive_count = 1; off.pending_count = 1;
    expect(validateArchiveEntryClaim(off).ok).toBe(false);
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    for (const [k, v] of [["facade_ready", true], ["accepted", true],
      ["purchasable", true], ["price", 0], ["price", 9.9]] as const) {
      const c = good(); c[k] = v as never;
      expect(validateArchiveEntryClaim(c).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys rejected", () => {
    const missing = good() as unknown as Record<string, unknown>;
    delete missing.archive_count;
    expect(validateArchiveEntryClaim(missing).ok).toBe(false);
    const extra = { ...good(), extra_key: 1 };
    expect(validateArchiveEntryClaim(extra).ok).toBe(false);
    const homo = { ...good(), ["аccepted"]: false };
    expect(validateArchiveEntryClaim(homo).ok).toBe(false);
    const homoT = { ...good(), ["snapshoт_count"]: 0 };
    expect(validateArchiveEntryClaim(homoT).ok).toBe(false);
    const homoD = { ...good(), ["ԁownload_available"]: false };
    expect(validateArchiveEntryClaim(homoD).ok).toBe(false);
    const zw = { ...good(), ["archive_count​"]: 0 };
    expect(validateArchiveEntryClaim(zw).ok).toBe(false);
    const fw = { ...good(), ["ｓnapshot_count"]: 0 };
    expect(validateArchiveEntryClaim(fw).ok).toBe(false);
    const sym = { ...good(), [Symbol("x")]: 1 };
    expect(validateArchiveEntryClaim(sym).ok).toBe(false);
    const entryBad = good();
    (entryBad.sections[0] as unknown as Record<string, unknown>)["lоcked"] = false;
    expect(validateArchiveEntryClaim(entryBad).ok).toBe(false);
  });

  it("section order/labels/count pinned", () => {
    const swapped = good();
    [swapped.sections[0], swapped.sections[1]] =
      [swapped.sections[1], swapped.sections[0]];
    expect(validateArchiveEntryClaim(swapped).ok).toBe(false);
    const relabel = good();
    relabel.sections[2].label_zh = "记录";
    expect(validateArchiveEntryClaim(relabel).ok).toBe(false);
    const short = good();
    short.sections = short.sections.slice(0, 3);
    expect(validateArchiveEntryClaim(short).ok).toBe(false);
  });

  it("non-object fail-closed, disabled empty layout/summary", () => {
    for (const bad of [null, 42, "x", [], true]) {
      expect(validateArchiveEntryClaim(bad).ok).toBe(false);
    }
    const off = good(); off.enabled = false;
    expect(validateArchiveEntryClaim(off).ok).toBe(true);
    expect(archiveEntryLayout(off)).toEqual([]);
    expect(archiveEntrySummary(off)).toBe("");
    expect(archiveEntryLayout(null)).toEqual([]);
    expect(archiveEntrySummary("x")).toBe("");
  });

  it("plan strict opts, pending recomputed, reducedMotion", () => {
    const p = planCockpitArchiveEntry({
      archiveCount: 25, completedCount: 10, fileCount: 10,
      archiveMode: "cold-tier", archiveScope: "user-data", archiveRetentionDays: 900, columns: 2,
    });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.claim.pending_count).toBe(15);
      expect(p.summary_zh).toContain("待处理 15");
      expect(p.summary_zh).toContain("归档未开通");
      expect(p.price).toBeNull();
      expect(p.purchasable).toBe(false);
    }
    expect(planCockpitArchiveEntry(
      { archiveCount: 2, completedCount: 5, fileCount: 5 }).ok)
      .toBe(false);
    expect(planCockpitArchiveEntry(
      { archiveCount: 5, completedCount: 5 }).ok).toBe(false);
    expect(planCockpitArchiveEntry(
      { archiveCount: 5, fileCount: 1 }).ok).toBe(false);
    expect(planCockpitArchiveEntry(
      { bogus: 1 } as never).ok).toBe(false);
    expect(planCockpitArchiveEntry(
      { reducedMotion: 1 } as never).ok).toBe(false);
    const still = planCockpitArchiveEntry(
      { archiveCount: 10, completedCount: 10, fileCount: 10,
        reducedMotion: true });
    expect(still.ok).toBe(true);
    if (still.ok) {
      expect(still.layout).toEqual([]);
      expect(still.claim.archive_count).toBe(0);
      expect(still.claim.file_count).toBe(0);
    }
  });
  it("lifecycle pins: source retained, cold copies<=2, 30d recovery", () => {
    for (const k of ["immutable_purchased", "delete_source_after_archive"] as const) {
      const c = good(); c[k] = true;
      expect(validateArchiveEntryClaim(c).ok).toBe(false);
    }
    for (const k of ["source_retained", "export_offered",
      "configurable", "encryption_required"] as const) {
      const c = good(); c[k] = false;
      expect(validateArchiveEntryClaim(c).ok).toBe(false);
    }
    const excess = good(); excess.cold_copy_count = 3;
    expect(validateArchiveEntryClaim(excess).ok).toBe(false);
    const noCompleted = good(); noCompleted.cold_copy_count = 1;
    expect(validateArchiveEntryClaim(noCompleted).defects)
      .toContain("cold-copies-without-completed");
    const rec = good(); rec.recovery_window_days = 29;
    expect(validateArchiveEntryClaim(rec).ok).toBe(false);
    expect(planCockpitArchiveEntry(
      { archiveCount: 2, completedCount: 2, fileCount: 2, coldCopyCount: 2 }).ok).toBe(true);
    expect(planCockpitArchiveEntry(
      { coldCopyCount: 1 }).ok).toBe(false);
  });
});
