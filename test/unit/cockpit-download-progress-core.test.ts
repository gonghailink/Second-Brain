import { describe, expect, it } from "vitest";
import {
  currentDownloadProgressClaim,
  downloadProgressLayout,
  downloadProgressPct,
  downloadProgressSummary,
  planCockpitDownloadProgress,
  validateDownloadProgressClaim,
} from "../../src/lib/cockpit-download-progress-core";

const good = () => structuredClone(currentDownloadProgressClaim());

describe("cockpit-download-progress-core strict validation", () => {
  it("current claim passes, layout and summary labelled not-opened", () => {
    expect(validateDownloadProgressClaim(good()).ok).toBe(true);
    expect(downloadProgressLayout(good())).toEqual(
      [["progress-overview"], ["progress-details"], ["progress-check"]]);
    expect(downloadProgressSummary(good())).toContain("进度总览");
    expect(downloadProgressSummary(good())).toContain("暂无进度记录");
    expect(downloadProgressSummary(good())).toContain("下载进度未开通");
    expect(downloadProgressSummary(good())).toContain("R2加密冷仓至多两份");
    expect(downloadProgressSummary(good())).toContain("真建仓待点头");
    expect(downloadProgressSummary(good())).toContain("判定待补");
  });

  it("boundary counts/formats/scopes/columns pass", () => {
    for (const format of ["manual", "scheduled", "point-in-time", "full"]) {
      const c = good(); c.progress_mode = format;
      expect(validateDownloadProgressClaim(c).ok).toBe(true);
    }
    for (const scope of ["brain", "user-data", "team", "system"]) {
      const c = good(); c.progress_scope = scope;
      expect(validateDownloadProgressClaim(c).ok).toBe(true);
    }
    const c = good();
    c.progress_count = 99999;
    c.completed_count = 99999;
    c.pending_count = 0;
    c.file_count = 99999;
    c.max_progress_mb = 1024;
    c.snapshot_retention_days = 3650;
    c.progress_copy_count = 2;
    c.columns = 2;
    c.sections[0].badge_count = 999;
    expect(validateDownloadProgressClaim(c).ok).toBe(true);
    expect(downloadProgressLayout(c)).toEqual(
      [["progress-overview", "progress-details"], ["progress-check"]]);
    expect(downloadProgressSummary(c)).toContain("示例进度记录 99999");
    const lo = good();
    lo.max_progress_mb = 1;
    lo.snapshot_retention_days = 1;
    expect(validateDownloadProgressClaim(lo).ok).toBe(true);
  });

  it("out-of-range / non-integer / non-finite numbers rejected", () => {
    for (const bad of [-1, 100000, 1.5, "10", true, null,
      Number.NaN, Number.POSITIVE_INFINITY]) {
      const c = good(); c.progress_count = bad as never;
      expect(validateDownloadProgressClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 1025, 2.5, "100", false]) {
      const c = good(); c.max_progress_mb = bad as never;
      expect(validateDownloadProgressClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 3651, 1.5, "365", false]) {
      const c = good(); c.snapshot_retention_days = bad as never;
      expect(validateDownloadProgressClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 3, 1.5, "1", null]) {
      const c = good(); c.columns = bad as never;
      expect(validateDownloadProgressClaim(c).ok).toBe(false);
    }
    const format = good(); format.progress_mode = "Markdown";
    expect(validateDownloadProgressClaim(format).ok).toBe(false);
    const scope = good(); scope.progress_scope = "Knowledge";
    expect(validateDownloadProgressClaim(scope).ok).toBe(false);
  });

  it("non-boolean switches, locked active and open progress rejected", () => {
    for (const k of ["enabled", "example_data", "show_example_label",
      "integrity_check_required", "encryption_required", "official_bite_required",
      "progress_opened", "progress_available"] as const) {
      const c = good(); c[k] = 1 as never;
      expect(validateDownloadProgressClaim(c).ok).toBe(false);
    }
    const locked = good();
    locked.active_section = "progress-view";
    expect(validateDownloadProgressClaim(locked).defects)
      .toContain("active-section-locked");
    const open = good();
    open.sections[3].locked = false;
    expect(validateDownloadProgressClaim(open).defects)
      .toContain("progress-view-not-locked");
    const unknown = good();
    unknown.active_section = "Cold-Overview";
    expect(validateDownloadProgressClaim(unknown).ok).toBe(false);
    const history = good();
    history.active_section = "progress-check";
    expect(validateDownloadProgressClaim(history).ok).toBe(true);
  });

  it("example/labels/opened/judgment pinned, counts reconcile", () => {
    const real = good(); real.data_source = "real-brain";
    expect(validateDownloadProgressClaim(real).defects)
      .toContain("data-source-not-example");
    const hidden = good(); hidden.show_example_label = false;
    expect(validateDownloadProgressClaim(hidden).defects)
      .toContain("example-label-hidden");
    const noLabels = good(); noLabels.integrity_check_required = false;
    expect(validateDownloadProgressClaim(noLabels).defects)
      .toContain("integrity-check-not-required");
    const noConfirm = good(); noConfirm.confirmation_required = false;
    expect(validateDownloadProgressClaim(noConfirm).defects)
      .toContain("confirmation-not-required");
    const noEnc = good(); noEnc.encryption_required = false;
    expect(validateDownloadProgressClaim(noEnc).defects)
      .toContain("encryption-not-required");
    const noBite = good(); noBite.official_bite_required = false;
    expect(validateDownloadProgressClaim(noBite).defects)
      .toContain("official-bite-not-required");
    const judged = good(); judged.judgment = "pass";
    expect(validateDownloadProgressClaim(judged).defects)
      .toContain("judgment-not-pending");
    const opened = good(); opened.progress_opened = true;
    expect(validateDownloadProgressClaim(opened).defects)
      .toContain("progress-claimed-opened");
    const upload = good(); upload.progress_available = true;
    expect(validateDownloadProgressClaim(upload).defects)
      .toContain("progress-claimed-available");
    const mismatch = good();
    mismatch.progress_count = 10;
    mismatch.completed_count = 3;
    mismatch.pending_count = 3;
    mismatch.file_count = 3;
    expect(validateDownloadProgressClaim(mismatch).defects)
      .toContain("completed-plus-pending-mismatch");
    const excessFiles = good();
    excessFiles.progress_count = 1; excessFiles.pending_count = 1;
    excessFiles.file_count = 1;
    expect(validateDownloadProgressClaim(excessFiles).defects)
      .toContain("files-exceed-completed");
    const noFiles = good();
    noFiles.progress_count = 2; noFiles.completed_count = 2;
    expect(validateDownloadProgressClaim(noFiles).defects)
      .toContain("completed-without-files");
    const off = good();
    off.enabled = false;
    off.progress_count = 1; off.pending_count = 1;
    expect(validateDownloadProgressClaim(off).ok).toBe(false);
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    for (const [k, v] of [["facade_ready", true], ["accepted", true],
      ["purchasable", true], ["price", 0], ["price", 9.9]] as const) {
      const c = good(); c[k] = v as never;
      expect(validateDownloadProgressClaim(c).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys rejected", () => {
    const missing = good() as unknown as Record<string, unknown>;
    delete missing.progress_count;
    expect(validateDownloadProgressClaim(missing).ok).toBe(false);
    const extra = { ...good(), extra_key: 1 };
    expect(validateDownloadProgressClaim(extra).ok).toBe(false);
    const homo = { ...good(), ["аccepted"]: false };
    expect(validateDownloadProgressClaim(homo).ok).toBe(false);
    const homoT = { ...good(), ["confіrm_count"]: 0 };
    expect(validateDownloadProgressClaim(homoT).ok).toBe(false);
    const homoD = { ...good(), ["ԁownload_progress_opened"]: false };
    expect(validateDownloadProgressClaim(homoD).ok).toBe(false);
    const zw = { ...good(), ["progress_count​"]: 0 };
    expect(validateDownloadProgressClaim(zw).ok).toBe(false);
    const fw = { ...good(), ["ｓnapshot_count"]: 0 };
    expect(validateDownloadProgressClaim(fw).ok).toBe(false);
    const sym = { ...good(), [Symbol("x")]: 1 };
    expect(validateDownloadProgressClaim(sym).ok).toBe(false);
    const entryBad = good();
    (entryBad.sections[0] as unknown as Record<string, unknown>)["lоcked"] = false;
    expect(validateDownloadProgressClaim(entryBad).ok).toBe(false);
  });

  it("section order/labels/count pinned", () => {
    const swapped = good();
    [swapped.sections[0], swapped.sections[1]] =
      [swapped.sections[1], swapped.sections[0]];
    expect(validateDownloadProgressClaim(swapped).ok).toBe(false);
    const relabel = good();
    relabel.sections[2].label_zh = "记录";
    expect(validateDownloadProgressClaim(relabel).ok).toBe(false);
    const short = good();
    short.sections = short.sections.slice(0, 3);
    expect(validateDownloadProgressClaim(short).ok).toBe(false);
  });

  it("non-object fail-closed, disabled empty layout/summary", () => {
    for (const bad of [null, 42, "x", [], true]) {
      expect(validateDownloadProgressClaim(bad).ok).toBe(false);
    }
    const off = good(); off.enabled = false;
    expect(validateDownloadProgressClaim(off).ok).toBe(true);
    expect(downloadProgressLayout(off)).toEqual([]);
    expect(downloadProgressSummary(off)).toBe("");
    expect(downloadProgressLayout(null)).toEqual([]);
    expect(downloadProgressSummary("x")).toBe("");
  });

  it("plan strict opts, pending recomputed, reducedMotion", () => {
    const p = planCockpitDownloadProgress({
      progressCount: 25, completedCount: 10, fileCount: 10,
      progressMode: "point-in-time", progressScope: "user-data", snapshotRetentionDays: 900, columns: 2,
    });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.claim.pending_count).toBe(15);
      expect(p.summary_zh).toContain("待处理 15");
      expect(p.summary_zh).toContain("下载进度未开通");
      expect(p.price).toBeNull();
      expect(p.purchasable).toBe(false);
    }
    expect(planCockpitDownloadProgress(
      { progressCount: 2, completedCount: 5, fileCount: 5 }).ok)
      .toBe(false);
    expect(planCockpitDownloadProgress(
      { progressCount: 5, completedCount: 5 }).ok).toBe(false);
    expect(planCockpitDownloadProgress(
      { progressCount: 5, fileCount: 1 }).ok).toBe(false);
    expect(planCockpitDownloadProgress(
      { bogus: 1 } as never).ok).toBe(false);
    expect(planCockpitDownloadProgress(
      { reducedMotion: 1 } as never).ok).toBe(false);
    const still = planCockpitDownloadProgress(
      { progressCount: 10, completedCount: 10, fileCount: 10,
        reducedMotion: true });
    expect(still.ok).toBe(true);
    if (still.ok) {
      expect(still.layout).toEqual([]);
      expect(still.claim.progress_count).toBe(0);
      expect(still.claim.file_count).toBe(0);
    }
  });
  it("lifecycle pins: source retained, point copies<=2, no future point, 30d recovery", () => {
    for (const k of ["immutable_purchased", "delete_source_after_progress", "overwrite_existing"] as const) {
      const c = good(); c[k] = true;
      expect(validateDownloadProgressClaim(c).ok).toBe(false);
    }
    for (const k of ["source_retained", "export_offered",
      "configurable", "encryption_required"] as const) {
      const c = good(); c[k] = false;
      expect(validateDownloadProgressClaim(c).ok).toBe(false);
    }
    const excess = good(); excess.progress_copy_count = 3;
    expect(validateDownloadProgressClaim(excess).ok).toBe(false);
    const noCompleted = good(); noCompleted.progress_copy_count = 1;
    expect(validateDownloadProgressClaim(noCompleted).defects)
      .toContain("progress-copy-without-completed");
    const rec = good(); rec.recovery_window_days = 29;
    expect(validateDownloadProgressClaim(rec).ok).toBe(false);
    const tg = good(); tg.storage_provider = "telegram";
    expect(validateDownloadProgressClaim(tg).defects)
      .toContain("storage-provider-not-cloudflare-r2");
    const gh = good(); gh.storage_provider = "github";
    expect(validateDownloadProgressClaim(gh).ok).toBe(false);
    const wh = good(); wh.warehouse_created = true;
    expect(validateDownloadProgressClaim(wh).defects)
      .toContain("warehouse-claimed-created");
    const nod = good(); nod.real_creation_requires_james_nod = false;
    expect(validateDownloadProgressClaim(nod).defects)
      .toContain("real-creation-nod-not-pinned");
    expect(planCockpitDownloadProgress(
      { progressCount: 2, completedCount: 2, fileCount: 2, progressCopyCount: 2 }).ok).toBe(true);
    expect(planCockpitDownloadProgress(
      { progressCopyCount: 3 }).ok).toBe(false);
    const future = good(); future.future_point_allowed = true;
    expect(validateDownloadProgressClaim(future).defects)
      .toContain("future-point-claimed-allowed");
    const noPoint = good(); noPoint.point_in_time_required = false;
    expect(validateDownloadProgressClaim(noPoint).defects)
      .toContain("point-in-time-not-required");
    const old = good(); old.progress_age_days = 366;
    expect(validateDownloadProgressClaim(old).defects)
      .toContain("point-older-than-retention");
    const neg = good(); neg.progress_age_days = -1;
    expect(validateDownloadProgressClaim(neg).ok).toBe(false);
    expect(planCockpitDownloadProgress({ progressAgeDays: 30 }).ok).toBe(true);
    expect(planCockpitDownloadProgress({ progressAgeDays: 9999 }).ok).toBe(false);
  });

  it("progress pct: null without records, exact percent otherwise", () => {
    expect(downloadProgressPct(good())).toBeNull();
    const c = good();
    c.progress_count = 4; c.completed_count = 1; c.pending_count = 3;
    c.file_count = 1;
    expect(validateDownloadProgressClaim(c).ok).toBe(true);
    expect(downloadProgressPct(c)).toBe(25);
    const bad = good(); bad.progress_count = 2;
    expect(downloadProgressPct(bad)).toBeNull();
    expect(downloadProgressPct(null)).toBeNull();
  });
});
