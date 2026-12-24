import { describe, expect, it } from "vitest";
import {
  currentFileDetailClaim,
  fileDetailLayout,
  fileDetailSummary,
  planCockpitFileDetail,
  validateFileDetailClaim,
} from "../../src/lib/cockpit-file-detail-core";

const good = () => structuredClone(currentFileDetailClaim());

describe("cockpit-file-detail-core strict validation", () => {
  it("current claim passes, layout and summary labelled not-opened", () => {
    expect(validateFileDetailClaim(good()).ok).toBe(true);
    expect(fileDetailLayout(good())).toEqual(
      [["detail-overview"], ["file-meta"], ["file-detail"]]);
    expect(fileDetailSummary(good())).toContain("详情总览");
    expect(fileDetailSummary(good())).toContain("暂无文件详情记录");
    expect(fileDetailSummary(good())).toContain("文件详情未开通");
    expect(fileDetailSummary(good())).toContain("R2加密冷仓至多两份");
    expect(fileDetailSummary(good())).toContain("真建仓待点头");
    expect(fileDetailSummary(good())).toContain("判定待补");
  });

  it("boundary counts/formats/scopes/columns pass", () => {
    for (const format of ["manual", "scheduled", "point-in-time", "full"]) {
      const c = good(); c.detail_mode = format;
      expect(validateFileDetailClaim(c).ok).toBe(true);
    }
    for (const scope of ["brain", "user-data", "team", "system"]) {
      const c = good(); c.detail_scope = scope;
      expect(validateFileDetailClaim(c).ok).toBe(true);
    }
    const c = good();
    c.detail_count = 99999;
    c.completed_count = 99999;
    c.pending_count = 0;
    c.file_count = 99999;
    c.max_file_mb = 1024;
    c.snapshot_retention_days = 3650;
    c.file_copy_count = 2;
    c.columns = 2;
    c.sections[0].badge_count = 999;
    expect(validateFileDetailClaim(c).ok).toBe(true);
    expect(fileDetailLayout(c)).toEqual(
      [["detail-overview", "file-meta"], ["file-detail"]]);
    expect(fileDetailSummary(c)).toContain("示例文件详情记录 99999");
    const lo = good();
    lo.max_file_mb = 1;
    lo.snapshot_retention_days = 1;
    expect(validateFileDetailClaim(lo).ok).toBe(true);
  });

  it("out-of-range / non-integer / non-finite numbers rejected", () => {
    for (const bad of [-1, 100000, 1.5, "10", true, null,
      Number.NaN, Number.POSITIVE_INFINITY]) {
      const c = good(); c.detail_count = bad as never;
      expect(validateFileDetailClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 1025, 2.5, "100", false]) {
      const c = good(); c.max_file_mb = bad as never;
      expect(validateFileDetailClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 3651, 1.5, "365", false]) {
      const c = good(); c.snapshot_retention_days = bad as never;
      expect(validateFileDetailClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 3, 1.5, "1", null]) {
      const c = good(); c.columns = bad as never;
      expect(validateFileDetailClaim(c).ok).toBe(false);
    }
    const format = good(); format.detail_mode = "Markdown";
    expect(validateFileDetailClaim(format).ok).toBe(false);
    const scope = good(); scope.detail_scope = "Knowledge";
    expect(validateFileDetailClaim(scope).ok).toBe(false);
  });

  it("non-boolean switches, locked active and open start rejected", () => {
    for (const k of ["enabled", "example_data", "show_example_label",
      "integrity_check_required", "encryption_required", "official_bite_required",
      "file_detail_opened", "download_available"] as const) {
      const c = good(); c[k] = 1 as never;
      expect(validateFileDetailClaim(c).ok).toBe(false);
    }
    const locked = good();
    locked.active_section = "download-file";
    expect(validateFileDetailClaim(locked).defects)
      .toContain("active-section-locked");
    const open = good();
    open.sections[3].locked = false;
    expect(validateFileDetailClaim(open).defects)
      .toContain("download-file-not-locked");
    const unknown = good();
    unknown.active_section = "Cold-Overview";
    expect(validateFileDetailClaim(unknown).ok).toBe(false);
    const history = good();
    history.active_section = "file-detail";
    expect(validateFileDetailClaim(history).ok).toBe(true);
  });

  it("example/labels/opened/judgment pinned, counts reconcile", () => {
    const real = good(); real.data_source = "real-brain";
    expect(validateFileDetailClaim(real).defects)
      .toContain("data-source-not-example");
    const hidden = good(); hidden.show_example_label = false;
    expect(validateFileDetailClaim(hidden).defects)
      .toContain("example-label-hidden");
    const noLabels = good(); noLabels.integrity_check_required = false;
    expect(validateFileDetailClaim(noLabels).defects)
      .toContain("integrity-check-not-required");
    const noConfirm = good(); noConfirm.confirmation_required = false;
    expect(validateFileDetailClaim(noConfirm).defects)
      .toContain("confirmation-not-required");
    const noEnc = good(); noEnc.encryption_required = false;
    expect(validateFileDetailClaim(noEnc).defects)
      .toContain("encryption-not-required");
    const noBite = good(); noBite.official_bite_required = false;
    expect(validateFileDetailClaim(noBite).defects)
      .toContain("official-bite-not-required");
    const judged = good(); judged.judgment = "pass";
    expect(validateFileDetailClaim(judged).defects)
      .toContain("judgment-not-pending");
    const opened = good(); opened.file_detail_opened = true;
    expect(validateFileDetailClaim(opened).defects)
      .toContain("file-detail-claimed-opened");
    const upload = good(); upload.download_available = true;
    expect(validateFileDetailClaim(upload).defects)
      .toContain("download-claimed-available");
    const mismatch = good();
    mismatch.detail_count = 10;
    mismatch.completed_count = 3;
    mismatch.pending_count = 3;
    mismatch.file_count = 3;
    expect(validateFileDetailClaim(mismatch).defects)
      .toContain("completed-plus-pending-mismatch");
    const excessFiles = good();
    excessFiles.detail_count = 1; excessFiles.pending_count = 1;
    excessFiles.file_count = 1;
    expect(validateFileDetailClaim(excessFiles).defects)
      .toContain("files-exceed-completed");
    const noFiles = good();
    noFiles.detail_count = 2; noFiles.completed_count = 2;
    expect(validateFileDetailClaim(noFiles).defects)
      .toContain("completed-without-files");
    const off = good();
    off.enabled = false;
    off.detail_count = 1; off.pending_count = 1;
    expect(validateFileDetailClaim(off).ok).toBe(false);
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    for (const [k, v] of [["facade_ready", true], ["accepted", true],
      ["purchasable", true], ["price", 0], ["price", 9.9]] as const) {
      const c = good(); c[k] = v as never;
      expect(validateFileDetailClaim(c).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys rejected", () => {
    const missing = good() as unknown as Record<string, unknown>;
    delete missing.detail_count;
    expect(validateFileDetailClaim(missing).ok).toBe(false);
    const extra = { ...good(), extra_key: 1 };
    expect(validateFileDetailClaim(extra).ok).toBe(false);
    const homo = { ...good(), ["аccepted"]: false };
    expect(validateFileDetailClaim(homo).ok).toBe(false);
    const homoT = { ...good(), ["restorе_count"]: 0 };
    expect(validateFileDetailClaim(homoT).ok).toBe(false);
    const homoD = { ...good(), ["ԁownload_available"]: false };
    expect(validateFileDetailClaim(homoD).ok).toBe(false);
    const zw = { ...good(), ["detail_count​"]: 0 };
    expect(validateFileDetailClaim(zw).ok).toBe(false);
    const fw = { ...good(), ["ｓnapshot_count"]: 0 };
    expect(validateFileDetailClaim(fw).ok).toBe(false);
    const sym = { ...good(), [Symbol("x")]: 1 };
    expect(validateFileDetailClaim(sym).ok).toBe(false);
    const entryBad = good();
    (entryBad.sections[0] as unknown as Record<string, unknown>)["lоcked"] = false;
    expect(validateFileDetailClaim(entryBad).ok).toBe(false);
  });

  it("section order/labels/count pinned", () => {
    const swapped = good();
    [swapped.sections[0], swapped.sections[1]] =
      [swapped.sections[1], swapped.sections[0]];
    expect(validateFileDetailClaim(swapped).ok).toBe(false);
    const relabel = good();
    relabel.sections[2].label_zh = "记录";
    expect(validateFileDetailClaim(relabel).ok).toBe(false);
    const short = good();
    short.sections = short.sections.slice(0, 3);
    expect(validateFileDetailClaim(short).ok).toBe(false);
  });

  it("non-object fail-closed, disabled empty layout/summary", () => {
    for (const bad of [null, 42, "x", [], true]) {
      expect(validateFileDetailClaim(bad).ok).toBe(false);
    }
    const off = good(); off.enabled = false;
    expect(validateFileDetailClaim(off).ok).toBe(true);
    expect(fileDetailLayout(off)).toEqual([]);
    expect(fileDetailSummary(off)).toBe("");
    expect(fileDetailLayout(null)).toEqual([]);
    expect(fileDetailSummary("x")).toBe("");
  });

  it("plan strict opts, pending recomputed, reducedMotion", () => {
    const p = planCockpitFileDetail({
      detailCount: 25, completedCount: 10, fileCount: 10,
      detailMode: "point-in-time", detailScope: "user-data", snapshotRetentionDays: 900, columns: 2,
    });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.claim.pending_count).toBe(15);
      expect(p.summary_zh).toContain("待处理 15");
      expect(p.summary_zh).toContain("文件详情未开通");
      expect(p.price).toBeNull();
      expect(p.purchasable).toBe(false);
    }
    expect(planCockpitFileDetail(
      { detailCount: 2, completedCount: 5, fileCount: 5 }).ok)
      .toBe(false);
    expect(planCockpitFileDetail(
      { detailCount: 5, completedCount: 5 }).ok).toBe(false);
    expect(planCockpitFileDetail(
      { detailCount: 5, fileCount: 1 }).ok).toBe(false);
    expect(planCockpitFileDetail(
      { bogus: 1 } as never).ok).toBe(false);
    expect(planCockpitFileDetail(
      { reducedMotion: 1 } as never).ok).toBe(false);
    const still = planCockpitFileDetail(
      { detailCount: 10, completedCount: 10, fileCount: 10,
        reducedMotion: true });
    expect(still.ok).toBe(true);
    if (still.ok) {
      expect(still.layout).toEqual([]);
      expect(still.claim.detail_count).toBe(0);
      expect(still.claim.file_count).toBe(0);
    }
  });
  it("lifecycle pins: source retained, point copies<=2, no future point, 30d recovery", () => {
    for (const k of ["immutable_purchased", "delete_source_after_download", "overwrite_existing"] as const) {
      const c = good(); c[k] = true;
      expect(validateFileDetailClaim(c).ok).toBe(false);
    }
    for (const k of ["source_retained", "export_offered",
      "configurable", "encryption_required"] as const) {
      const c = good(); c[k] = false;
      expect(validateFileDetailClaim(c).ok).toBe(false);
    }
    const excess = good(); excess.file_copy_count = 3;
    expect(validateFileDetailClaim(excess).ok).toBe(false);
    const noCompleted = good(); noCompleted.file_copy_count = 1;
    expect(validateFileDetailClaim(noCompleted).defects)
      .toContain("download-file-without-completed");
    const rec = good(); rec.recovery_window_days = 29;
    expect(validateFileDetailClaim(rec).ok).toBe(false);
    const tg = good(); tg.storage_provider = "telegram";
    expect(validateFileDetailClaim(tg).defects)
      .toContain("storage-provider-not-cloudflare-r2");
    const gh = good(); gh.storage_provider = "github";
    expect(validateFileDetailClaim(gh).ok).toBe(false);
    const wh = good(); wh.warehouse_created = true;
    expect(validateFileDetailClaim(wh).defects)
      .toContain("warehouse-claimed-created");
    const nod = good(); nod.real_creation_requires_james_nod = false;
    expect(validateFileDetailClaim(nod).defects)
      .toContain("real-creation-nod-not-pinned");
    expect(planCockpitFileDetail(
      { detailCount: 2, completedCount: 2, fileCount: 2, fileCopyCount: 2 }).ok).toBe(true);
    expect(planCockpitFileDetail(
      { fileCopyCount: 3 }).ok).toBe(false);
    const future = good(); future.future_point_allowed = true;
    expect(validateFileDetailClaim(future).defects)
      .toContain("future-point-claimed-allowed");
    const noPoint = good(); noPoint.point_in_time_required = false;
    expect(validateFileDetailClaim(noPoint).defects)
      .toContain("point-in-time-not-required");
    const old = good(); old.file_age_days = 366;
    expect(validateFileDetailClaim(old).defects)
      .toContain("point-older-than-retention");
    const neg = good(); neg.file_age_days = -1;
    expect(validateFileDetailClaim(neg).ok).toBe(false);
    expect(planCockpitFileDetail({ fileAgeDays: 30 }).ok).toBe(true);
    expect(planCockpitFileDetail({ fileAgeDays: 9999 }).ok).toBe(false);
  });
});
