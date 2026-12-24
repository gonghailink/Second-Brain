import { describe, expect, it } from "vitest";
import {
  currentDownloadErrorClaim,
  downloadErrorLayout,
  downloadErrorPct,
  downloadErrorSummary,
  planCockpitDownloadError,
  validateDownloadErrorClaim,
} from "../../src/lib/cockpit-download-error-core";

const good = () => structuredClone(currentDownloadErrorClaim());

describe("cockpit-download-error-core strict validation", () => {
  it("current claim passes, layout and summary labelled not-opened", () => {
    expect(validateDownloadErrorClaim(good()).ok).toBe(true);
    expect(downloadErrorLayout(good())).toEqual(
      [["error-overview"], ["error-details"], ["error-check"]]);
    expect(downloadErrorSummary(good())).toContain("错误总览");
    expect(downloadErrorSummary(good())).toContain("暂无错误记录");
    expect(downloadErrorSummary(good())).toContain("下载错误未开通");
    expect(downloadErrorSummary(good())).toContain("R2加密冷仓至多两份");
    expect(downloadErrorSummary(good())).toContain("真建仓待点头");
    expect(downloadErrorSummary(good())).toContain("判定待补");
    expect(downloadErrorSummary(good())).toContain("错误须全量扫描核查");
    expect(downloadErrorSummary(good())).toContain("不自动错误核查不永久删除");
    expect(downloadErrorSummary(good())).toContain("错误不匹配须阻断");
  });

  it("boundary counts/formats/scopes/columns pass", () => {
    for (const format of ["manual", "scheduled", "point-in-time", "full"]) {
      const c = good(); c.error_mode = format;
      expect(validateDownloadErrorClaim(c).ok).toBe(true);
    }
    for (const scope of ["brain", "user-data", "team", "system"]) {
      const c = good(); c.error_scope = scope;
      expect(validateDownloadErrorClaim(c).ok).toBe(true);
    }
    const c = good();
    c.error_count = 99999;
    c.checked_count = 99999;
    c.pending_count = 0;
    c.file_count = 99999;
    c.max_error_mb = 1024;
    c.snapshot_retention_days = 3650;
    c.error_copy_count = 2;
    c.columns = 2;
    c.sections[0].badge_count = 999;
    expect(validateDownloadErrorClaim(c).ok).toBe(true);
    expect(downloadErrorLayout(c)).toEqual(
      [["error-overview", "error-details"], ["error-check"]]);
    expect(downloadErrorSummary(c)).toContain("示例错误记录 99999");
    const lo = good();
    lo.max_error_mb = 1;
    lo.snapshot_retention_days = 1;
    expect(validateDownloadErrorClaim(lo).ok).toBe(true);
  });

  it("out-of-range / non-integer / non-finite numbers rejected", () => {
    for (const bad of [-1, 100000, 1.5, "10", true, null,
      Number.NaN, Number.POSITIVE_INFINITY]) {
      const c = good(); c.error_count = bad as never;
      expect(validateDownloadErrorClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 1025, 2.5, "100", false]) {
      const c = good(); c.max_error_mb = bad as never;
      expect(validateDownloadErrorClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 3651, 1.5, "365", false]) {
      const c = good(); c.snapshot_retention_days = bad as never;
      expect(validateDownloadErrorClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 3, 1.5, "1", null]) {
      const c = good(); c.columns = bad as never;
      expect(validateDownloadErrorClaim(c).ok).toBe(false);
    }
    const format = good(); format.error_mode = "Markdown";
    expect(validateDownloadErrorClaim(format).ok).toBe(false);
    const scope = good(); scope.error_scope = "Knowledge";
    expect(validateDownloadErrorClaim(scope).ok).toBe(false);
  });

  it("non-boolean switches, locked active and open fold rejected", () => {
    for (const k of ["enabled", "example_data", "show_example_label",
      "error_check_required", "encryption_required", "official_bite_required",
      "error_opened", "error_available"] as const) {
      const c = good(); c[k] = 1 as never;
      expect(validateDownloadErrorClaim(c).ok).toBe(false);
    }
    const locked = good();
    locked.active_section = "error-view";
    expect(validateDownloadErrorClaim(locked).defects)
      .toContain("active-section-locked");
    const open = good();
    open.sections[3].locked = false;
    expect(validateDownloadErrorClaim(open).defects)
      .toContain("error-view-not-locked");
    const unknown = good();
    unknown.active_section = "Cold-Overview";
    expect(validateDownloadErrorClaim(unknown).ok).toBe(false);
    const history = good();
    history.active_section = "error-check";
    expect(validateDownloadErrorClaim(history).ok).toBe(true);
  });

  it("example/labels/opened/judgment pinned, counts reconcile", () => {
    const real = good(); real.data_source = "real-brain";
    expect(validateDownloadErrorClaim(real).defects)
      .toContain("data-source-not-example");
    const hidden = good(); hidden.show_example_label = false;
    expect(validateDownloadErrorClaim(hidden).defects)
      .toContain("example-label-hidden");
    const noLabels = good(); noLabels.error_check_required = false;
    expect(validateDownloadErrorClaim(noLabels).defects)
      .toContain("error-check-not-required");
    const noConfirm = good(); noConfirm.confirmation_required = false;
    expect(validateDownloadErrorClaim(noConfirm).defects)
      .toContain("confirmation-not-required");
    const noEnc = good(); noEnc.encryption_required = false;
    const keyStored = good(); keyStored.error_full_scan_required = false;
    expect(validateDownloadErrorClaim(keyStored).defects).toContain("error-error-not-required");
    const mismatchBlocks = good(); mismatchBlocks.error_mismatch_blocks_required = false;
    expect(validateDownloadErrorClaim(mismatchBlocks).defects).toContain("error-mismatch-not-blocking");
    const plain = good(); plain.auto_error_opened = true;
    expect(validateDownloadErrorClaim(plain).defects).toContain("auto-error-opened");
    expect(validateDownloadErrorClaim(noEnc).defects)
      .toContain("encryption-not-required");
    const noBite = good(); noBite.official_bite_required = false;
    expect(validateDownloadErrorClaim(noBite).defects)
      .toContain("official-bite-not-required");
    const judged = good(); judged.judgment = "pass";
    expect(validateDownloadErrorClaim(judged).defects)
      .toContain("judgment-not-pending");
    const opened = good(); opened.error_opened = true;
    expect(validateDownloadErrorClaim(opened).defects)
      .toContain("error-claimed-opened");
    const upload = good(); upload.error_available = true;
    expect(validateDownloadErrorClaim(upload).defects)
      .toContain("error-claimed-available");
    const mismatch = good();
    mismatch.error_count = 10;
    mismatch.checked_count = 3;
    mismatch.pending_count = 3;
    mismatch.file_count = 3;
    expect(validateDownloadErrorClaim(mismatch).defects)
      .toContain("checked-plus-pending-mismatch");
    const excessFiles = good();
    excessFiles.error_count = 1; excessFiles.pending_count = 1;
    excessFiles.file_count = 1;
    expect(validateDownloadErrorClaim(excessFiles).defects)
      .toContain("files-exceed-checked");
    const noFiles = good();
    noFiles.error_count = 2; noFiles.checked_count = 2;
    expect(validateDownloadErrorClaim(noFiles).defects)
      .toContain("checked-without-files");
    const off = good();
    off.enabled = false;
    off.error_count = 1; off.pending_count = 1;
    expect(validateDownloadErrorClaim(off).ok).toBe(false);
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    for (const [k, v] of [["facade_ready", true], ["accepted", true],
      ["purchasable", true], ["price", 0], ["price", 9.9]] as const) {
      const c = good(); c[k] = v as never;
      expect(validateDownloadErrorClaim(c).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys rejected", () => {
    const missing = good() as unknown as Record<string, unknown>;
    delete missing.error_count;
    expect(validateDownloadErrorClaim(missing).ok).toBe(false);
    const extra = { ...good(), extra_key: 1 };
    expect(validateDownloadErrorClaim(extra).ok).toBe(false);
    const homo = { ...good(), ["аccepted"]: false };
    expect(validateDownloadErrorClaim(homo).ok).toBe(false);
    const homoT = { ...good(), ["confіrm_count"]: 0 };
    expect(validateDownloadErrorClaim(homoT).ok).toBe(false);
    const homoD = { ...good(), ["ԁownload_error_opened"]: false };
    expect(validateDownloadErrorClaim(homoD).ok).toBe(false);
    const zw = { ...good(), ["error_count​"]: 0 };
    expect(validateDownloadErrorClaim(zw).ok).toBe(false);
    const fw = { ...good(), ["ｓnapshot_count"]: 0 };
    expect(validateDownloadErrorClaim(fw).ok).toBe(false);
    const sym = { ...good(), [Symbol("x")]: 1 };
    expect(validateDownloadErrorClaim(sym).ok).toBe(false);
    const entryBad = good();
    (entryBad.sections[0] as unknown as Record<string, unknown>)["lоcked"] = false;
    expect(validateDownloadErrorClaim(entryBad).ok).toBe(false);
  });

  it("section order/labels/count pinned", () => {
    const swapped = good();
    [swapped.sections[0], swapped.sections[1]] =
      [swapped.sections[1], swapped.sections[0]];
    expect(validateDownloadErrorClaim(swapped).ok).toBe(false);
    const relabel = good();
    relabel.sections[2].label_zh = "记录";
    expect(validateDownloadErrorClaim(relabel).ok).toBe(false);
    const short = good();
    short.sections = short.sections.slice(0, 3);
    expect(validateDownloadErrorClaim(short).ok).toBe(false);
  });

  it("non-object fail-closed, disabled empty layout/summary", () => {
    for (const bad of [null, 42, "x", [], true]) {
      expect(validateDownloadErrorClaim(bad).ok).toBe(false);
    }
    const off = good(); off.enabled = false;
    expect(validateDownloadErrorClaim(off).ok).toBe(true);
    expect(downloadErrorLayout(off)).toEqual([]);
    expect(downloadErrorSummary(off)).toBe("");
    expect(downloadErrorLayout(null)).toEqual([]);
    expect(downloadErrorSummary("x")).toBe("");
  });

  it("plan strict opts, pending recomputed, reducedMotion", () => {
    const p = planCockpitDownloadError({
      foldCount: 25, checkedCount: 10, fileCount: 10,
      foldMode: "point-in-time", foldScope: "user-data", snapshotRetentionDays: 900, columns: 2,
    });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.claim.pending_count).toBe(15);
      expect(p.summary_zh).toContain("待处理 15");
      expect(p.summary_zh).toContain("下载错误未开通");
      expect(p.price).toBeNull();
      expect(p.purchasable).toBe(false);
    }
    expect(planCockpitDownloadError(
      { foldCount: 2, checkedCount: 5, fileCount: 5 }).ok)
      .toBe(false);
    expect(planCockpitDownloadError(
      { foldCount: 5, checkedCount: 5 }).ok).toBe(false);
    expect(planCockpitDownloadError(
      { foldCount: 5, fileCount: 1 }).ok).toBe(false);
    expect(planCockpitDownloadError(
      { bogus: 1 } as never).ok).toBe(false);
    expect(planCockpitDownloadError(
      { reducedMotion: 1 } as never).ok).toBe(false);
    const still = planCockpitDownloadError(
      { foldCount: 10, checkedCount: 10, fileCount: 10,
        reducedMotion: true });
    expect(still.ok).toBe(true);
    if (still.ok) {
      expect(still.layout).toEqual([]);
      expect(still.claim.error_count).toBe(0);
      expect(still.claim.file_count).toBe(0);
    }
  });
  it("lifecycle pins: source checked, point copies<=2, no future point, 30d recovery", () => {
    for (const k of ["immutable_purchased", "delete_source_after_error", "overwrite_existing"] as const) {
      const c = good(); c[k] = true;
      expect(validateDownloadErrorClaim(c).ok).toBe(false);
    }
    for (const k of ["source_retained", "export_offered",
      "configurable", "encryption_required", "error_full_scan_required", "error_mismatch_blocks_required"] as const) {
      const c = good(); c[k] = false;
      expect(validateDownloadErrorClaim(c).ok).toBe(false);
    }
    const excess = good(); excess.error_copy_count = 3;
    expect(validateDownloadErrorClaim(excess).ok).toBe(false);
    const noChecksumed = good(); noChecksumed.error_copy_count = 1;
    expect(validateDownloadErrorClaim(noChecksumed).defects)
      .toContain("error-copy-without-checked");
    const rec = good(); rec.recovery_window_days = 29;
    expect(validateDownloadErrorClaim(rec).ok).toBe(false);
    const tg = good(); tg.storage_provider = "telegram";
    expect(validateDownloadErrorClaim(tg).defects)
      .toContain("storage-provider-not-cloudflare-r2");
    const gh = good(); gh.storage_provider = "github";
    expect(validateDownloadErrorClaim(gh).ok).toBe(false);
    const wh = good(); wh.warehouse_created = true;
    expect(validateDownloadErrorClaim(wh).defects)
      .toContain("warehouse-claimed-created");
    const nod = good(); nod.real_creation_requires_james_nod = false;
    expect(validateDownloadErrorClaim(nod).defects)
      .toContain("real-creation-nod-not-pinned");
    expect(planCockpitDownloadError(
      { foldCount: 2, checkedCount: 2, fileCount: 2, foldCopyCount: 2 }).ok).toBe(true);
    expect(planCockpitDownloadError(
      { foldCopyCount: 3 }).ok).toBe(false);
    const future = good(); future.future_point_allowed = true;
    expect(validateDownloadErrorClaim(future).defects)
      .toContain("future-point-claimed-allowed");
    const noPoint = good(); noPoint.point_in_time_required = false;
    expect(validateDownloadErrorClaim(noPoint).defects)
      .toContain("point-in-time-not-required");
    const old = good(); old.error_age_days = 366;
    expect(validateDownloadErrorClaim(old).defects)
      .toContain("point-older-than-retention");
    const neg = good(); neg.error_age_days = -1;
    expect(validateDownloadErrorClaim(neg).ok).toBe(false);
    expect(planCockpitDownloadError({ foldAgeDays: 30 }).ok).toBe(true);
    expect(planCockpitDownloadError({ foldAgeDays: 9999 }).ok).toBe(false);
  });

  it("fold pct: null without records, exact percent otherwise", () => {
    expect(downloadErrorPct(good())).toBeNull();
    const c = good();
    c.error_count = 4; c.checked_count = 1; c.pending_count = 3;
    c.file_count = 1;
    expect(validateDownloadErrorClaim(c).ok).toBe(true);
    expect(downloadErrorPct(c)).toBe(25);
    const bad = good(); bad.error_count = 2;
    expect(downloadErrorPct(bad)).toBeNull();
    expect(downloadErrorPct(null)).toBeNull();
  });

  it("error-specific pins: normalization/single/idempotent/comparison, loose/alternate rejected", () => {
    const c = currentDownloadErrorClaim();
    expect(c.error_form_pinned_required).toBe(true);
    expect(c.error_idempotent_required).toBe(true);
    expect(c.error_uniform_message_required).toBe(true);
    expect(c.error_no_detail_required).toBe(true);
    expect(c.error_no_existence_distinction_required).toBe(true);
    expect(c.error_log_redacted_required).toBe(true);
    expect(c.error_code_pinned_required).toBe(true);
    expect(c.error_retryable_classified_required).toBe(true);
    expect(c.error_full_length_required).toBe(true);
    expect(c.error_canonical_only_required).toBe(true);
    expect(c.error_homoglyph_rejected_required).toBe(true);
    expect(c.error_loose_opened).toBe(false);
    expect(c.error_truncated_opened).toBe(false);
    expect(c.error_mismatch_ignored_opened).toBe(false);
    expect(c.error_original_preserved_required).toBe(true);
    expect(c.error_not_secret_required).toBe(true);
    expect(c.error_zero_width_stripped_required).toBe(true);
    expect(c.error_whitespace_trimmed_required).toBe(true);
    expect(c.error_homoglyph_folded_required).toBe(true);
    expect(c.error_case_sensitive_required).toBe(true);
    expect(c.error_no_short_circuit_required).toBe(true);
    expect(c.error_value_mutated_opened).toBe(false);
    expect(c.error_early_exit_opened).toBe(false);
    expect(c.error_stack_shown_opened).toBe(false);
    expect(c.error_detail_shown_opened).toBe(false);
    expect(c.error_existence_distinction_opened).toBe(false);
    expect(c.error_whitespace_allowed_opened).toBe(false);
    expect(c.error_homoglyph_allowed_opened).toBe(false);
    for (const k of ["error_form_pinned_required",
      "error_idempotent_required", "error_uniform_message_required", "error_no_detail_required", "error_no_existence_distinction_required", "error_log_redacted_required", "error_code_pinned_required", "error_retryable_classified_required",
      "error_full_length_required", "error_canonical_only_required",
      "error_homoglyph_rejected_required",
      "error_original_preserved_required", "error_not_secret_required",
      "error_zero_width_stripped_required", "error_whitespace_trimmed_required", "error_homoglyph_folded_required", "error_case_sensitive_required", "error_no_short_circuit_required"] as const) {
      expect(validateDownloadErrorClaim({ ...c, [k]: false }).ok).toBe(false);
    }
    for (const k of ["error_loose_opened",
      "error_truncated_opened", "error_mismatch_ignored_opened",
      "error_value_mutated_opened",
      "error_early_exit_opened", "error_stack_shown_opened", "error_detail_shown_opened", "error_existence_distinction_opened", "error_whitespace_allowed_opened", "error_homoglyph_allowed_opened"] as const) {
      expect(validateDownloadErrorClaim({ ...c, [k]: true }).ok).toBe(false);
    }
    expect(downloadErrorSummary(c)).toContain("形式钉死 NFKC");
    expect(downloadErrorSummary(c)).toContain("零宽须剥离");
    expect(downloadErrorSummary(c)).toContain("首尾空白须修剪");
    expect(downloadErrorSummary(c)).toContain("同形字须拒");
    expect(downloadErrorSummary(c)).toContain("大小写敏感");
    expect(downloadErrorSummary(c)).toContain("错误信息统一不泄漏细节");
    expect(downloadErrorSummary(c)).toContain("错误码钉死");
    expect(downloadErrorSummary(c)).toContain("错误不区分存在性");
    expect(downloadErrorSummary(c)).toContain("错误不含堆栈");
    expect(downloadErrorSummary(c)).toContain("错误日志须脱敏");
    expect(downloadErrorSummary(c)).toContain("错误须可重试分类");
    expect(downloadErrorSummary(c)).toContain("全长比对不许短路截断");
    expect(downloadErrorSummary(c)).toContain("只比对规范形式");
    expect(downloadErrorSummary(c)).toContain("错误须幂等");
    expect(downloadErrorSummary(c)).toContain("原值须保留不改写");
        expect(downloadErrorSummary(c)).toContain("不是秘密不能单独鉴权");
    expect(downloadErrorSummary(c)).toContain("不许宽松错误");
  });
});
