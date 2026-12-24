import { describe, expect, it } from "vitest";
import {
  currentDownloadArchiveClaim,
  downloadArchiveLayout,
  downloadArchivePct,
  downloadArchiveSummary,
  planCockpitDownloadArchive,
  validateDownloadArchiveClaim,
} from "../../src/lib/cockpit-download-archive-core";

const good = () => structuredClone(currentDownloadArchiveClaim());

describe("cockpit-download-archive-core strict validation", () => {
  it("current claim passes, layout and summary labelled not-opened", () => {
    expect(validateDownloadArchiveClaim(good()).ok).toBe(true);
    expect(downloadArchiveLayout(good())).toEqual(
      [["archive-overview"], ["archive-details"], ["archive-check"]]);
    expect(downloadArchiveSummary(good())).toContain("归档总览");
    expect(downloadArchiveSummary(good())).toContain("暂无归档记录");
    expect(downloadArchiveSummary(good())).toContain("下载归档未开通");
    expect(downloadArchiveSummary(good())).toContain("R2加密冷仓至多两份");
    expect(downloadArchiveSummary(good())).toContain("真建仓待点头");
    expect(downloadArchiveSummary(good())).toContain("判定待补");
    expect(downloadArchiveSummary(good())).toContain("归档须带清单核对");
    expect(downloadArchiveSummary(good())).toContain("不自动归档不永久删除");
  });

  it("boundary counts/formats/scopes/columns pass", () => {
    for (const format of ["manual", "scheduled", "point-in-time", "full"]) {
      const c = good(); c.archive_mode = format;
      expect(validateDownloadArchiveClaim(c).ok).toBe(true);
    }
    for (const scope of ["brain", "user-data", "team", "system"]) {
      const c = good(); c.archive_scope = scope;
      expect(validateDownloadArchiveClaim(c).ok).toBe(true);
    }
    const c = good();
    c.archive_count = 99999;
    c.archived_count = 99999;
    c.pending_count = 0;
    c.file_count = 99999;
    c.max_archive_mb = 1024;
    c.snapshot_retention_days = 3650;
    c.archive_copy_count = 2;
    c.columns = 2;
    c.sections[0].badge_count = 999;
    expect(validateDownloadArchiveClaim(c).ok).toBe(true);
    expect(downloadArchiveLayout(c)).toEqual(
      [["archive-overview", "archive-details"], ["archive-check"]]);
    expect(downloadArchiveSummary(c)).toContain("示例归档记录 99999");
    const lo = good();
    lo.max_archive_mb = 1;
    lo.snapshot_retention_days = 1;
    expect(validateDownloadArchiveClaim(lo).ok).toBe(true);
  });

  it("out-of-range / non-integer / non-finite numbers rejected", () => {
    for (const bad of [-1, 100000, 1.5, "10", true, null,
      Number.NaN, Number.POSITIVE_INFINITY]) {
      const c = good(); c.archive_count = bad as never;
      expect(validateDownloadArchiveClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 1025, 2.5, "100", false]) {
      const c = good(); c.max_archive_mb = bad as never;
      expect(validateDownloadArchiveClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 3651, 1.5, "365", false]) {
      const c = good(); c.snapshot_retention_days = bad as never;
      expect(validateDownloadArchiveClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 3, 1.5, "1", null]) {
      const c = good(); c.columns = bad as never;
      expect(validateDownloadArchiveClaim(c).ok).toBe(false);
    }
    const format = good(); format.archive_mode = "Markdown";
    expect(validateDownloadArchiveClaim(format).ok).toBe(false);
    const scope = good(); scope.archive_scope = "Knowledge";
    expect(validateDownloadArchiveClaim(scope).ok).toBe(false);
  });

  it("non-boolean switches, locked active and open archive rejected", () => {
    for (const k of ["enabled", "example_data", "show_example_label",
      "integrity_check_required", "encryption_required", "official_bite_required",
      "archive_opened", "archive_available"] as const) {
      const c = good(); c[k] = 1 as never;
      expect(validateDownloadArchiveClaim(c).ok).toBe(false);
    }
    const locked = good();
    locked.active_section = "archive-view";
    expect(validateDownloadArchiveClaim(locked).defects)
      .toContain("active-section-locked");
    const open = good();
    open.sections[3].locked = false;
    expect(validateDownloadArchiveClaim(open).defects)
      .toContain("archive-view-not-locked");
    const unknown = good();
    unknown.active_section = "Cold-Overview";
    expect(validateDownloadArchiveClaim(unknown).ok).toBe(false);
    const history = good();
    history.active_section = "archive-check";
    expect(validateDownloadArchiveClaim(history).ok).toBe(true);
  });

  it("example/labels/opened/judgment pinned, counts reconcile", () => {
    const real = good(); real.data_source = "real-brain";
    expect(validateDownloadArchiveClaim(real).defects)
      .toContain("data-source-not-example");
    const hidden = good(); hidden.show_example_label = false;
    expect(validateDownloadArchiveClaim(hidden).defects)
      .toContain("example-label-hidden");
    const noLabels = good(); noLabels.integrity_check_required = false;
    expect(validateDownloadArchiveClaim(noLabels).defects)
      .toContain("integrity-check-not-required");
    const noConfirm = good(); noConfirm.confirmation_required = false;
    expect(validateDownloadArchiveClaim(noConfirm).defects)
      .toContain("confirmation-not-required");
    const noEnc = good(); noEnc.encryption_required = false;
    const keyStored = good(); keyStored.archive_manifest_required = false;
    expect(validateDownloadArchiveClaim(keyStored).defects).toContain("archive-manifest-not-required");
    const plain = good(); plain.auto_archive_opened = true;
    expect(validateDownloadArchiveClaim(plain).defects).toContain("auto-archive-opened");
    expect(validateDownloadArchiveClaim(noEnc).defects)
      .toContain("encryption-not-required");
    const noBite = good(); noBite.official_bite_required = false;
    expect(validateDownloadArchiveClaim(noBite).defects)
      .toContain("official-bite-not-required");
    const judged = good(); judged.judgment = "pass";
    expect(validateDownloadArchiveClaim(judged).defects)
      .toContain("judgment-not-pending");
    const opened = good(); opened.archive_opened = true;
    expect(validateDownloadArchiveClaim(opened).defects)
      .toContain("archive-claimed-opened");
    const upload = good(); upload.archive_available = true;
    expect(validateDownloadArchiveClaim(upload).defects)
      .toContain("archive-claimed-available");
    const mismatch = good();
    mismatch.archive_count = 10;
    mismatch.archived_count = 3;
    mismatch.pending_count = 3;
    mismatch.file_count = 3;
    expect(validateDownloadArchiveClaim(mismatch).defects)
      .toContain("archived-plus-pending-mismatch");
    const excessFiles = good();
    excessFiles.archive_count = 1; excessFiles.pending_count = 1;
    excessFiles.file_count = 1;
    expect(validateDownloadArchiveClaim(excessFiles).defects)
      .toContain("files-exceed-archived");
    const noFiles = good();
    noFiles.archive_count = 2; noFiles.archived_count = 2;
    expect(validateDownloadArchiveClaim(noFiles).defects)
      .toContain("archived-without-files");
    const off = good();
    off.enabled = false;
    off.archive_count = 1; off.pending_count = 1;
    expect(validateDownloadArchiveClaim(off).ok).toBe(false);
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    for (const [k, v] of [["facade_ready", true], ["accepted", true],
      ["purchasable", true], ["price", 0], ["price", 9.9]] as const) {
      const c = good(); c[k] = v as never;
      expect(validateDownloadArchiveClaim(c).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys rejected", () => {
    const missing = good() as unknown as Record<string, unknown>;
    delete missing.archive_count;
    expect(validateDownloadArchiveClaim(missing).ok).toBe(false);
    const extra = { ...good(), extra_key: 1 };
    expect(validateDownloadArchiveClaim(extra).ok).toBe(false);
    const homo = { ...good(), ["аccepted"]: false };
    expect(validateDownloadArchiveClaim(homo).ok).toBe(false);
    const homoT = { ...good(), ["confіrm_count"]: 0 };
    expect(validateDownloadArchiveClaim(homoT).ok).toBe(false);
    const homoD = { ...good(), ["ԁownload_archive_opened"]: false };
    expect(validateDownloadArchiveClaim(homoD).ok).toBe(false);
    const zw = { ...good(), ["archive_count​"]: 0 };
    expect(validateDownloadArchiveClaim(zw).ok).toBe(false);
    const fw = { ...good(), ["ｓnapshot_count"]: 0 };
    expect(validateDownloadArchiveClaim(fw).ok).toBe(false);
    const sym = { ...good(), [Symbol("x")]: 1 };
    expect(validateDownloadArchiveClaim(sym).ok).toBe(false);
    const entryBad = good();
    (entryBad.sections[0] as unknown as Record<string, unknown>)["lоcked"] = false;
    expect(validateDownloadArchiveClaim(entryBad).ok).toBe(false);
  });

  it("section order/labels/count pinned", () => {
    const swapped = good();
    [swapped.sections[0], swapped.sections[1]] =
      [swapped.sections[1], swapped.sections[0]];
    expect(validateDownloadArchiveClaim(swapped).ok).toBe(false);
    const relabel = good();
    relabel.sections[2].label_zh = "记录";
    expect(validateDownloadArchiveClaim(relabel).ok).toBe(false);
    const short = good();
    short.sections = short.sections.slice(0, 3);
    expect(validateDownloadArchiveClaim(short).ok).toBe(false);
  });

  it("non-object fail-closed, disabled empty layout/summary", () => {
    for (const bad of [null, 42, "x", [], true]) {
      expect(validateDownloadArchiveClaim(bad).ok).toBe(false);
    }
    const off = good(); off.enabled = false;
    expect(validateDownloadArchiveClaim(off).ok).toBe(true);
    expect(downloadArchiveLayout(off)).toEqual([]);
    expect(downloadArchiveSummary(off)).toBe("");
    expect(downloadArchiveLayout(null)).toEqual([]);
    expect(downloadArchiveSummary("x")).toBe("");
  });

  it("plan strict opts, pending recomputed, reducedMotion", () => {
    const p = planCockpitDownloadArchive({
      archiveCount: 25, archivedCount: 10, fileCount: 10,
      archiveMode: "point-in-time", archiveScope: "user-data", snapshotRetentionDays: 900, columns: 2,
    });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.claim.pending_count).toBe(15);
      expect(p.summary_zh).toContain("待处理 15");
      expect(p.summary_zh).toContain("下载归档未开通");
      expect(p.price).toBeNull();
      expect(p.purchasable).toBe(false);
    }
    expect(planCockpitDownloadArchive(
      { archiveCount: 2, archivedCount: 5, fileCount: 5 }).ok)
      .toBe(false);
    expect(planCockpitDownloadArchive(
      { archiveCount: 5, archivedCount: 5 }).ok).toBe(false);
    expect(planCockpitDownloadArchive(
      { archiveCount: 5, fileCount: 1 }).ok).toBe(false);
    expect(planCockpitDownloadArchive(
      { bogus: 1 } as never).ok).toBe(false);
    expect(planCockpitDownloadArchive(
      { reducedMotion: 1 } as never).ok).toBe(false);
    const still = planCockpitDownloadArchive(
      { archiveCount: 10, archivedCount: 10, fileCount: 10,
        reducedMotion: true });
    expect(still.ok).toBe(true);
    if (still.ok) {
      expect(still.layout).toEqual([]);
      expect(still.claim.archive_count).toBe(0);
      expect(still.claim.file_count).toBe(0);
    }
  });
  it("lifecycle pins: source archived, point copies<=2, no future point, 30d recovery", () => {
    for (const k of ["immutable_purchased", "delete_source_after_archive", "overwrite_existing"] as const) {
      const c = good(); c[k] = true;
      expect(validateDownloadArchiveClaim(c).ok).toBe(false);
    }
    for (const k of ["source_retained", "export_offered",
      "configurable", "encryption_required", "archive_manifest_required"] as const) {
      const c = good(); c[k] = false;
      expect(validateDownloadArchiveClaim(c).ok).toBe(false);
    }
    const excess = good(); excess.archive_copy_count = 3;
    expect(validateDownloadArchiveClaim(excess).ok).toBe(false);
    const noArchiveed = good(); noArchiveed.archive_copy_count = 1;
    expect(validateDownloadArchiveClaim(noArchiveed).defects)
      .toContain("archive-copy-without-archived");
    const rec = good(); rec.recovery_window_days = 29;
    expect(validateDownloadArchiveClaim(rec).ok).toBe(false);
    const tg = good(); tg.storage_provider = "telegram";
    expect(validateDownloadArchiveClaim(tg).defects)
      .toContain("storage-provider-not-cloudflare-r2");
    const gh = good(); gh.storage_provider = "github";
    expect(validateDownloadArchiveClaim(gh).ok).toBe(false);
    const wh = good(); wh.warehouse_created = true;
    expect(validateDownloadArchiveClaim(wh).defects)
      .toContain("warehouse-claimed-created");
    const nod = good(); nod.real_creation_requires_james_nod = false;
    expect(validateDownloadArchiveClaim(nod).defects)
      .toContain("real-creation-nod-not-pinned");
    expect(planCockpitDownloadArchive(
      { archiveCount: 2, archivedCount: 2, fileCount: 2, archiveCopyCount: 2 }).ok).toBe(true);
    expect(planCockpitDownloadArchive(
      { archiveCopyCount: 3 }).ok).toBe(false);
    const future = good(); future.future_point_allowed = true;
    expect(validateDownloadArchiveClaim(future).defects)
      .toContain("future-point-claimed-allowed");
    const noPoint = good(); noPoint.point_in_time_required = false;
    expect(validateDownloadArchiveClaim(noPoint).defects)
      .toContain("point-in-time-not-required");
    const old = good(); old.archive_age_days = 366;
    expect(validateDownloadArchiveClaim(old).defects)
      .toContain("point-older-than-retention");
    const neg = good(); neg.archive_age_days = -1;
    expect(validateDownloadArchiveClaim(neg).ok).toBe(false);
    expect(planCockpitDownloadArchive({ archiveAgeDays: 30 }).ok).toBe(true);
    expect(planCockpitDownloadArchive({ archiveAgeDays: 9999 }).ok).toBe(false);
  });

  it("archive pct: null without records, exact percent otherwise", () => {
    expect(downloadArchivePct(good())).toBeNull();
    const c = good();
    c.archive_count = 4; c.archived_count = 1; c.pending_count = 3;
    c.file_count = 1;
    expect(validateDownloadArchiveClaim(c).ok).toBe(true);
    expect(downloadArchivePct(c)).toBe(25);
    const bad = good(); bad.archive_count = 2;
    expect(downloadArchivePct(bad)).toBeNull();
    expect(downloadArchivePct(null)).toBeNull();
  });
});
