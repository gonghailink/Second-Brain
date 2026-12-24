import { describe, expect, it } from "vitest";
import {
  currentDownloadIntegrityClaim,
  downloadIntegrityLayout,
  downloadIntegrityPct,
  downloadIntegritySummary,
  planCockpitDownloadIntegrity,
  validateDownloadIntegrityClaim,
} from "../../src/lib/cockpit-download-integrity-core";

const good = () => structuredClone(currentDownloadIntegrityClaim());

describe("cockpit-download-integrity-core strict validation", () => {
  it("current claim passes, layout and summary labelled not-opened", () => {
    expect(validateDownloadIntegrityClaim(good()).ok).toBe(true);
    expect(downloadIntegrityLayout(good())).toEqual(
      [["integrity-overview"], ["integrity-details"], ["integrity-check"]]);
    expect(downloadIntegritySummary(good())).toContain("完整性总览");
    expect(downloadIntegritySummary(good())).toContain("暂无完整性记录");
    expect(downloadIntegritySummary(good())).toContain("下载完整性未开通");
    expect(downloadIntegritySummary(good())).toContain("R2加密冷仓至多两份");
    expect(downloadIntegritySummary(good())).toContain("真建仓待点头");
    expect(downloadIntegritySummary(good())).toContain("判定待补");
    expect(downloadIntegritySummary(good())).toContain("完整性须全量扫描核查");
    expect(downloadIntegritySummary(good())).toContain("不自动完整性核查不永久删除");
    expect(downloadIntegritySummary(good())).toContain("完整性不匹配须阻断");
  });

  it("boundary counts/formats/scopes/columns pass", () => {
    for (const format of ["manual", "scheduled", "point-in-time", "full"]) {
      const c = good(); c.integrity_mode = format;
      expect(validateDownloadIntegrityClaim(c).ok).toBe(true);
    }
    for (const scope of ["brain", "user-data", "team", "system"]) {
      const c = good(); c.integrity_scope = scope;
      expect(validateDownloadIntegrityClaim(c).ok).toBe(true);
    }
    const c = good();
    c.integrity_count = 99999;
    c.checked_count = 99999;
    c.pending_count = 0;
    c.file_count = 99999;
    c.max_integrity_mb = 1024;
    c.snapshot_retention_days = 3650;
    c.integrity_copy_count = 2;
    c.columns = 2;
    c.sections[0].badge_count = 999;
    expect(validateDownloadIntegrityClaim(c).ok).toBe(true);
    expect(downloadIntegrityLayout(c)).toEqual(
      [["integrity-overview", "integrity-details"], ["integrity-check"]]);
    expect(downloadIntegritySummary(c)).toContain("示例完整性记录 99999");
    const lo = good();
    lo.max_integrity_mb = 1;
    lo.snapshot_retention_days = 1;
    expect(validateDownloadIntegrityClaim(lo).ok).toBe(true);
  });

  it("out-of-range / non-integer / non-finite numbers rejected", () => {
    for (const bad of [-1, 100000, 1.5, "10", true, null,
      Number.NaN, Number.POSITIVE_INFINITY]) {
      const c = good(); c.integrity_count = bad as never;
      expect(validateDownloadIntegrityClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 1025, 2.5, "100", false]) {
      const c = good(); c.max_integrity_mb = bad as never;
      expect(validateDownloadIntegrityClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 3651, 1.5, "365", false]) {
      const c = good(); c.snapshot_retention_days = bad as never;
      expect(validateDownloadIntegrityClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 3, 1.5, "1", null]) {
      const c = good(); c.columns = bad as never;
      expect(validateDownloadIntegrityClaim(c).ok).toBe(false);
    }
    const format = good(); format.integrity_mode = "Markdown";
    expect(validateDownloadIntegrityClaim(format).ok).toBe(false);
    const scope = good(); scope.integrity_scope = "Knowledge";
    expect(validateDownloadIntegrityClaim(scope).ok).toBe(false);
  });

  it("non-boolean switches, locked active and open integrity rejected", () => {
    for (const k of ["enabled", "example_data", "show_example_label",
      "integrity_check_required", "encryption_required", "official_bite_required",
      "integrity_opened", "integrity_available"] as const) {
      const c = good(); c[k] = 1 as never;
      expect(validateDownloadIntegrityClaim(c).ok).toBe(false);
    }
    const locked = good();
    locked.active_section = "integrity-view";
    expect(validateDownloadIntegrityClaim(locked).defects)
      .toContain("active-section-locked");
    const open = good();
    open.sections[3].locked = false;
    expect(validateDownloadIntegrityClaim(open).defects)
      .toContain("integrity-view-not-locked");
    const unknown = good();
    unknown.active_section = "Cold-Overview";
    expect(validateDownloadIntegrityClaim(unknown).ok).toBe(false);
    const history = good();
    history.active_section = "integrity-check";
    expect(validateDownloadIntegrityClaim(history).ok).toBe(true);
  });

  it("example/labels/opened/judgment pinned, counts reconcile", () => {
    const real = good(); real.data_source = "real-brain";
    expect(validateDownloadIntegrityClaim(real).defects)
      .toContain("data-source-not-example");
    const hidden = good(); hidden.show_example_label = false;
    expect(validateDownloadIntegrityClaim(hidden).defects)
      .toContain("example-label-hidden");
    const noLabels = good(); noLabels.integrity_check_required = false;
    expect(validateDownloadIntegrityClaim(noLabels).defects)
      .toContain("integrity-check-not-required");
    const noConfirm = good(); noConfirm.confirmation_required = false;
    expect(validateDownloadIntegrityClaim(noConfirm).defects)
      .toContain("confirmation-not-required");
    const noEnc = good(); noEnc.encryption_required = false;
    const keyStored = good(); keyStored.integrity_full_scan_required = false;
    expect(validateDownloadIntegrityClaim(keyStored).defects).toContain("integrity-compare-not-required");
    const mismatchBlocks = good(); mismatchBlocks.integrity_mismatch_blocks_required = false;
    expect(validateDownloadIntegrityClaim(mismatchBlocks).defects).toContain("integrity-mismatch-not-blocking");
    const plain = good(); plain.auto_integrity_opened = true;
    expect(validateDownloadIntegrityClaim(plain).defects).toContain("auto-integrity-opened");
    expect(validateDownloadIntegrityClaim(noEnc).defects)
      .toContain("encryption-not-required");
    const noBite = good(); noBite.official_bite_required = false;
    expect(validateDownloadIntegrityClaim(noBite).defects)
      .toContain("official-bite-not-required");
    const judged = good(); judged.judgment = "pass";
    expect(validateDownloadIntegrityClaim(judged).defects)
      .toContain("judgment-not-pending");
    const opened = good(); opened.integrity_opened = true;
    expect(validateDownloadIntegrityClaim(opened).defects)
      .toContain("integrity-claimed-opened");
    const upload = good(); upload.integrity_available = true;
    expect(validateDownloadIntegrityClaim(upload).defects)
      .toContain("integrity-claimed-available");
    const mismatch = good();
    mismatch.integrity_count = 10;
    mismatch.checked_count = 3;
    mismatch.pending_count = 3;
    mismatch.file_count = 3;
    expect(validateDownloadIntegrityClaim(mismatch).defects)
      .toContain("checked-plus-pending-mismatch");
    const excessFiles = good();
    excessFiles.integrity_count = 1; excessFiles.pending_count = 1;
    excessFiles.file_count = 1;
    expect(validateDownloadIntegrityClaim(excessFiles).defects)
      .toContain("files-exceed-checked");
    const noFiles = good();
    noFiles.integrity_count = 2; noFiles.checked_count = 2;
    expect(validateDownloadIntegrityClaim(noFiles).defects)
      .toContain("checked-without-files");
    const off = good();
    off.enabled = false;
    off.integrity_count = 1; off.pending_count = 1;
    expect(validateDownloadIntegrityClaim(off).ok).toBe(false);
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    for (const [k, v] of [["facade_ready", true], ["accepted", true],
      ["purchasable", true], ["price", 0], ["price", 9.9]] as const) {
      const c = good(); c[k] = v as never;
      expect(validateDownloadIntegrityClaim(c).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys rejected", () => {
    const missing = good() as unknown as Record<string, unknown>;
    delete missing.integrity_count;
    expect(validateDownloadIntegrityClaim(missing).ok).toBe(false);
    const extra = { ...good(), extra_key: 1 };
    expect(validateDownloadIntegrityClaim(extra).ok).toBe(false);
    const homo = { ...good(), ["аccepted"]: false };
    expect(validateDownloadIntegrityClaim(homo).ok).toBe(false);
    const homoT = { ...good(), ["confіrm_count"]: 0 };
    expect(validateDownloadIntegrityClaim(homoT).ok).toBe(false);
    const homoD = { ...good(), ["ԁownload_integrity_opened"]: false };
    expect(validateDownloadIntegrityClaim(homoD).ok).toBe(false);
    const zw = { ...good(), ["integrity_count​"]: 0 };
    expect(validateDownloadIntegrityClaim(zw).ok).toBe(false);
    const fw = { ...good(), ["ｓnapshot_count"]: 0 };
    expect(validateDownloadIntegrityClaim(fw).ok).toBe(false);
    const sym = { ...good(), [Symbol("x")]: 1 };
    expect(validateDownloadIntegrityClaim(sym).ok).toBe(false);
    const entryBad = good();
    (entryBad.sections[0] as unknown as Record<string, unknown>)["lоcked"] = false;
    expect(validateDownloadIntegrityClaim(entryBad).ok).toBe(false);
  });

  it("section order/labels/count pinned", () => {
    const swapped = good();
    [swapped.sections[0], swapped.sections[1]] =
      [swapped.sections[1], swapped.sections[0]];
    expect(validateDownloadIntegrityClaim(swapped).ok).toBe(false);
    const relabel = good();
    relabel.sections[2].label_zh = "记录";
    expect(validateDownloadIntegrityClaim(relabel).ok).toBe(false);
    const short = good();
    short.sections = short.sections.slice(0, 3);
    expect(validateDownloadIntegrityClaim(short).ok).toBe(false);
  });

  it("non-object fail-closed, disabled empty layout/summary", () => {
    for (const bad of [null, 42, "x", [], true]) {
      expect(validateDownloadIntegrityClaim(bad).ok).toBe(false);
    }
    const off = good(); off.enabled = false;
    expect(validateDownloadIntegrityClaim(off).ok).toBe(true);
    expect(downloadIntegrityLayout(off)).toEqual([]);
    expect(downloadIntegritySummary(off)).toBe("");
    expect(downloadIntegrityLayout(null)).toEqual([]);
    expect(downloadIntegritySummary("x")).toBe("");
  });

  it("plan strict opts, pending recomputed, reducedMotion", () => {
    const p = planCockpitDownloadIntegrity({
      integrityCount: 25, checkedCount: 10, fileCount: 10,
      integrityMode: "point-in-time", integrityScope: "user-data", snapshotRetentionDays: 900, columns: 2,
    });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.claim.pending_count).toBe(15);
      expect(p.summary_zh).toContain("待处理 15");
      expect(p.summary_zh).toContain("下载完整性未开通");
      expect(p.price).toBeNull();
      expect(p.purchasable).toBe(false);
    }
    expect(planCockpitDownloadIntegrity(
      { integrityCount: 2, checkedCount: 5, fileCount: 5 }).ok)
      .toBe(false);
    expect(planCockpitDownloadIntegrity(
      { integrityCount: 5, checkedCount: 5 }).ok).toBe(false);
    expect(planCockpitDownloadIntegrity(
      { integrityCount: 5, fileCount: 1 }).ok).toBe(false);
    expect(planCockpitDownloadIntegrity(
      { bogus: 1 } as never).ok).toBe(false);
    expect(planCockpitDownloadIntegrity(
      { reducedMotion: 1 } as never).ok).toBe(false);
    const still = planCockpitDownloadIntegrity(
      { integrityCount: 10, checkedCount: 10, fileCount: 10,
        reducedMotion: true });
    expect(still.ok).toBe(true);
    if (still.ok) {
      expect(still.layout).toEqual([]);
      expect(still.claim.integrity_count).toBe(0);
      expect(still.claim.file_count).toBe(0);
    }
  });
  it("lifecycle pins: source checked, point copies<=2, no future point, 30d recovery", () => {
    for (const k of ["immutable_purchased", "delete_source_after_integrity", "overwrite_existing"] as const) {
      const c = good(); c[k] = true;
      expect(validateDownloadIntegrityClaim(c).ok).toBe(false);
    }
    for (const k of ["source_retained", "export_offered",
      "configurable", "encryption_required", "integrity_full_scan_required", "integrity_mismatch_blocks_required"] as const) {
      const c = good(); c[k] = false;
      expect(validateDownloadIntegrityClaim(c).ok).toBe(false);
    }
    const excess = good(); excess.integrity_copy_count = 3;
    expect(validateDownloadIntegrityClaim(excess).ok).toBe(false);
    const noChecksumed = good(); noChecksumed.integrity_copy_count = 1;
    expect(validateDownloadIntegrityClaim(noChecksumed).defects)
      .toContain("integrity-copy-without-checked");
    const rec = good(); rec.recovery_window_days = 29;
    expect(validateDownloadIntegrityClaim(rec).ok).toBe(false);
    const tg = good(); tg.storage_provider = "telegram";
    expect(validateDownloadIntegrityClaim(tg).defects)
      .toContain("storage-provider-not-cloudflare-r2");
    const gh = good(); gh.storage_provider = "github";
    expect(validateDownloadIntegrityClaim(gh).ok).toBe(false);
    const wh = good(); wh.warehouse_created = true;
    expect(validateDownloadIntegrityClaim(wh).defects)
      .toContain("warehouse-claimed-created");
    const nod = good(); nod.real_creation_requires_james_nod = false;
    expect(validateDownloadIntegrityClaim(nod).defects)
      .toContain("real-creation-nod-not-pinned");
    expect(planCockpitDownloadIntegrity(
      { integrityCount: 2, checkedCount: 2, fileCount: 2, integrityCopyCount: 2 }).ok).toBe(true);
    expect(planCockpitDownloadIntegrity(
      { integrityCopyCount: 3 }).ok).toBe(false);
    const future = good(); future.future_point_allowed = true;
    expect(validateDownloadIntegrityClaim(future).defects)
      .toContain("future-point-claimed-allowed");
    const noPoint = good(); noPoint.point_in_time_required = false;
    expect(validateDownloadIntegrityClaim(noPoint).defects)
      .toContain("point-in-time-not-required");
    const old = good(); old.integrity_age_days = 366;
    expect(validateDownloadIntegrityClaim(old).defects)
      .toContain("point-older-than-retention");
    const neg = good(); neg.integrity_age_days = -1;
    expect(validateDownloadIntegrityClaim(neg).ok).toBe(false);
    expect(planCockpitDownloadIntegrity({ integrityAgeDays: 30 }).ok).toBe(true);
    expect(planCockpitDownloadIntegrity({ integrityAgeDays: 9999 }).ok).toBe(false);
  });

  it("integrity pct: null without records, exact percent otherwise", () => {
    expect(downloadIntegrityPct(good())).toBeNull();
    const c = good();
    c.integrity_count = 4; c.checked_count = 1; c.pending_count = 3;
    c.file_count = 1;
    expect(validateDownloadIntegrityClaim(c).ok).toBe(true);
    expect(downloadIntegrityPct(c)).toBe(25);
    const bad = good(); bad.integrity_count = 2;
    expect(downloadIntegrityPct(bad)).toBeNull();
    expect(downloadIntegrityPct(null)).toBeNull();
  });
});
