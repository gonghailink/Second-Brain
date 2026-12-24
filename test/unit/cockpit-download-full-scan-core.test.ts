import { describe, expect, it } from "vitest";
import {
  currentDownloadFullScanClaim,
  downloadFullScanLayout,
  downloadFullScanPct,
  downloadFullScanSummary,
  planCockpitDownloadFullScan,
  validateDownloadFullScanClaim,
} from "../../src/lib/cockpit-download-full-scan-core";

const good = () => structuredClone(currentDownloadFullScanClaim());

describe("cockpit-download-full-scan-core strict validation", () => {
  it("current claim passes, layout and summary labelled not-opened", () => {
    expect(validateDownloadFullScanClaim(good()).ok).toBe(true);
    expect(downloadFullScanLayout(good())).toEqual(
      [["full-scan-overview"], ["full-scan-details"], ["full-scan-check"]]);
    expect(downloadFullScanSummary(good())).toContain("全量扫描总览");
    expect(downloadFullScanSummary(good())).toContain("暂无全量扫描记录");
    expect(downloadFullScanSummary(good())).toContain("下载全量扫描未开通");
    expect(downloadFullScanSummary(good())).toContain("R2加密冷仓至多两份");
    expect(downloadFullScanSummary(good())).toContain("真建仓待点头");
    expect(downloadFullScanSummary(good())).toContain("判定待补");
    expect(downloadFullScanSummary(good())).toContain("全量扫描须覆盖全部文件不许抽样冒充");
    expect(downloadFullScanSummary(good())).toContain("不自动全量扫描不永久删除");
    expect(downloadFullScanSummary(good())).toContain("全量扫描不匹配须阻断");
  });

  it("boundary counts/formats/scopes/columns pass", () => {
    for (const format of ["manual", "scheduled", "point-in-time", "full"]) {
      const c = good(); c.full_scan_mode = format;
      expect(validateDownloadFullScanClaim(c).ok).toBe(true);
    }
    for (const scope of ["brain", "user-data", "team", "system"]) {
      const c = good(); c.full_scan_scope = scope;
      expect(validateDownloadFullScanClaim(c).ok).toBe(true);
    }
    const c = good();
    c.full_scan_count = 99999;
    c.scanned_count = 99999;
    c.pending_count = 0;
    c.file_count = 99999;
    c.max_full_scan_mb = 1024;
    c.snapshot_retention_days = 3650;
    c.full_scan_copy_count = 2;
    c.columns = 2;
    c.sections[0].badge_count = 999;
    expect(validateDownloadFullScanClaim(c).ok).toBe(true);
    expect(downloadFullScanLayout(c)).toEqual(
      [["full-scan-overview", "full-scan-details"], ["full-scan-check"]]);
    expect(downloadFullScanSummary(c)).toContain("示例全量扫描记录 99999");
    const lo = good();
    lo.max_full_scan_mb = 1;
    lo.snapshot_retention_days = 1;
    expect(validateDownloadFullScanClaim(lo).ok).toBe(true);
  });

  it("out-of-range / non-integer / non-finite numbers rejected", () => {
    for (const bad of [-1, 100000, 1.5, "10", true, null,
      Number.NaN, Number.POSITIVE_INFINITY]) {
      const c = good(); c.full_scan_count = bad as never;
      expect(validateDownloadFullScanClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 1025, 2.5, "100", false]) {
      const c = good(); c.max_full_scan_mb = bad as never;
      expect(validateDownloadFullScanClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 3651, 1.5, "365", false]) {
      const c = good(); c.snapshot_retention_days = bad as never;
      expect(validateDownloadFullScanClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 3, 1.5, "1", null]) {
      const c = good(); c.columns = bad as never;
      expect(validateDownloadFullScanClaim(c).ok).toBe(false);
    }
    const format = good(); format.full_scan_mode = "Markdown";
    expect(validateDownloadFullScanClaim(format).ok).toBe(false);
    const scope = good(); scope.full_scan_scope = "Knowledge";
    expect(validateDownloadFullScanClaim(scope).ok).toBe(false);
  });

  it("non-boolean switches, locked active and open full_scan rejected", () => {
    for (const k of ["enabled", "example_data", "show_example_label",
      "integrity_check_required", "encryption_required", "official_bite_required",
      "full_scan_opened", "full_scan_available"] as const) {
      const c = good(); c[k] = 1 as never;
      expect(validateDownloadFullScanClaim(c).ok).toBe(false);
    }
    const locked = good();
    locked.active_section = "full-scan-view";
    expect(validateDownloadFullScanClaim(locked).defects)
      .toContain("active-section-locked");
    const open = good();
    open.sections[3].locked = false;
    expect(validateDownloadFullScanClaim(open).defects)
      .toContain("full-scan-view-not-locked");
    const unknown = good();
    unknown.active_section = "Cold-Overview";
    expect(validateDownloadFullScanClaim(unknown).ok).toBe(false);
    const history = good();
    history.active_section = "full-scan-check";
    expect(validateDownloadFullScanClaim(history).ok).toBe(true);
  });

  it("example/labels/opened/judgment pinned, counts reconcile", () => {
    const real = good(); real.data_source = "real-brain";
    expect(validateDownloadFullScanClaim(real).defects)
      .toContain("data-source-not-example");
    const hidden = good(); hidden.show_example_label = false;
    expect(validateDownloadFullScanClaim(hidden).defects)
      .toContain("example-label-hidden");
    const noLabels = good(); noLabels.integrity_check_required = false;
    expect(validateDownloadFullScanClaim(noLabels).defects)
      .toContain("full-scan-check-not-required");
    const noConfirm = good(); noConfirm.confirmation_required = false;
    expect(validateDownloadFullScanClaim(noConfirm).defects)
      .toContain("confirmation-not-required");
    const noEnc = good(); noEnc.encryption_required = false;
    const keyStored = good(); keyStored.full_scan_all_files_required = false;
    expect(validateDownloadFullScanClaim(keyStored).defects).toContain("full-scan-not-all-files");
    const mismatchBlocks = good(); mismatchBlocks.full_scan_mismatch_blocks_required = false;
    expect(validateDownloadFullScanClaim(mismatchBlocks).defects).toContain("full-scan-mismatch-not-blocking");
    const plain = good(); plain.auto_full_scan_opened = true;
    expect(validateDownloadFullScanClaim(plain).defects).toContain("auto-full-scan-opened");
    const sampling = good(); sampling.sampling_only_opened = true;
    expect(validateDownloadFullScanClaim(sampling).defects).toContain("sampling-only-opened");
    expect(validateDownloadFullScanClaim(noEnc).defects)
      .toContain("encryption-not-required");
    const noBite = good(); noBite.official_bite_required = false;
    expect(validateDownloadFullScanClaim(noBite).defects)
      .toContain("official-bite-not-required");
    const judged = good(); judged.judgment = "pass";
    expect(validateDownloadFullScanClaim(judged).defects)
      .toContain("judgment-not-pending");
    const opened = good(); opened.full_scan_opened = true;
    expect(validateDownloadFullScanClaim(opened).defects)
      .toContain("full-scan-claimed-opened");
    const upload = good(); upload.full_scan_available = true;
    expect(validateDownloadFullScanClaim(upload).defects)
      .toContain("full-scan-claimed-available");
    const mismatch = good();
    mismatch.full_scan_count = 10;
    mismatch.scanned_count = 3;
    mismatch.pending_count = 3;
    mismatch.file_count = 3;
    expect(validateDownloadFullScanClaim(mismatch).defects)
      .toContain("scanned-plus-pending-mismatch");
    const excessFiles = good();
    excessFiles.full_scan_count = 1; excessFiles.pending_count = 1;
    excessFiles.file_count = 1;
    expect(validateDownloadFullScanClaim(excessFiles).defects)
      .toContain("files-exceed-scanned");
    const noFiles = good();
    noFiles.full_scan_count = 2; noFiles.scanned_count = 2;
    expect(validateDownloadFullScanClaim(noFiles).defects)
      .toContain("scanned-without-files");
    const off = good();
    off.enabled = false;
    off.full_scan_count = 1; off.pending_count = 1;
    expect(validateDownloadFullScanClaim(off).ok).toBe(false);
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    for (const [k, v] of [["facade_ready", true], ["accepted", true],
      ["purchasable", true], ["price", 0], ["price", 9.9]] as const) {
      const c = good(); c[k] = v as never;
      expect(validateDownloadFullScanClaim(c).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys rejected", () => {
    const missing = good() as unknown as Record<string, unknown>;
    delete missing.full_scan_count;
    expect(validateDownloadFullScanClaim(missing).ok).toBe(false);
    const extra = { ...good(), extra_key: 1 };
    expect(validateDownloadFullScanClaim(extra).ok).toBe(false);
    const homo = { ...good(), ["аccepted"]: false };
    expect(validateDownloadFullScanClaim(homo).ok).toBe(false);
    const homoT = { ...good(), ["confіrm_count"]: 0 };
    expect(validateDownloadFullScanClaim(homoT).ok).toBe(false);
    const homoD = { ...good(), ["ԁownload_full_scan_opened"]: false };
    expect(validateDownloadFullScanClaim(homoD).ok).toBe(false);
    const zw = { ...good(), ["full_scan_count​"]: 0 };
    expect(validateDownloadFullScanClaim(zw).ok).toBe(false);
    const fw = { ...good(), ["ｓnapshot_count"]: 0 };
    expect(validateDownloadFullScanClaim(fw).ok).toBe(false);
    const sym = { ...good(), [Symbol("x")]: 1 };
    expect(validateDownloadFullScanClaim(sym).ok).toBe(false);
    const entryBad = good();
    (entryBad.sections[0] as unknown as Record<string, unknown>)["lоcked"] = false;
    expect(validateDownloadFullScanClaim(entryBad).ok).toBe(false);
  });

  it("section order/labels/count pinned", () => {
    const swapped = good();
    [swapped.sections[0], swapped.sections[1]] =
      [swapped.sections[1], swapped.sections[0]];
    expect(validateDownloadFullScanClaim(swapped).ok).toBe(false);
    const relabel = good();
    relabel.sections[2].label_zh = "记录";
    expect(validateDownloadFullScanClaim(relabel).ok).toBe(false);
    const short = good();
    short.sections = short.sections.slice(0, 3);
    expect(validateDownloadFullScanClaim(short).ok).toBe(false);
  });

  it("non-object fail-closed, disabled empty layout/summary", () => {
    for (const bad of [null, 42, "x", [], true]) {
      expect(validateDownloadFullScanClaim(bad).ok).toBe(false);
    }
    const off = good(); off.enabled = false;
    expect(validateDownloadFullScanClaim(off).ok).toBe(true);
    expect(downloadFullScanLayout(off)).toEqual([]);
    expect(downloadFullScanSummary(off)).toBe("");
    expect(downloadFullScanLayout(null)).toEqual([]);
    expect(downloadFullScanSummary("x")).toBe("");
  });

  it("plan strict opts, pending recomputed, reducedMotion", () => {
    const p = planCockpitDownloadFullScan({
      fullScanCount: 25, scannedCount: 10, fileCount: 10,
      full_scanMode: "point-in-time", full_scanScope: "user-data", snapshotRetentionDays: 900, columns: 2,
    });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.claim.pending_count).toBe(15);
      expect(p.summary_zh).toContain("待处理 15");
      expect(p.summary_zh).toContain("下载全量扫描未开通");
      expect(p.price).toBeNull();
      expect(p.purchasable).toBe(false);
    }
    expect(planCockpitDownloadFullScan(
      { fullScanCount: 2, scannedCount: 5, fileCount: 5 }).ok)
      .toBe(false);
    expect(planCockpitDownloadFullScan(
      { fullScanCount: 5, scannedCount: 5 }).ok).toBe(false);
    expect(planCockpitDownloadFullScan(
      { fullScanCount: 5, fileCount: 1 }).ok).toBe(false);
    expect(planCockpitDownloadFullScan(
      { bogus: 1 } as never).ok).toBe(false);
    expect(planCockpitDownloadFullScan(
      { reducedMotion: 1 } as never).ok).toBe(false);
    const still = planCockpitDownloadFullScan(
      { fullScanCount: 10, scannedCount: 10, fileCount: 10,
        reducedMotion: true });
    expect(still.ok).toBe(true);
    if (still.ok) {
      expect(still.layout).toEqual([]);
      expect(still.claim.full_scan_count).toBe(0);
      expect(still.claim.file_count).toBe(0);
    }
  });
  it("lifecycle pins: source checked, point copies<=2, no future point, 30d recovery", () => {
    for (const k of ["immutable_purchased", "delete_source_after_full_scan", "overwrite_existing"] as const) {
      const c = good(); c[k] = true;
      expect(validateDownloadFullScanClaim(c).ok).toBe(false);
    }
    for (const k of ["source_retained", "export_offered",
      "configurable", "encryption_required", "full_scan_all_files_required", "full_scan_mismatch_blocks_required"] as const) {
      const c = good(); c[k] = false;
      expect(validateDownloadFullScanClaim(c).ok).toBe(false);
    }
    const excess = good(); excess.full_scan_copy_count = 3;
    expect(validateDownloadFullScanClaim(excess).ok).toBe(false);
    const noChecksumed = good(); noChecksumed.full_scan_copy_count = 1;
    expect(validateDownloadFullScanClaim(noChecksumed).defects)
      .toContain("full-scan-copy-without-scanned");
    const rec = good(); rec.recovery_window_days = 29;
    expect(validateDownloadFullScanClaim(rec).ok).toBe(false);
    const tg = good(); tg.storage_provider = "telegram";
    expect(validateDownloadFullScanClaim(tg).defects)
      .toContain("storage-provider-not-cloudflare-r2");
    const gh = good(); gh.storage_provider = "github";
    expect(validateDownloadFullScanClaim(gh).ok).toBe(false);
    const wh = good(); wh.warehouse_created = true;
    expect(validateDownloadFullScanClaim(wh).defects)
      .toContain("warehouse-claimed-created");
    const nod = good(); nod.real_creation_requires_james_nod = false;
    expect(validateDownloadFullScanClaim(nod).defects)
      .toContain("real-creation-nod-not-pinned");
    expect(planCockpitDownloadFullScan(
      { fullScanCount: 2, scannedCount: 2, fileCount: 2, fullScanCopyCount: 2 }).ok).toBe(true);
    expect(planCockpitDownloadFullScan(
      { fullScanCopyCount: 3 }).ok).toBe(false);
    const future = good(); future.future_point_allowed = true;
    expect(validateDownloadFullScanClaim(future).defects)
      .toContain("future-point-claimed-allowed");
    const noPoint = good(); noPoint.point_in_time_required = false;
    expect(validateDownloadFullScanClaim(noPoint).defects)
      .toContain("point-in-time-not-required");
    const old = good(); old.full_scan_age_days = 366;
    expect(validateDownloadFullScanClaim(old).defects)
      .toContain("point-older-than-retention");
    const neg = good(); neg.full_scan_age_days = -1;
    expect(validateDownloadFullScanClaim(neg).ok).toBe(false);
    expect(planCockpitDownloadFullScan({ fullScanAgeDays: 30 }).ok).toBe(true);
    expect(planCockpitDownloadFullScan({ fullScanAgeDays: 9999 }).ok).toBe(false);
  });

  it("full_scan pct: null without records, exact percent otherwise", () => {
    expect(downloadFullScanPct(good())).toBeNull();
    const c = good();
    c.full_scan_count = 4; c.scanned_count = 1; c.pending_count = 3;
    c.file_count = 1;
    expect(validateDownloadFullScanClaim(c).ok).toBe(true);
    expect(downloadFullScanPct(c)).toBe(25);
    const bad = good(); bad.full_scan_count = 2;
    expect(downloadFullScanPct(bad)).toBeNull();
    expect(downloadFullScanPct(null)).toBeNull();
  });
});
