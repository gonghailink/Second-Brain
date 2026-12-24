import { describe, expect, it } from "vitest";
import {
  currentDownloadCompleteClaim,
  downloadCompleteLayout,
  downloadCompletePct,
  downloadCompleteSummary,
  planCockpitDownloadComplete,
  validateDownloadCompleteClaim,
} from "../../src/lib/cockpit-download-complete-core";

const good = () => structuredClone(currentDownloadCompleteClaim());

describe("cockpit-download-complete-core strict validation", () => {
  it("current claim passes, layout and summary labelled not-opened", () => {
    expect(validateDownloadCompleteClaim(good()).ok).toBe(true);
    expect(downloadCompleteLayout(good())).toEqual(
      [["complete-overview"], ["complete-details"], ["complete-check"]]);
    expect(downloadCompleteSummary(good())).toContain("完成总览");
    expect(downloadCompleteSummary(good())).toContain("暂无完成记录");
    expect(downloadCompleteSummary(good())).toContain("下载完成未开通");
    expect(downloadCompleteSummary(good())).toContain("R2加密冷仓至多两份");
    expect(downloadCompleteSummary(good())).toContain("真建仓待点头");
    expect(downloadCompleteSummary(good())).toContain("判定待补");
  });

  it("boundary counts/formats/scopes/columns pass", () => {
    for (const format of ["manual", "scheduled", "point-in-time", "full"]) {
      const c = good(); c.complete_mode = format;
      expect(validateDownloadCompleteClaim(c).ok).toBe(true);
    }
    for (const scope of ["brain", "user-data", "team", "system"]) {
      const c = good(); c.complete_scope = scope;
      expect(validateDownloadCompleteClaim(c).ok).toBe(true);
    }
    const c = good();
    c.complete_count = 99999;
    c.completed_count = 99999;
    c.pending_count = 0;
    c.file_count = 99999;
    c.max_complete_mb = 1024;
    c.snapshot_retention_days = 3650;
    c.complete_copy_count = 2;
    c.columns = 2;
    c.sections[0].badge_count = 999;
    expect(validateDownloadCompleteClaim(c).ok).toBe(true);
    expect(downloadCompleteLayout(c)).toEqual(
      [["complete-overview", "complete-details"], ["complete-check"]]);
    expect(downloadCompleteSummary(c)).toContain("示例完成记录 99999");
    const lo = good();
    lo.max_complete_mb = 1;
    lo.snapshot_retention_days = 1;
    expect(validateDownloadCompleteClaim(lo).ok).toBe(true);
  });

  it("out-of-range / non-integer / non-finite numbers rejected", () => {
    for (const bad of [-1, 100000, 1.5, "10", true, null,
      Number.NaN, Number.POSITIVE_INFINITY]) {
      const c = good(); c.complete_count = bad as never;
      expect(validateDownloadCompleteClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 1025, 2.5, "100", false]) {
      const c = good(); c.max_complete_mb = bad as never;
      expect(validateDownloadCompleteClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 3651, 1.5, "365", false]) {
      const c = good(); c.snapshot_retention_days = bad as never;
      expect(validateDownloadCompleteClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 3, 1.5, "1", null]) {
      const c = good(); c.columns = bad as never;
      expect(validateDownloadCompleteClaim(c).ok).toBe(false);
    }
    const format = good(); format.complete_mode = "Markdown";
    expect(validateDownloadCompleteClaim(format).ok).toBe(false);
    const scope = good(); scope.complete_scope = "Knowledge";
    expect(validateDownloadCompleteClaim(scope).ok).toBe(false);
  });

  it("non-boolean switches, locked active and open complete rejected", () => {
    for (const k of ["enabled", "example_data", "show_example_label",
      "integrity_check_required", "encryption_required", "official_bite_required",
      "complete_opened", "complete_available"] as const) {
      const c = good(); c[k] = 1 as never;
      expect(validateDownloadCompleteClaim(c).ok).toBe(false);
    }
    const locked = good();
    locked.active_section = "complete-view";
    expect(validateDownloadCompleteClaim(locked).defects)
      .toContain("active-section-locked");
    const open = good();
    open.sections[3].locked = false;
    expect(validateDownloadCompleteClaim(open).defects)
      .toContain("complete-view-not-locked");
    const unknown = good();
    unknown.active_section = "Cold-Overview";
    expect(validateDownloadCompleteClaim(unknown).ok).toBe(false);
    const history = good();
    history.active_section = "complete-check";
    expect(validateDownloadCompleteClaim(history).ok).toBe(true);
  });

  it("example/labels/opened/judgment pinned, counts reconcile", () => {
    const real = good(); real.data_source = "real-brain";
    expect(validateDownloadCompleteClaim(real).defects)
      .toContain("data-source-not-example");
    const hidden = good(); hidden.show_example_label = false;
    expect(validateDownloadCompleteClaim(hidden).defects)
      .toContain("example-label-hidden");
    const noLabels = good(); noLabels.integrity_check_required = false;
    expect(validateDownloadCompleteClaim(noLabels).defects)
      .toContain("integrity-check-not-required");
    const noConfirm = good(); noConfirm.confirmation_required = false;
    expect(validateDownloadCompleteClaim(noConfirm).defects)
      .toContain("confirmation-not-required");
    const noEnc = good(); noEnc.encryption_required = false;
    expect(validateDownloadCompleteClaim(noEnc).defects)
      .toContain("encryption-not-required");
    const noBite = good(); noBite.official_bite_required = false;
    expect(validateDownloadCompleteClaim(noBite).defects)
      .toContain("official-bite-not-required");
    const judged = good(); judged.judgment = "pass";
    expect(validateDownloadCompleteClaim(judged).defects)
      .toContain("judgment-not-pending");
    const opened = good(); opened.complete_opened = true;
    expect(validateDownloadCompleteClaim(opened).defects)
      .toContain("complete-claimed-opened");
    const upload = good(); upload.complete_available = true;
    expect(validateDownloadCompleteClaim(upload).defects)
      .toContain("complete-claimed-available");
    const mismatch = good();
    mismatch.complete_count = 10;
    mismatch.completed_count = 3;
    mismatch.pending_count = 3;
    mismatch.file_count = 3;
    expect(validateDownloadCompleteClaim(mismatch).defects)
      .toContain("completed-plus-pending-mismatch");
    const excessFiles = good();
    excessFiles.complete_count = 1; excessFiles.pending_count = 1;
    excessFiles.file_count = 1;
    expect(validateDownloadCompleteClaim(excessFiles).defects)
      .toContain("files-exceed-completed");
    const noFiles = good();
    noFiles.complete_count = 2; noFiles.completed_count = 2;
    expect(validateDownloadCompleteClaim(noFiles).defects)
      .toContain("completed-without-files");
    const off = good();
    off.enabled = false;
    off.complete_count = 1; off.pending_count = 1;
    expect(validateDownloadCompleteClaim(off).ok).toBe(false);
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    for (const [k, v] of [["facade_ready", true], ["accepted", true],
      ["purchasable", true], ["price", 0], ["price", 9.9]] as const) {
      const c = good(); c[k] = v as never;
      expect(validateDownloadCompleteClaim(c).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys rejected", () => {
    const missing = good() as unknown as Record<string, unknown>;
    delete missing.complete_count;
    expect(validateDownloadCompleteClaim(missing).ok).toBe(false);
    const extra = { ...good(), extra_key: 1 };
    expect(validateDownloadCompleteClaim(extra).ok).toBe(false);
    const homo = { ...good(), ["аccepted"]: false };
    expect(validateDownloadCompleteClaim(homo).ok).toBe(false);
    const homoT = { ...good(), ["confіrm_count"]: 0 };
    expect(validateDownloadCompleteClaim(homoT).ok).toBe(false);
    const homoD = { ...good(), ["ԁownload_complete_opened"]: false };
    expect(validateDownloadCompleteClaim(homoD).ok).toBe(false);
    const zw = { ...good(), ["complete_count​"]: 0 };
    expect(validateDownloadCompleteClaim(zw).ok).toBe(false);
    const fw = { ...good(), ["ｓnapshot_count"]: 0 };
    expect(validateDownloadCompleteClaim(fw).ok).toBe(false);
    const sym = { ...good(), [Symbol("x")]: 1 };
    expect(validateDownloadCompleteClaim(sym).ok).toBe(false);
    const entryBad = good();
    (entryBad.sections[0] as unknown as Record<string, unknown>)["lоcked"] = false;
    expect(validateDownloadCompleteClaim(entryBad).ok).toBe(false);
  });

  it("section order/labels/count pinned", () => {
    const swapped = good();
    [swapped.sections[0], swapped.sections[1]] =
      [swapped.sections[1], swapped.sections[0]];
    expect(validateDownloadCompleteClaim(swapped).ok).toBe(false);
    const relabel = good();
    relabel.sections[2].label_zh = "记录";
    expect(validateDownloadCompleteClaim(relabel).ok).toBe(false);
    const short = good();
    short.sections = short.sections.slice(0, 3);
    expect(validateDownloadCompleteClaim(short).ok).toBe(false);
  });

  it("non-object fail-closed, disabled empty layout/summary", () => {
    for (const bad of [null, 42, "x", [], true]) {
      expect(validateDownloadCompleteClaim(bad).ok).toBe(false);
    }
    const off = good(); off.enabled = false;
    expect(validateDownloadCompleteClaim(off).ok).toBe(true);
    expect(downloadCompleteLayout(off)).toEqual([]);
    expect(downloadCompleteSummary(off)).toBe("");
    expect(downloadCompleteLayout(null)).toEqual([]);
    expect(downloadCompleteSummary("x")).toBe("");
  });

  it("plan strict opts, pending recomputed, reducedMotion", () => {
    const p = planCockpitDownloadComplete({
      completeCount: 25, completedCount: 10, fileCount: 10,
      completeMode: "point-in-time", completeScope: "user-data", snapshotRetentionDays: 900, columns: 2,
    });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.claim.pending_count).toBe(15);
      expect(p.summary_zh).toContain("待处理 15");
      expect(p.summary_zh).toContain("下载完成未开通");
      expect(p.price).toBeNull();
      expect(p.purchasable).toBe(false);
    }
    expect(planCockpitDownloadComplete(
      { completeCount: 2, completedCount: 5, fileCount: 5 }).ok)
      .toBe(false);
    expect(planCockpitDownloadComplete(
      { completeCount: 5, completedCount: 5 }).ok).toBe(false);
    expect(planCockpitDownloadComplete(
      { completeCount: 5, fileCount: 1 }).ok).toBe(false);
    expect(planCockpitDownloadComplete(
      { bogus: 1 } as never).ok).toBe(false);
    expect(planCockpitDownloadComplete(
      { reducedMotion: 1 } as never).ok).toBe(false);
    const still = planCockpitDownloadComplete(
      { completeCount: 10, completedCount: 10, fileCount: 10,
        reducedMotion: true });
    expect(still.ok).toBe(true);
    if (still.ok) {
      expect(still.layout).toEqual([]);
      expect(still.claim.complete_count).toBe(0);
      expect(still.claim.file_count).toBe(0);
    }
  });
  it("lifecycle pins: source retained, point copies<=2, no future point, 30d recovery", () => {
    for (const k of ["immutable_purchased", "delete_source_after_complete", "overwrite_existing"] as const) {
      const c = good(); c[k] = true;
      expect(validateDownloadCompleteClaim(c).ok).toBe(false);
    }
    for (const k of ["source_retained", "export_offered",
      "configurable", "encryption_required"] as const) {
      const c = good(); c[k] = false;
      expect(validateDownloadCompleteClaim(c).ok).toBe(false);
    }
    const excess = good(); excess.complete_copy_count = 3;
    expect(validateDownloadCompleteClaim(excess).ok).toBe(false);
    const noCompleted = good(); noCompleted.complete_copy_count = 1;
    expect(validateDownloadCompleteClaim(noCompleted).defects)
      .toContain("complete-copy-without-completed");
    const rec = good(); rec.recovery_window_days = 29;
    expect(validateDownloadCompleteClaim(rec).ok).toBe(false);
    const tg = good(); tg.storage_provider = "telegram";
    expect(validateDownloadCompleteClaim(tg).defects)
      .toContain("storage-provider-not-cloudflare-r2");
    const gh = good(); gh.storage_provider = "github";
    expect(validateDownloadCompleteClaim(gh).ok).toBe(false);
    const wh = good(); wh.warehouse_created = true;
    expect(validateDownloadCompleteClaim(wh).defects)
      .toContain("warehouse-claimed-created");
    const nod = good(); nod.real_creation_requires_james_nod = false;
    expect(validateDownloadCompleteClaim(nod).defects)
      .toContain("real-creation-nod-not-pinned");
    expect(planCockpitDownloadComplete(
      { completeCount: 2, completedCount: 2, fileCount: 2, completeCopyCount: 2 }).ok).toBe(true);
    expect(planCockpitDownloadComplete(
      { completeCopyCount: 3 }).ok).toBe(false);
    const future = good(); future.future_point_allowed = true;
    expect(validateDownloadCompleteClaim(future).defects)
      .toContain("future-point-claimed-allowed");
    const noPoint = good(); noPoint.point_in_time_required = false;
    expect(validateDownloadCompleteClaim(noPoint).defects)
      .toContain("point-in-time-not-required");
    const old = good(); old.complete_age_days = 366;
    expect(validateDownloadCompleteClaim(old).defects)
      .toContain("point-older-than-retention");
    const neg = good(); neg.complete_age_days = -1;
    expect(validateDownloadCompleteClaim(neg).ok).toBe(false);
    expect(planCockpitDownloadComplete({ completeAgeDays: 30 }).ok).toBe(true);
    expect(planCockpitDownloadComplete({ completeAgeDays: 9999 }).ok).toBe(false);
  });

  it("complete pct: null without records, exact percent otherwise", () => {
    expect(downloadCompletePct(good())).toBeNull();
    const c = good();
    c.complete_count = 4; c.completed_count = 1; c.pending_count = 3;
    c.file_count = 1;
    expect(validateDownloadCompleteClaim(c).ok).toBe(true);
    expect(downloadCompletePct(c)).toBe(25);
    const bad = good(); bad.complete_count = 2;
    expect(downloadCompletePct(bad)).toBeNull();
    expect(downloadCompletePct(null)).toBeNull();
  });
});
