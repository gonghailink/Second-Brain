import { describe, expect, it } from "vitest";
import {
  currentDownloadFingerprintClaim,
  downloadFingerprintLayout,
  downloadFingerprintPct,
  downloadFingerprintSummary,
  planCockpitDownloadFingerprint,
  validateDownloadFingerprintClaim,
} from "../../src/lib/cockpit-download-fingerprint-core";

const good = () => structuredClone(currentDownloadFingerprintClaim());

describe("cockpit-download-fingerprint-core strict validation", () => {
  it("current claim passes, layout and summary labelled not-opened", () => {
    expect(validateDownloadFingerprintClaim(good()).ok).toBe(true);
    expect(downloadFingerprintLayout(good())).toEqual(
      [["fingerprint-overview"], ["fingerprint-details"], ["fingerprint-check"]]);
    expect(downloadFingerprintSummary(good())).toContain("指纹总览");
    expect(downloadFingerprintSummary(good())).toContain("暂无指纹记录");
    expect(downloadFingerprintSummary(good())).toContain("下载指纹未开通");
    expect(downloadFingerprintSummary(good())).toContain("R2加密冷仓至多两份");
    expect(downloadFingerprintSummary(good())).toContain("真建仓待点头");
    expect(downloadFingerprintSummary(good())).toContain("判定待补");
    expect(downloadFingerprintSummary(good())).toContain("指纹须全量扫描核查");
    expect(downloadFingerprintSummary(good())).toContain("不自动指纹核查不永久删除");
    expect(downloadFingerprintSummary(good())).toContain("指纹不匹配须阻断");
  });

  it("boundary counts/formats/scopes/columns pass", () => {
    for (const format of ["manual", "scheduled", "point-in-time", "full"]) {
      const c = good(); c.fingerprint_mode = format;
      expect(validateDownloadFingerprintClaim(c).ok).toBe(true);
    }
    for (const scope of ["brain", "user-data", "team", "system"]) {
      const c = good(); c.fingerprint_scope = scope;
      expect(validateDownloadFingerprintClaim(c).ok).toBe(true);
    }
    const c = good();
    c.fingerprint_count = 99999;
    c.checked_count = 99999;
    c.pending_count = 0;
    c.file_count = 99999;
    c.max_fingerprint_mb = 1024;
    c.snapshot_retention_days = 3650;
    c.fingerprint_copy_count = 2;
    c.columns = 2;
    c.sections[0].badge_count = 999;
    expect(validateDownloadFingerprintClaim(c).ok).toBe(true);
    expect(downloadFingerprintLayout(c)).toEqual(
      [["fingerprint-overview", "fingerprint-details"], ["fingerprint-check"]]);
    expect(downloadFingerprintSummary(c)).toContain("示例指纹记录 99999");
    const lo = good();
    lo.max_fingerprint_mb = 1;
    lo.snapshot_retention_days = 1;
    expect(validateDownloadFingerprintClaim(lo).ok).toBe(true);
  });

  it("out-of-range / non-integer / non-finite numbers rejected", () => {
    for (const bad of [-1, 100000, 1.5, "10", true, null,
      Number.NaN, Number.POSITIVE_INFINITY]) {
      const c = good(); c.fingerprint_count = bad as never;
      expect(validateDownloadFingerprintClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 1025, 2.5, "100", false]) {
      const c = good(); c.max_fingerprint_mb = bad as never;
      expect(validateDownloadFingerprintClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 3651, 1.5, "365", false]) {
      const c = good(); c.snapshot_retention_days = bad as never;
      expect(validateDownloadFingerprintClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 3, 1.5, "1", null]) {
      const c = good(); c.columns = bad as never;
      expect(validateDownloadFingerprintClaim(c).ok).toBe(false);
    }
    const format = good(); format.fingerprint_mode = "Markdown";
    expect(validateDownloadFingerprintClaim(format).ok).toBe(false);
    const scope = good(); scope.fingerprint_scope = "Knowledge";
    expect(validateDownloadFingerprintClaim(scope).ok).toBe(false);
  });

  it("non-boolean switches, locked active and open fingerprint rejected", () => {
    for (const k of ["enabled", "example_data", "show_example_label",
      "fingerprint_check_required", "encryption_required", "official_bite_required",
      "fingerprint_opened", "fingerprint_available"] as const) {
      const c = good(); c[k] = 1 as never;
      expect(validateDownloadFingerprintClaim(c).ok).toBe(false);
    }
    const locked = good();
    locked.active_section = "fingerprint-view";
    expect(validateDownloadFingerprintClaim(locked).defects)
      .toContain("active-section-locked");
    const open = good();
    open.sections[3].locked = false;
    expect(validateDownloadFingerprintClaim(open).defects)
      .toContain("fingerprint-view-not-locked");
    const unknown = good();
    unknown.active_section = "Cold-Overview";
    expect(validateDownloadFingerprintClaim(unknown).ok).toBe(false);
    const history = good();
    history.active_section = "fingerprint-check";
    expect(validateDownloadFingerprintClaim(history).ok).toBe(true);
  });

  it("example/labels/opened/judgment pinned, counts reconcile", () => {
    const real = good(); real.data_source = "real-brain";
    expect(validateDownloadFingerprintClaim(real).defects)
      .toContain("data-source-not-example");
    const hidden = good(); hidden.show_example_label = false;
    expect(validateDownloadFingerprintClaim(hidden).defects)
      .toContain("example-label-hidden");
    const noLabels = good(); noLabels.fingerprint_check_required = false;
    expect(validateDownloadFingerprintClaim(noLabels).defects)
      .toContain("fingerprint-check-not-required");
    const noConfirm = good(); noConfirm.confirmation_required = false;
    expect(validateDownloadFingerprintClaim(noConfirm).defects)
      .toContain("confirmation-not-required");
    const noEnc = good(); noEnc.encryption_required = false;
    const keyStored = good(); keyStored.fingerprint_full_scan_required = false;
    expect(validateDownloadFingerprintClaim(keyStored).defects).toContain("fingerprint-compare-not-required");
    const mismatchBlocks = good(); mismatchBlocks.fingerprint_mismatch_blocks_required = false;
    expect(validateDownloadFingerprintClaim(mismatchBlocks).defects).toContain("fingerprint-mismatch-not-blocking");
    const plain = good(); plain.auto_fingerprint_opened = true;
    expect(validateDownloadFingerprintClaim(plain).defects).toContain("auto-fingerprint-opened");
    expect(validateDownloadFingerprintClaim(noEnc).defects)
      .toContain("encryption-not-required");
    const noBite = good(); noBite.official_bite_required = false;
    expect(validateDownloadFingerprintClaim(noBite).defects)
      .toContain("official-bite-not-required");
    const judged = good(); judged.judgment = "pass";
    expect(validateDownloadFingerprintClaim(judged).defects)
      .toContain("judgment-not-pending");
    const opened = good(); opened.fingerprint_opened = true;
    expect(validateDownloadFingerprintClaim(opened).defects)
      .toContain("fingerprint-claimed-opened");
    const upload = good(); upload.fingerprint_available = true;
    expect(validateDownloadFingerprintClaim(upload).defects)
      .toContain("fingerprint-claimed-available");
    const mismatch = good();
    mismatch.fingerprint_count = 10;
    mismatch.checked_count = 3;
    mismatch.pending_count = 3;
    mismatch.file_count = 3;
    expect(validateDownloadFingerprintClaim(mismatch).defects)
      .toContain("checked-plus-pending-mismatch");
    const excessFiles = good();
    excessFiles.fingerprint_count = 1; excessFiles.pending_count = 1;
    excessFiles.file_count = 1;
    expect(validateDownloadFingerprintClaim(excessFiles).defects)
      .toContain("files-exceed-checked");
    const noFiles = good();
    noFiles.fingerprint_count = 2; noFiles.checked_count = 2;
    expect(validateDownloadFingerprintClaim(noFiles).defects)
      .toContain("checked-without-files");
    const off = good();
    off.enabled = false;
    off.fingerprint_count = 1; off.pending_count = 1;
    expect(validateDownloadFingerprintClaim(off).ok).toBe(false);
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    for (const [k, v] of [["facade_ready", true], ["accepted", true],
      ["purchasable", true], ["price", 0], ["price", 9.9]] as const) {
      const c = good(); c[k] = v as never;
      expect(validateDownloadFingerprintClaim(c).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys rejected", () => {
    const missing = good() as unknown as Record<string, unknown>;
    delete missing.fingerprint_count;
    expect(validateDownloadFingerprintClaim(missing).ok).toBe(false);
    const extra = { ...good(), extra_key: 1 };
    expect(validateDownloadFingerprintClaim(extra).ok).toBe(false);
    const homo = { ...good(), ["аccepted"]: false };
    expect(validateDownloadFingerprintClaim(homo).ok).toBe(false);
    const homoT = { ...good(), ["confіrm_count"]: 0 };
    expect(validateDownloadFingerprintClaim(homoT).ok).toBe(false);
    const homoD = { ...good(), ["ԁownload_fingerprint_opened"]: false };
    expect(validateDownloadFingerprintClaim(homoD).ok).toBe(false);
    const zw = { ...good(), ["fingerprint_count​"]: 0 };
    expect(validateDownloadFingerprintClaim(zw).ok).toBe(false);
    const fw = { ...good(), ["ｓnapshot_count"]: 0 };
    expect(validateDownloadFingerprintClaim(fw).ok).toBe(false);
    const sym = { ...good(), [Symbol("x")]: 1 };
    expect(validateDownloadFingerprintClaim(sym).ok).toBe(false);
    const entryBad = good();
    (entryBad.sections[0] as unknown as Record<string, unknown>)["lоcked"] = false;
    expect(validateDownloadFingerprintClaim(entryBad).ok).toBe(false);
  });

  it("section order/labels/count pinned", () => {
    const swapped = good();
    [swapped.sections[0], swapped.sections[1]] =
      [swapped.sections[1], swapped.sections[0]];
    expect(validateDownloadFingerprintClaim(swapped).ok).toBe(false);
    const relabel = good();
    relabel.sections[2].label_zh = "记录";
    expect(validateDownloadFingerprintClaim(relabel).ok).toBe(false);
    const short = good();
    short.sections = short.sections.slice(0, 3);
    expect(validateDownloadFingerprintClaim(short).ok).toBe(false);
  });

  it("non-object fail-closed, disabled empty layout/summary", () => {
    for (const bad of [null, 42, "x", [], true]) {
      expect(validateDownloadFingerprintClaim(bad).ok).toBe(false);
    }
    const off = good(); off.enabled = false;
    expect(validateDownloadFingerprintClaim(off).ok).toBe(true);
    expect(downloadFingerprintLayout(off)).toEqual([]);
    expect(downloadFingerprintSummary(off)).toBe("");
    expect(downloadFingerprintLayout(null)).toEqual([]);
    expect(downloadFingerprintSummary("x")).toBe("");
  });

  it("plan strict opts, pending recomputed, reducedMotion", () => {
    const p = planCockpitDownloadFingerprint({
      fingerprintCount: 25, checkedCount: 10, fileCount: 10,
      fingerprintMode: "point-in-time", fingerprintScope: "user-data", snapshotRetentionDays: 900, columns: 2,
    });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.claim.pending_count).toBe(15);
      expect(p.summary_zh).toContain("待处理 15");
      expect(p.summary_zh).toContain("下载指纹未开通");
      expect(p.price).toBeNull();
      expect(p.purchasable).toBe(false);
    }
    expect(planCockpitDownloadFingerprint(
      { fingerprintCount: 2, checkedCount: 5, fileCount: 5 }).ok)
      .toBe(false);
    expect(planCockpitDownloadFingerprint(
      { fingerprintCount: 5, checkedCount: 5 }).ok).toBe(false);
    expect(planCockpitDownloadFingerprint(
      { fingerprintCount: 5, fileCount: 1 }).ok).toBe(false);
    expect(planCockpitDownloadFingerprint(
      { bogus: 1 } as never).ok).toBe(false);
    expect(planCockpitDownloadFingerprint(
      { reducedMotion: 1 } as never).ok).toBe(false);
    const still = planCockpitDownloadFingerprint(
      { fingerprintCount: 10, checkedCount: 10, fileCount: 10,
        reducedMotion: true });
    expect(still.ok).toBe(true);
    if (still.ok) {
      expect(still.layout).toEqual([]);
      expect(still.claim.fingerprint_count).toBe(0);
      expect(still.claim.file_count).toBe(0);
    }
  });
  it("lifecycle pins: source checked, point copies<=2, no future point, 30d recovery", () => {
    for (const k of ["immutable_purchased", "delete_source_after_fingerprint", "overwrite_existing"] as const) {
      const c = good(); c[k] = true;
      expect(validateDownloadFingerprintClaim(c).ok).toBe(false);
    }
    for (const k of ["source_retained", "export_offered",
      "configurable", "encryption_required", "fingerprint_full_scan_required", "fingerprint_mismatch_blocks_required"] as const) {
      const c = good(); c[k] = false;
      expect(validateDownloadFingerprintClaim(c).ok).toBe(false);
    }
    const excess = good(); excess.fingerprint_copy_count = 3;
    expect(validateDownloadFingerprintClaim(excess).ok).toBe(false);
    const noChecksumed = good(); noChecksumed.fingerprint_copy_count = 1;
    expect(validateDownloadFingerprintClaim(noChecksumed).defects)
      .toContain("fingerprint-copy-without-checked");
    const rec = good(); rec.recovery_window_days = 29;
    expect(validateDownloadFingerprintClaim(rec).ok).toBe(false);
    const tg = good(); tg.storage_provider = "telegram";
    expect(validateDownloadFingerprintClaim(tg).defects)
      .toContain("storage-provider-not-cloudflare-r2");
    const gh = good(); gh.storage_provider = "github";
    expect(validateDownloadFingerprintClaim(gh).ok).toBe(false);
    const wh = good(); wh.warehouse_created = true;
    expect(validateDownloadFingerprintClaim(wh).defects)
      .toContain("warehouse-claimed-created");
    const nod = good(); nod.real_creation_requires_james_nod = false;
    expect(validateDownloadFingerprintClaim(nod).defects)
      .toContain("real-creation-nod-not-pinned");
    expect(planCockpitDownloadFingerprint(
      { fingerprintCount: 2, checkedCount: 2, fileCount: 2, fingerprintCopyCount: 2 }).ok).toBe(true);
    expect(planCockpitDownloadFingerprint(
      { fingerprintCopyCount: 3 }).ok).toBe(false);
    const future = good(); future.future_point_allowed = true;
    expect(validateDownloadFingerprintClaim(future).defects)
      .toContain("future-point-claimed-allowed");
    const noPoint = good(); noPoint.point_in_time_required = false;
    expect(validateDownloadFingerprintClaim(noPoint).defects)
      .toContain("point-in-time-not-required");
    const old = good(); old.fingerprint_age_days = 366;
    expect(validateDownloadFingerprintClaim(old).defects)
      .toContain("point-older-than-retention");
    const neg = good(); neg.fingerprint_age_days = -1;
    expect(validateDownloadFingerprintClaim(neg).ok).toBe(false);
    expect(planCockpitDownloadFingerprint({ fingerprintAgeDays: 30 }).ok).toBe(true);
    expect(planCockpitDownloadFingerprint({ fingerprintAgeDays: 9999 }).ok).toBe(false);
  });

  it("fingerprint pct: null without records, exact percent otherwise", () => {
    expect(downloadFingerprintPct(good())).toBeNull();
    const c = good();
    c.fingerprint_count = 4; c.checked_count = 1; c.pending_count = 3;
    c.file_count = 1;
    expect(validateDownloadFingerprintClaim(c).ok).toBe(true);
    expect(downloadFingerprintPct(c)).toBe(25);
    const bad = good(); bad.fingerprint_count = 2;
    expect(downloadFingerprintPct(bad)).toBeNull();
    expect(downloadFingerprintPct(null)).toBeNull();
  });

  it("fingerprint-specific pins: algorithm/recompute/value-hidden/unique, mismatch-ignore rejected", () => {
    const c = currentDownloadFingerprintClaim();
    expect(c.fingerprint_algorithm_pinned_required).toBe(true);
    expect(c.fingerprint_recompute_required).toBe(true);
    expect(c.fingerprint_value_not_shown_required).toBe(true);
    expect(c.fingerprint_unique_required).toBe(true);
    expect(c.fingerprint_mismatch_ignored_opened).toBe(false);
    for (const k of ["fingerprint_algorithm_pinned_required",
      "fingerprint_recompute_required", "fingerprint_value_not_shown_required",
      "fingerprint_unique_required"] as const) {
      const bad = { ...c, [k]: false };
      expect(validateDownloadFingerprintClaim(bad).ok).toBe(false);
    }
    expect(validateDownloadFingerprintClaim(
      { ...c, fingerprint_mismatch_ignored_opened: true }).ok).toBe(false);
    expect(downloadFingerprintSummary(c)).toContain("指纹算法须钉死");
    expect(downloadFingerprintSummary(c)).toContain("指纹值不显");
  });
});
