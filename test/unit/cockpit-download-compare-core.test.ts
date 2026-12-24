import { describe, expect, it } from "vitest";
import {
  currentDownloadCompareClaim,
  downloadCompareLayout,
  downloadComparePct,
  downloadCompareSummary,
  planCockpitDownloadCompare,
  validateDownloadCompareClaim,
} from "../../src/lib/cockpit-download-compare-core";

const good = () => structuredClone(currentDownloadCompareClaim());

describe("cockpit-download-compare-core strict validation", () => {
  it("current claim passes, layout and summary labelled not-opened", () => {
    expect(validateDownloadCompareClaim(good()).ok).toBe(true);
    expect(downloadCompareLayout(good())).toEqual(
      [["compare-overview"], ["compare-details"], ["compare-check"]]);
    expect(downloadCompareSummary(good())).toContain("比对总览");
    expect(downloadCompareSummary(good())).toContain("暂无比对记录");
    expect(downloadCompareSummary(good())).toContain("下载比对未开通");
    expect(downloadCompareSummary(good())).toContain("R2加密冷仓至多两份");
    expect(downloadCompareSummary(good())).toContain("真建仓待点头");
    expect(downloadCompareSummary(good())).toContain("判定待补");
    expect(downloadCompareSummary(good())).toContain("比对须全量扫描核查");
    expect(downloadCompareSummary(good())).toContain("不自动比对核查不永久删除");
    expect(downloadCompareSummary(good())).toContain("比对不匹配须阻断");
  });

  it("boundary counts/formats/scopes/columns pass", () => {
    for (const format of ["manual", "scheduled", "point-in-time", "full"]) {
      const c = good(); c.compare_mode = format;
      expect(validateDownloadCompareClaim(c).ok).toBe(true);
    }
    for (const scope of ["brain", "user-data", "team", "system"]) {
      const c = good(); c.compare_scope = scope;
      expect(validateDownloadCompareClaim(c).ok).toBe(true);
    }
    const c = good();
    c.compare_count = 99999;
    c.checked_count = 99999;
    c.pending_count = 0;
    c.file_count = 99999;
    c.max_compare_mb = 1024;
    c.snapshot_retention_days = 3650;
    c.compare_copy_count = 2;
    c.columns = 2;
    c.sections[0].badge_count = 999;
    expect(validateDownloadCompareClaim(c).ok).toBe(true);
    expect(downloadCompareLayout(c)).toEqual(
      [["compare-overview", "compare-details"], ["compare-check"]]);
    expect(downloadCompareSummary(c)).toContain("示例比对记录 99999");
    const lo = good();
    lo.max_compare_mb = 1;
    lo.snapshot_retention_days = 1;
    expect(validateDownloadCompareClaim(lo).ok).toBe(true);
  });

  it("out-of-range / non-integer / non-finite numbers rejected", () => {
    for (const bad of [-1, 100000, 1.5, "10", true, null,
      Number.NaN, Number.POSITIVE_INFINITY]) {
      const c = good(); c.compare_count = bad as never;
      expect(validateDownloadCompareClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 1025, 2.5, "100", false]) {
      const c = good(); c.max_compare_mb = bad as never;
      expect(validateDownloadCompareClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 3651, 1.5, "365", false]) {
      const c = good(); c.snapshot_retention_days = bad as never;
      expect(validateDownloadCompareClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 3, 1.5, "1", null]) {
      const c = good(); c.columns = bad as never;
      expect(validateDownloadCompareClaim(c).ok).toBe(false);
    }
    const format = good(); format.compare_mode = "Markdown";
    expect(validateDownloadCompareClaim(format).ok).toBe(false);
    const scope = good(); scope.compare_scope = "Knowledge";
    expect(validateDownloadCompareClaim(scope).ok).toBe(false);
  });

  it("non-boolean switches, locked active and open fold rejected", () => {
    for (const k of ["enabled", "example_data", "show_example_label",
      "compare_check_required", "encryption_required", "official_bite_required",
      "compare_opened", "compare_available"] as const) {
      const c = good(); c[k] = 1 as never;
      expect(validateDownloadCompareClaim(c).ok).toBe(false);
    }
    const locked = good();
    locked.active_section = "compare-view";
    expect(validateDownloadCompareClaim(locked).defects)
      .toContain("active-section-locked");
    const open = good();
    open.sections[3].locked = false;
    expect(validateDownloadCompareClaim(open).defects)
      .toContain("compare-view-not-locked");
    const unknown = good();
    unknown.active_section = "Cold-Overview";
    expect(validateDownloadCompareClaim(unknown).ok).toBe(false);
    const history = good();
    history.active_section = "compare-check";
    expect(validateDownloadCompareClaim(history).ok).toBe(true);
  });

  it("example/labels/opened/judgment pinned, counts reconcile", () => {
    const real = good(); real.data_source = "real-brain";
    expect(validateDownloadCompareClaim(real).defects)
      .toContain("data-source-not-example");
    const hidden = good(); hidden.show_example_label = false;
    expect(validateDownloadCompareClaim(hidden).defects)
      .toContain("example-label-hidden");
    const noLabels = good(); noLabels.compare_check_required = false;
    expect(validateDownloadCompareClaim(noLabels).defects)
      .toContain("compare-check-not-required");
    const noConfirm = good(); noConfirm.confirmation_required = false;
    expect(validateDownloadCompareClaim(noConfirm).defects)
      .toContain("confirmation-not-required");
    const noEnc = good(); noEnc.encryption_required = false;
    const keyStored = good(); keyStored.compare_full_scan_required = false;
    expect(validateDownloadCompareClaim(keyStored).defects).toContain("compare-compare-not-required");
    const mismatchBlocks = good(); mismatchBlocks.compare_mismatch_blocks_required = false;
    expect(validateDownloadCompareClaim(mismatchBlocks).defects).toContain("compare-mismatch-not-blocking");
    const plain = good(); plain.auto_compare_opened = true;
    expect(validateDownloadCompareClaim(plain).defects).toContain("auto-compare-opened");
    expect(validateDownloadCompareClaim(noEnc).defects)
      .toContain("encryption-not-required");
    const noBite = good(); noBite.official_bite_required = false;
    expect(validateDownloadCompareClaim(noBite).defects)
      .toContain("official-bite-not-required");
    const judged = good(); judged.judgment = "pass";
    expect(validateDownloadCompareClaim(judged).defects)
      .toContain("judgment-not-pending");
    const opened = good(); opened.compare_opened = true;
    expect(validateDownloadCompareClaim(opened).defects)
      .toContain("compare-claimed-opened");
    const upload = good(); upload.compare_available = true;
    expect(validateDownloadCompareClaim(upload).defects)
      .toContain("compare-claimed-available");
    const mismatch = good();
    mismatch.compare_count = 10;
    mismatch.checked_count = 3;
    mismatch.pending_count = 3;
    mismatch.file_count = 3;
    expect(validateDownloadCompareClaim(mismatch).defects)
      .toContain("checked-plus-pending-mismatch");
    const excessFiles = good();
    excessFiles.compare_count = 1; excessFiles.pending_count = 1;
    excessFiles.file_count = 1;
    expect(validateDownloadCompareClaim(excessFiles).defects)
      .toContain("files-exceed-checked");
    const noFiles = good();
    noFiles.compare_count = 2; noFiles.checked_count = 2;
    expect(validateDownloadCompareClaim(noFiles).defects)
      .toContain("checked-without-files");
    const off = good();
    off.enabled = false;
    off.compare_count = 1; off.pending_count = 1;
    expect(validateDownloadCompareClaim(off).ok).toBe(false);
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    for (const [k, v] of [["facade_ready", true], ["accepted", true],
      ["purchasable", true], ["price", 0], ["price", 9.9]] as const) {
      const c = good(); c[k] = v as never;
      expect(validateDownloadCompareClaim(c).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys rejected", () => {
    const missing = good() as unknown as Record<string, unknown>;
    delete missing.compare_count;
    expect(validateDownloadCompareClaim(missing).ok).toBe(false);
    const extra = { ...good(), extra_key: 1 };
    expect(validateDownloadCompareClaim(extra).ok).toBe(false);
    const homo = { ...good(), ["аccepted"]: false };
    expect(validateDownloadCompareClaim(homo).ok).toBe(false);
    const homoT = { ...good(), ["confіrm_count"]: 0 };
    expect(validateDownloadCompareClaim(homoT).ok).toBe(false);
    const homoD = { ...good(), ["ԁownload_compare_opened"]: false };
    expect(validateDownloadCompareClaim(homoD).ok).toBe(false);
    const zw = { ...good(), ["compare_count​"]: 0 };
    expect(validateDownloadCompareClaim(zw).ok).toBe(false);
    const fw = { ...good(), ["ｓnapshot_count"]: 0 };
    expect(validateDownloadCompareClaim(fw).ok).toBe(false);
    const sym = { ...good(), [Symbol("x")]: 1 };
    expect(validateDownloadCompareClaim(sym).ok).toBe(false);
    const entryBad = good();
    (entryBad.sections[0] as unknown as Record<string, unknown>)["lоcked"] = false;
    expect(validateDownloadCompareClaim(entryBad).ok).toBe(false);
  });

  it("section order/labels/count pinned", () => {
    const swapped = good();
    [swapped.sections[0], swapped.sections[1]] =
      [swapped.sections[1], swapped.sections[0]];
    expect(validateDownloadCompareClaim(swapped).ok).toBe(false);
    const relabel = good();
    relabel.sections[2].label_zh = "记录";
    expect(validateDownloadCompareClaim(relabel).ok).toBe(false);
    const short = good();
    short.sections = short.sections.slice(0, 3);
    expect(validateDownloadCompareClaim(short).ok).toBe(false);
  });

  it("non-object fail-closed, disabled empty layout/summary", () => {
    for (const bad of [null, 42, "x", [], true]) {
      expect(validateDownloadCompareClaim(bad).ok).toBe(false);
    }
    const off = good(); off.enabled = false;
    expect(validateDownloadCompareClaim(off).ok).toBe(true);
    expect(downloadCompareLayout(off)).toEqual([]);
    expect(downloadCompareSummary(off)).toBe("");
    expect(downloadCompareLayout(null)).toEqual([]);
    expect(downloadCompareSummary("x")).toBe("");
  });

  it("plan strict opts, pending recomputed, reducedMotion", () => {
    const p = planCockpitDownloadCompare({
      foldCount: 25, checkedCount: 10, fileCount: 10,
      foldMode: "point-in-time", foldScope: "user-data", snapshotRetentionDays: 900, columns: 2,
    });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.claim.pending_count).toBe(15);
      expect(p.summary_zh).toContain("待处理 15");
      expect(p.summary_zh).toContain("下载比对未开通");
      expect(p.price).toBeNull();
      expect(p.purchasable).toBe(false);
    }
    expect(planCockpitDownloadCompare(
      { foldCount: 2, checkedCount: 5, fileCount: 5 }).ok)
      .toBe(false);
    expect(planCockpitDownloadCompare(
      { foldCount: 5, checkedCount: 5 }).ok).toBe(false);
    expect(planCockpitDownloadCompare(
      { foldCount: 5, fileCount: 1 }).ok).toBe(false);
    expect(planCockpitDownloadCompare(
      { bogus: 1 } as never).ok).toBe(false);
    expect(planCockpitDownloadCompare(
      { reducedMotion: 1 } as never).ok).toBe(false);
    const still = planCockpitDownloadCompare(
      { foldCount: 10, checkedCount: 10, fileCount: 10,
        reducedMotion: true });
    expect(still.ok).toBe(true);
    if (still.ok) {
      expect(still.layout).toEqual([]);
      expect(still.claim.compare_count).toBe(0);
      expect(still.claim.file_count).toBe(0);
    }
  });
  it("lifecycle pins: source checked, point copies<=2, no future point, 30d recovery", () => {
    for (const k of ["immutable_purchased", "delete_source_after_fold", "overwrite_existing"] as const) {
      const c = good(); c[k] = true;
      expect(validateDownloadCompareClaim(c).ok).toBe(false);
    }
    for (const k of ["source_retained", "export_offered",
      "configurable", "encryption_required", "compare_full_scan_required", "compare_mismatch_blocks_required"] as const) {
      const c = good(); c[k] = false;
      expect(validateDownloadCompareClaim(c).ok).toBe(false);
    }
    const excess = good(); excess.compare_copy_count = 3;
    expect(validateDownloadCompareClaim(excess).ok).toBe(false);
    const noChecksumed = good(); noChecksumed.compare_copy_count = 1;
    expect(validateDownloadCompareClaim(noChecksumed).defects)
      .toContain("compare-copy-without-checked");
    const rec = good(); rec.recovery_window_days = 29;
    expect(validateDownloadCompareClaim(rec).ok).toBe(false);
    const tg = good(); tg.storage_provider = "telegram";
    expect(validateDownloadCompareClaim(tg).defects)
      .toContain("storage-provider-not-cloudflare-r2");
    const gh = good(); gh.storage_provider = "github";
    expect(validateDownloadCompareClaim(gh).ok).toBe(false);
    const wh = good(); wh.warehouse_created = true;
    expect(validateDownloadCompareClaim(wh).defects)
      .toContain("warehouse-claimed-created");
    const nod = good(); nod.real_creation_requires_james_nod = false;
    expect(validateDownloadCompareClaim(nod).defects)
      .toContain("real-creation-nod-not-pinned");
    expect(planCockpitDownloadCompare(
      { foldCount: 2, checkedCount: 2, fileCount: 2, foldCopyCount: 2 }).ok).toBe(true);
    expect(planCockpitDownloadCompare(
      { foldCopyCount: 3 }).ok).toBe(false);
    const future = good(); future.future_point_allowed = true;
    expect(validateDownloadCompareClaim(future).defects)
      .toContain("future-point-claimed-allowed");
    const noPoint = good(); noPoint.point_in_time_required = false;
    expect(validateDownloadCompareClaim(noPoint).defects)
      .toContain("point-in-time-not-required");
    const old = good(); old.compare_age_days = 366;
    expect(validateDownloadCompareClaim(old).defects)
      .toContain("point-older-than-retention");
    const neg = good(); neg.compare_age_days = -1;
    expect(validateDownloadCompareClaim(neg).ok).toBe(false);
    expect(planCockpitDownloadCompare({ foldAgeDays: 30 }).ok).toBe(true);
    expect(planCockpitDownloadCompare({ foldAgeDays: 9999 }).ok).toBe(false);
  });

  it("fold pct: null without records, exact percent otherwise", () => {
    expect(downloadComparePct(good())).toBeNull();
    const c = good();
    c.compare_count = 4; c.checked_count = 1; c.pending_count = 3;
    c.file_count = 1;
    expect(validateDownloadCompareClaim(c).ok).toBe(true);
    expect(downloadComparePct(c)).toBe(25);
    const bad = good(); bad.compare_count = 2;
    expect(downloadComparePct(bad)).toBeNull();
    expect(downloadComparePct(null)).toBeNull();
  });

  it("compare-specific pins: normalization/single/idempotent/comparison, loose/alternate rejected", () => {
    const c = currentDownloadCompareClaim();
    expect(c.compare_form_pinned_required).toBe(true);
    expect(c.compare_idempotent_required).toBe(true);
    expect(c.compare_constant_time_required).toBe(true);
    expect(c.compare_full_length_required).toBe(true);
    expect(c.compare_canonical_only_required).toBe(true);
    expect(c.compare_homoglyph_rejected_required).toBe(true);
    expect(c.compare_loose_opened).toBe(false);
    expect(c.compare_truncated_opened).toBe(false);
    expect(c.compare_mismatch_ignored_opened).toBe(false);
    expect(c.compare_original_preserved_required).toBe(true);
    expect(c.compare_not_secret_required).toBe(true);
    expect(c.compare_zero_width_stripped_required).toBe(true);
    expect(c.compare_whitespace_trimmed_required).toBe(true);
    expect(c.compare_homoglyph_folded_required).toBe(true);
    expect(c.compare_case_sensitive_required).toBe(true);
    expect(c.compare_no_short_circuit_required).toBe(true);
    expect(c.compare_value_mutated_opened).toBe(false);
    expect(c.compare_early_exit_opened).toBe(false);
    expect(c.compare_whitespace_allowed_opened).toBe(false);
    expect(c.compare_homoglyph_allowed_opened).toBe(false);
    for (const k of ["compare_form_pinned_required",
      "compare_idempotent_required", "compare_constant_time_required",
      "compare_full_length_required", "compare_canonical_only_required",
      "compare_homoglyph_rejected_required",
      "compare_original_preserved_required", "compare_not_secret_required",
      "compare_zero_width_stripped_required", "compare_whitespace_trimmed_required", "compare_homoglyph_folded_required", "compare_case_sensitive_required", "compare_no_short_circuit_required"] as const) {
      expect(validateDownloadCompareClaim({ ...c, [k]: false }).ok).toBe(false);
    }
    for (const k of ["compare_loose_opened",
      "compare_truncated_opened", "compare_mismatch_ignored_opened",
      "compare_value_mutated_opened",
      "compare_early_exit_opened", "compare_whitespace_allowed_opened", "compare_homoglyph_allowed_opened"] as const) {
      expect(validateDownloadCompareClaim({ ...c, [k]: true }).ok).toBe(false);
    }
    expect(downloadCompareSummary(c)).toContain("形式钉死 NFKC");
    expect(downloadCompareSummary(c)).toContain("零宽须剥离");
    expect(downloadCompareSummary(c)).toContain("首尾空白须修剪");
    expect(downloadCompareSummary(c)).toContain("同形字须拒");
    expect(downloadCompareSummary(c)).toContain("大小写敏感");
    expect(downloadCompareSummary(c)).toContain("恒定时间防时序泄漏");
    expect(downloadCompareSummary(c)).toContain("全长比对不许短路截断");
    expect(downloadCompareSummary(c)).toContain("只比对规范形式");
    expect(downloadCompareSummary(c)).toContain("比对须幂等");
    expect(downloadCompareSummary(c)).toContain("原值须保留不改写");
        expect(downloadCompareSummary(c)).toContain("不是秘密不能单独鉴权");
    expect(downloadCompareSummary(c)).toContain("不许宽松比对");
  });
});
