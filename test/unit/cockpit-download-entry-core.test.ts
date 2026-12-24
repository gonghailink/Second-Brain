import { describe, expect, it } from "vitest";
import {
  currentDownloadEntryClaim,
  downloadEntryLayout,
  downloadEntrySummary,
  planCockpitDownloadEntry,
  validateDownloadEntryClaim,
} from "../../src/lib/cockpit-download-entry-core";

const good = () => structuredClone(currentDownloadEntryClaim());

describe("cockpit-download-entry-core strict validation", () => {
  it("current claim passes, layout and summary labelled not-opened", () => {
    expect(validateDownloadEntryClaim(good()).ok).toBe(true);
    expect(downloadEntryLayout(good())).toEqual(
      [["download-overview"], ["select-file"], ["download-confirm"]]);
    expect(downloadEntrySummary(good())).toContain("下载总览");
    expect(downloadEntrySummary(good())).toContain("暂无下载记录");
    expect(downloadEntrySummary(good())).toContain("下载入口未开通");
    expect(downloadEntrySummary(good())).toContain("R2加密冷仓至多两份");
    expect(downloadEntrySummary(good())).toContain("真建仓待点头");
    expect(downloadEntrySummary(good())).toContain("判定待补");
  });

  it("boundary counts/formats/scopes/columns pass", () => {
    for (const format of ["manual", "scheduled", "point-in-time", "full"]) {
      const c = good(); c.download_mode = format;
      expect(validateDownloadEntryClaim(c).ok).toBe(true);
    }
    for (const scope of ["brain", "user-data", "team", "system"]) {
      const c = good(); c.download_scope = scope;
      expect(validateDownloadEntryClaim(c).ok).toBe(true);
    }
    const c = good();
    c.download_count = 99999;
    c.completed_count = 99999;
    c.pending_count = 0;
    c.file_count = 99999;
    c.max_download_mb = 1024;
    c.snapshot_retention_days = 3650;
    c.download_copy_count = 2;
    c.columns = 2;
    c.sections[0].badge_count = 999;
    expect(validateDownloadEntryClaim(c).ok).toBe(true);
    expect(downloadEntryLayout(c)).toEqual(
      [["download-overview", "select-file"], ["download-confirm"]]);
    expect(downloadEntrySummary(c)).toContain("示例下载记录 99999");
    const lo = good();
    lo.max_download_mb = 1;
    lo.snapshot_retention_days = 1;
    expect(validateDownloadEntryClaim(lo).ok).toBe(true);
  });

  it("out-of-range / non-integer / non-finite numbers rejected", () => {
    for (const bad of [-1, 100000, 1.5, "10", true, null,
      Number.NaN, Number.POSITIVE_INFINITY]) {
      const c = good(); c.download_count = bad as never;
      expect(validateDownloadEntryClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 1025, 2.5, "100", false]) {
      const c = good(); c.max_download_mb = bad as never;
      expect(validateDownloadEntryClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 3651, 1.5, "365", false]) {
      const c = good(); c.snapshot_retention_days = bad as never;
      expect(validateDownloadEntryClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 3, 1.5, "1", null]) {
      const c = good(); c.columns = bad as never;
      expect(validateDownloadEntryClaim(c).ok).toBe(false);
    }
    const format = good(); format.download_mode = "Markdown";
    expect(validateDownloadEntryClaim(format).ok).toBe(false);
    const scope = good(); scope.download_scope = "Knowledge";
    expect(validateDownloadEntryClaim(scope).ok).toBe(false);
  });

  it("non-boolean switches, locked active and open start rejected", () => {
    for (const k of ["enabled", "example_data", "show_example_label",
      "integrity_check_required", "encryption_required", "official_bite_required",
      "download_opened", "start_available"] as const) {
      const c = good(); c[k] = 1 as never;
      expect(validateDownloadEntryClaim(c).ok).toBe(false);
    }
    const locked = good();
    locked.active_section = "start-download";
    expect(validateDownloadEntryClaim(locked).defects)
      .toContain("active-section-locked");
    const open = good();
    open.sections[3].locked = false;
    expect(validateDownloadEntryClaim(open).defects)
      .toContain("start-download-not-locked");
    const unknown = good();
    unknown.active_section = "Cold-Overview";
    expect(validateDownloadEntryClaim(unknown).ok).toBe(false);
    const history = good();
    history.active_section = "download-confirm";
    expect(validateDownloadEntryClaim(history).ok).toBe(true);
  });

  it("example/labels/opened/judgment pinned, counts reconcile", () => {
    const real = good(); real.data_source = "real-brain";
    expect(validateDownloadEntryClaim(real).defects)
      .toContain("data-source-not-example");
    const hidden = good(); hidden.show_example_label = false;
    expect(validateDownloadEntryClaim(hidden).defects)
      .toContain("example-label-hidden");
    const noLabels = good(); noLabels.integrity_check_required = false;
    expect(validateDownloadEntryClaim(noLabels).defects)
      .toContain("integrity-check-not-required");
    const noConfirm = good(); noConfirm.confirmation_required = false;
    expect(validateDownloadEntryClaim(noConfirm).defects)
      .toContain("confirmation-not-required");
    const noEnc = good(); noEnc.encryption_required = false;
    expect(validateDownloadEntryClaim(noEnc).defects)
      .toContain("encryption-not-required");
    const noBite = good(); noBite.official_bite_required = false;
    expect(validateDownloadEntryClaim(noBite).defects)
      .toContain("official-bite-not-required");
    const judged = good(); judged.judgment = "pass";
    expect(validateDownloadEntryClaim(judged).defects)
      .toContain("judgment-not-pending");
    const opened = good(); opened.download_opened = true;
    expect(validateDownloadEntryClaim(opened).defects)
      .toContain("download-claimed-opened");
    const upload = good(); upload.start_available = true;
    expect(validateDownloadEntryClaim(upload).defects)
      .toContain("start-claimed-available");
    const mismatch = good();
    mismatch.download_count = 10;
    mismatch.completed_count = 3;
    mismatch.pending_count = 3;
    mismatch.file_count = 3;
    expect(validateDownloadEntryClaim(mismatch).defects)
      .toContain("completed-plus-pending-mismatch");
    const excessFiles = good();
    excessFiles.download_count = 1; excessFiles.pending_count = 1;
    excessFiles.file_count = 1;
    expect(validateDownloadEntryClaim(excessFiles).defects)
      .toContain("files-exceed-completed");
    const noFiles = good();
    noFiles.download_count = 2; noFiles.completed_count = 2;
    expect(validateDownloadEntryClaim(noFiles).defects)
      .toContain("completed-without-files");
    const off = good();
    off.enabled = false;
    off.download_count = 1; off.pending_count = 1;
    expect(validateDownloadEntryClaim(off).ok).toBe(false);
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    for (const [k, v] of [["facade_ready", true], ["accepted", true],
      ["purchasable", true], ["price", 0], ["price", 9.9]] as const) {
      const c = good(); c[k] = v as never;
      expect(validateDownloadEntryClaim(c).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys rejected", () => {
    const missing = good() as unknown as Record<string, unknown>;
    delete missing.download_count;
    expect(validateDownloadEntryClaim(missing).ok).toBe(false);
    const extra = { ...good(), extra_key: 1 };
    expect(validateDownloadEntryClaim(extra).ok).toBe(false);
    const homo = { ...good(), ["аccepted"]: false };
    expect(validateDownloadEntryClaim(homo).ok).toBe(false);
    const homoT = { ...good(), ["downloаd_count"]: 0 };
    expect(validateDownloadEntryClaim(homoT).ok).toBe(false);
    const homoD = { ...good(), ["ԁownload_opened"]: false };
    expect(validateDownloadEntryClaim(homoD).ok).toBe(false);
    const zw = { ...good(), ["download_count​"]: 0 };
    expect(validateDownloadEntryClaim(zw).ok).toBe(false);
    const fw = { ...good(), ["ｓnapshot_count"]: 0 };
    expect(validateDownloadEntryClaim(fw).ok).toBe(false);
    const sym = { ...good(), [Symbol("x")]: 1 };
    expect(validateDownloadEntryClaim(sym).ok).toBe(false);
    const entryBad = good();
    (entryBad.sections[0] as unknown as Record<string, unknown>)["lоcked"] = false;
    expect(validateDownloadEntryClaim(entryBad).ok).toBe(false);
  });

  it("section order/labels/count pinned", () => {
    const swapped = good();
    [swapped.sections[0], swapped.sections[1]] =
      [swapped.sections[1], swapped.sections[0]];
    expect(validateDownloadEntryClaim(swapped).ok).toBe(false);
    const relabel = good();
    relabel.sections[2].label_zh = "记录";
    expect(validateDownloadEntryClaim(relabel).ok).toBe(false);
    const short = good();
    short.sections = short.sections.slice(0, 3);
    expect(validateDownloadEntryClaim(short).ok).toBe(false);
  });

  it("non-object fail-closed, disabled empty layout/summary", () => {
    for (const bad of [null, 42, "x", [], true]) {
      expect(validateDownloadEntryClaim(bad).ok).toBe(false);
    }
    const off = good(); off.enabled = false;
    expect(validateDownloadEntryClaim(off).ok).toBe(true);
    expect(downloadEntryLayout(off)).toEqual([]);
    expect(downloadEntrySummary(off)).toBe("");
    expect(downloadEntryLayout(null)).toEqual([]);
    expect(downloadEntrySummary("x")).toBe("");
  });

  it("plan strict opts, pending recomputed, reducedMotion", () => {
    const p = planCockpitDownloadEntry({
      downloadCount: 25, completedCount: 10, fileCount: 10,
      downloadMode: "point-in-time", downloadScope: "user-data", snapshotRetentionDays: 900, columns: 2,
    });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.claim.pending_count).toBe(15);
      expect(p.summary_zh).toContain("待处理 15");
      expect(p.summary_zh).toContain("下载入口未开通");
      expect(p.price).toBeNull();
      expect(p.purchasable).toBe(false);
    }
    expect(planCockpitDownloadEntry(
      { downloadCount: 2, completedCount: 5, fileCount: 5 }).ok)
      .toBe(false);
    expect(planCockpitDownloadEntry(
      { downloadCount: 5, completedCount: 5 }).ok).toBe(false);
    expect(planCockpitDownloadEntry(
      { downloadCount: 5, fileCount: 1 }).ok).toBe(false);
    expect(planCockpitDownloadEntry(
      { bogus: 1 } as never).ok).toBe(false);
    expect(planCockpitDownloadEntry(
      { reducedMotion: 1 } as never).ok).toBe(false);
    const still = planCockpitDownloadEntry(
      { downloadCount: 10, completedCount: 10, fileCount: 10,
        reducedMotion: true });
    expect(still.ok).toBe(true);
    if (still.ok) {
      expect(still.layout).toEqual([]);
      expect(still.claim.download_count).toBe(0);
      expect(still.claim.file_count).toBe(0);
    }
  });
  it("lifecycle pins: source retained, point copies<=2, no future point, 30d recovery", () => {
    for (const k of ["immutable_purchased", "delete_source_after_download", "overwrite_existing"] as const) {
      const c = good(); c[k] = true;
      expect(validateDownloadEntryClaim(c).ok).toBe(false);
    }
    for (const k of ["source_retained", "export_offered",
      "configurable", "encryption_required"] as const) {
      const c = good(); c[k] = false;
      expect(validateDownloadEntryClaim(c).ok).toBe(false);
    }
    const excess = good(); excess.download_copy_count = 3;
    expect(validateDownloadEntryClaim(excess).ok).toBe(false);
    const noCompleted = good(); noCompleted.download_copy_count = 1;
    expect(validateDownloadEntryClaim(noCompleted).defects)
      .toContain("download-copy-without-completed");
    const rec = good(); rec.recovery_window_days = 29;
    expect(validateDownloadEntryClaim(rec).ok).toBe(false);
    const tg = good(); tg.storage_provider = "telegram";
    expect(validateDownloadEntryClaim(tg).defects)
      .toContain("storage-provider-not-cloudflare-r2");
    const gh = good(); gh.storage_provider = "github";
    expect(validateDownloadEntryClaim(gh).ok).toBe(false);
    const wh = good(); wh.warehouse_created = true;
    expect(validateDownloadEntryClaim(wh).defects)
      .toContain("warehouse-claimed-created");
    const nod = good(); nod.real_creation_requires_james_nod = false;
    expect(validateDownloadEntryClaim(nod).defects)
      .toContain("real-creation-nod-not-pinned");
    expect(planCockpitDownloadEntry(
      { downloadCount: 2, completedCount: 2, fileCount: 2, downloadCopyCount: 2 }).ok).toBe(true);
    expect(planCockpitDownloadEntry(
      { downloadCopyCount: 3 }).ok).toBe(false);
    const future = good(); future.future_point_allowed = true;
    expect(validateDownloadEntryClaim(future).defects)
      .toContain("future-point-claimed-allowed");
    const noPoint = good(); noPoint.point_in_time_required = false;
    expect(validateDownloadEntryClaim(noPoint).defects)
      .toContain("point-in-time-not-required");
    const old = good(); old.download_age_days = 366;
    expect(validateDownloadEntryClaim(old).defects)
      .toContain("point-older-than-retention");
    const neg = good(); neg.download_age_days = -1;
    expect(validateDownloadEntryClaim(neg).ok).toBe(false);
    expect(planCockpitDownloadEntry({ downloadAgeDays: 30 }).ok).toBe(true);
    expect(planCockpitDownloadEntry({ downloadAgeDays: 9999 }).ok).toBe(false);
  });
});
