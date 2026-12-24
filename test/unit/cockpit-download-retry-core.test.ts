import { describe, expect, it } from "vitest";
import {
  currentDownloadRetryClaim,
  downloadRetryLayout,
  downloadRetryPct,
  downloadRetrySummary,
  planCockpitDownloadRetry,
  validateDownloadRetryClaim,
} from "../../src/lib/cockpit-download-retry-core";

const good = () => structuredClone(currentDownloadRetryClaim());

describe("cockpit-download-retry-core strict validation", () => {
  it("current claim passes, layout and summary labelled not-opened", () => {
    expect(validateDownloadRetryClaim(good()).ok).toBe(true);
    expect(downloadRetryLayout(good())).toEqual(
      [["retry-overview"], ["retry-details"], ["retry-check"]]);
    expect(downloadRetrySummary(good())).toContain("重试总览");
    expect(downloadRetrySummary(good())).toContain("暂无重试记录");
    expect(downloadRetrySummary(good())).toContain("下载重试未开通");
    expect(downloadRetrySummary(good())).toContain("R2加密冷仓至多两份");
    expect(downloadRetrySummary(good())).toContain("真建仓待点头");
    expect(downloadRetrySummary(good())).toContain("判定待补");
    expect(downloadRetrySummary(good())).toContain("重试须全量扫描核查");
    expect(downloadRetrySummary(good())).toContain("不自动重试核查不永久删除");
    expect(downloadRetrySummary(good())).toContain("重试不匹配须阻断");
  });

  it("boundary counts/formats/scopes/columns pass", () => {
    for (const format of ["manual", "scheduled", "point-in-time", "full"]) {
      const c = good(); c.retry_mode = format;
      expect(validateDownloadRetryClaim(c).ok).toBe(true);
    }
    for (const scope of ["brain", "user-data", "team", "system"]) {
      const c = good(); c.retry_scope = scope;
      expect(validateDownloadRetryClaim(c).ok).toBe(true);
    }
    const c = good();
    c.retry_count = 99999;
    c.checked_count = 99999;
    c.pending_count = 0;
    c.file_count = 99999;
    c.max_retry_mb = 1024;
    c.snapshot_retention_days = 3650;
    c.retry_copy_count = 2;
    c.columns = 2;
    c.sections[0].badge_count = 999;
    expect(validateDownloadRetryClaim(c).ok).toBe(true);
    expect(downloadRetryLayout(c)).toEqual(
      [["retry-overview", "retry-details"], ["retry-check"]]);
    expect(downloadRetrySummary(c)).toContain("示例重试记录 99999");
    const lo = good();
    lo.max_retry_mb = 1;
    lo.snapshot_retention_days = 1;
    expect(validateDownloadRetryClaim(lo).ok).toBe(true);
  });

  it("out-of-range / non-integer / non-finite numbers rejected", () => {
    for (const bad of [-1, 100000, 1.5, "10", true, null,
      Number.NaN, Number.POSITIVE_INFINITY]) {
      const c = good(); c.retry_count = bad as never;
      expect(validateDownloadRetryClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 1025, 2.5, "100", false]) {
      const c = good(); c.max_retry_mb = bad as never;
      expect(validateDownloadRetryClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 3651, 1.5, "365", false]) {
      const c = good(); c.snapshot_retention_days = bad as never;
      expect(validateDownloadRetryClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 3, 1.5, "1", null]) {
      const c = good(); c.columns = bad as never;
      expect(validateDownloadRetryClaim(c).ok).toBe(false);
    }
    const format = good(); format.retry_mode = "Markdown";
    expect(validateDownloadRetryClaim(format).ok).toBe(false);
    const scope = good(); scope.retry_scope = "Knowledge";
    expect(validateDownloadRetryClaim(scope).ok).toBe(false);
  });

  it("non-boolean switches, locked active and open fold rejected", () => {
    for (const k of ["enabled", "example_data", "show_example_label",
      "retry_check_required", "encryption_required", "official_bite_required",
      "retry_opened", "retry_available"] as const) {
      const c = good(); c[k] = 1 as never;
      expect(validateDownloadRetryClaim(c).ok).toBe(false);
    }
    const locked = good();
    locked.active_section = "retry-view";
    expect(validateDownloadRetryClaim(locked).defects)
      .toContain("active-section-locked");
    const open = good();
    open.sections[3].locked = false;
    expect(validateDownloadRetryClaim(open).defects)
      .toContain("retry-view-not-locked");
    const unknown = good();
    unknown.active_section = "Cold-Overview";
    expect(validateDownloadRetryClaim(unknown).ok).toBe(false);
    const history = good();
    history.active_section = "retry-check";
    expect(validateDownloadRetryClaim(history).ok).toBe(true);
  });

  it("example/labels/opened/judgment pinned, counts reconcile", () => {
    const real = good(); real.data_source = "real-brain";
    expect(validateDownloadRetryClaim(real).defects)
      .toContain("data-source-not-example");
    const hidden = good(); hidden.show_example_label = false;
    expect(validateDownloadRetryClaim(hidden).defects)
      .toContain("example-label-hidden");
    const noLabels = good(); noLabels.retry_check_required = false;
    expect(validateDownloadRetryClaim(noLabels).defects)
      .toContain("retry-check-not-required");
    const noConfirm = good(); noConfirm.confirmation_required = false;
    expect(validateDownloadRetryClaim(noConfirm).defects)
      .toContain("confirmation-not-required");
    const noEnc = good(); noEnc.encryption_required = false;
    const keyStored = good(); keyStored.retry_full_scan_required = false;
    expect(validateDownloadRetryClaim(keyStored).defects).toContain("retry-retry-not-required");
    const mismatchBlocks = good(); mismatchBlocks.retry_mismatch_blocks_required = false;
    expect(validateDownloadRetryClaim(mismatchBlocks).defects).toContain("retry-mismatch-not-blocking");
    const plain = good(); plain.auto_retry_opened = true;
    expect(validateDownloadRetryClaim(plain).defects).toContain("auto-retry-opened");
    expect(validateDownloadRetryClaim(noEnc).defects)
      .toContain("encryption-not-required");
    const noBite = good(); noBite.official_bite_required = false;
    expect(validateDownloadRetryClaim(noBite).defects)
      .toContain("official-bite-not-required");
    const judged = good(); judged.judgment = "pass";
    expect(validateDownloadRetryClaim(judged).defects)
      .toContain("judgment-not-pending");
    const opened = good(); opened.retry_opened = true;
    expect(validateDownloadRetryClaim(opened).defects)
      .toContain("retry-claimed-opened");
    const upload = good(); upload.retry_available = true;
    expect(validateDownloadRetryClaim(upload).defects)
      .toContain("retry-claimed-available");
    const mismatch = good();
    mismatch.retry_count = 10;
    mismatch.checked_count = 3;
    mismatch.pending_count = 3;
    mismatch.file_count = 3;
    expect(validateDownloadRetryClaim(mismatch).defects)
      .toContain("checked-plus-pending-mismatch");
    const excessFiles = good();
    excessFiles.retry_count = 1; excessFiles.pending_count = 1;
    excessFiles.file_count = 1;
    expect(validateDownloadRetryClaim(excessFiles).defects)
      .toContain("files-exceed-checked");
    const noFiles = good();
    noFiles.retry_count = 2; noFiles.checked_count = 2;
    expect(validateDownloadRetryClaim(noFiles).defects)
      .toContain("checked-without-files");
    const off = good();
    off.enabled = false;
    off.retry_count = 1; off.pending_count = 1;
    expect(validateDownloadRetryClaim(off).ok).toBe(false);
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    for (const [k, v] of [["facade_ready", true], ["accepted", true],
      ["purchasable", true], ["price", 0], ["price", 9.9]] as const) {
      const c = good(); c[k] = v as never;
      expect(validateDownloadRetryClaim(c).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys rejected", () => {
    const missing = good() as unknown as Record<string, unknown>;
    delete missing.retry_count;
    expect(validateDownloadRetryClaim(missing).ok).toBe(false);
    const extra = { ...good(), extra_key: 1 };
    expect(validateDownloadRetryClaim(extra).ok).toBe(false);
    const homo = { ...good(), ["аccepted"]: false };
    expect(validateDownloadRetryClaim(homo).ok).toBe(false);
    const homoT = { ...good(), ["confіrm_count"]: 0 };
    expect(validateDownloadRetryClaim(homoT).ok).toBe(false);
    const homoD = { ...good(), ["ԁownload_retry_opened"]: false };
    expect(validateDownloadRetryClaim(homoD).ok).toBe(false);
    const zw = { ...good(), ["retry_count​"]: 0 };
    expect(validateDownloadRetryClaim(zw).ok).toBe(false);
    const fw = { ...good(), ["ｓnapshot_count"]: 0 };
    expect(validateDownloadRetryClaim(fw).ok).toBe(false);
    const sym = { ...good(), [Symbol("x")]: 1 };
    expect(validateDownloadRetryClaim(sym).ok).toBe(false);
    const entryBad = good();
    (entryBad.sections[0] as unknown as Record<string, unknown>)["lоcked"] = false;
    expect(validateDownloadRetryClaim(entryBad).ok).toBe(false);
  });

  it("section order/labels/count pinned", () => {
    const swapped = good();
    [swapped.sections[0], swapped.sections[1]] =
      [swapped.sections[1], swapped.sections[0]];
    expect(validateDownloadRetryClaim(swapped).ok).toBe(false);
    const relabel = good();
    relabel.sections[2].label_zh = "记录";
    expect(validateDownloadRetryClaim(relabel).ok).toBe(false);
    const short = good();
    short.sections = short.sections.slice(0, 3);
    expect(validateDownloadRetryClaim(short).ok).toBe(false);
  });

  it("non-object fail-closed, disabled empty layout/summary", () => {
    for (const bad of [null, 42, "x", [], true]) {
      expect(validateDownloadRetryClaim(bad).ok).toBe(false);
    }
    const off = good(); off.enabled = false;
    expect(validateDownloadRetryClaim(off).ok).toBe(true);
    expect(downloadRetryLayout(off)).toEqual([]);
    expect(downloadRetrySummary(off)).toBe("");
    expect(downloadRetryLayout(null)).toEqual([]);
    expect(downloadRetrySummary("x")).toBe("");
  });

  it("plan strict opts, pending recomputed, reducedMotion", () => {
    const p = planCockpitDownloadRetry({
      foldCount: 25, checkedCount: 10, fileCount: 10,
      foldMode: "point-in-time", foldScope: "user-data", snapshotRetentionDays: 900, columns: 2,
    });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.claim.pending_count).toBe(15);
      expect(p.summary_zh).toContain("待处理 15");
      expect(p.summary_zh).toContain("下载重试未开通");
      expect(p.price).toBeNull();
      expect(p.purchasable).toBe(false);
    }
    expect(planCockpitDownloadRetry(
      { foldCount: 2, checkedCount: 5, fileCount: 5 }).ok)
      .toBe(false);
    expect(planCockpitDownloadRetry(
      { foldCount: 5, checkedCount: 5 }).ok).toBe(false);
    expect(planCockpitDownloadRetry(
      { foldCount: 5, fileCount: 1 }).ok).toBe(false);
    expect(planCockpitDownloadRetry(
      { bogus: 1 } as never).ok).toBe(false);
    expect(planCockpitDownloadRetry(
      { reducedMotion: 1 } as never).ok).toBe(false);
    const still = planCockpitDownloadRetry(
      { foldCount: 10, checkedCount: 10, fileCount: 10,
        reducedMotion: true });
    expect(still.ok).toBe(true);
    if (still.ok) {
      expect(still.layout).toEqual([]);
      expect(still.claim.retry_count).toBe(0);
      expect(still.claim.file_count).toBe(0);
    }
  });
  it("lifecycle pins: source checked, point copies<=2, no future point, 30d recovery", () => {
    for (const k of ["immutable_purchased", "delete_source_after_retry", "overwrite_existing"] as const) {
      const c = good(); c[k] = true;
      expect(validateDownloadRetryClaim(c).ok).toBe(false);
    }
    for (const k of ["source_retained", "export_offered",
      "configurable", "encryption_required", "retry_full_scan_required", "retry_mismatch_blocks_required"] as const) {
      const c = good(); c[k] = false;
      expect(validateDownloadRetryClaim(c).ok).toBe(false);
    }
    const excess = good(); excess.retry_copy_count = 3;
    expect(validateDownloadRetryClaim(excess).ok).toBe(false);
    const noChecksumed = good(); noChecksumed.retry_copy_count = 1;
    expect(validateDownloadRetryClaim(noChecksumed).defects)
      .toContain("retry-copy-without-checked");
    const rec = good(); rec.recovery_window_days = 29;
    expect(validateDownloadRetryClaim(rec).ok).toBe(false);
    const tg = good(); tg.storage_provider = "telegram";
    expect(validateDownloadRetryClaim(tg).defects)
      .toContain("storage-provider-not-cloudflare-r2");
    const gh = good(); gh.storage_provider = "github";
    expect(validateDownloadRetryClaim(gh).ok).toBe(false);
    const wh = good(); wh.warehouse_created = true;
    expect(validateDownloadRetryClaim(wh).defects)
      .toContain("warehouse-claimed-created");
    const nod = good(); nod.real_creation_requires_james_nod = false;
    expect(validateDownloadRetryClaim(nod).defects)
      .toContain("real-creation-nod-not-pinned");
    expect(planCockpitDownloadRetry(
      { foldCount: 2, checkedCount: 2, fileCount: 2, foldCopyCount: 2 }).ok).toBe(true);
    expect(planCockpitDownloadRetry(
      { foldCopyCount: 3 }).ok).toBe(false);
    const future = good(); future.future_point_allowed = true;
    expect(validateDownloadRetryClaim(future).defects)
      .toContain("future-point-claimed-allowed");
    const noPoint = good(); noPoint.point_in_time_required = false;
    expect(validateDownloadRetryClaim(noPoint).defects)
      .toContain("point-in-time-not-required");
    const old = good(); old.retry_age_days = 366;
    expect(validateDownloadRetryClaim(old).defects)
      .toContain("point-older-than-retention");
    const neg = good(); neg.retry_age_days = -1;
    expect(validateDownloadRetryClaim(neg).ok).toBe(false);
    expect(planCockpitDownloadRetry({ foldAgeDays: 30 }).ok).toBe(true);
    expect(planCockpitDownloadRetry({ foldAgeDays: 9999 }).ok).toBe(false);
  });

  it("fold pct: null without records, exact percent otherwise", () => {
    expect(downloadRetryPct(good())).toBeNull();
    const c = good();
    c.retry_count = 4; c.checked_count = 1; c.pending_count = 3;
    c.file_count = 1;
    expect(validateDownloadRetryClaim(c).ok).toBe(true);
    expect(downloadRetryPct(c)).toBe(25);
    const bad = good(); bad.retry_count = 2;
    expect(downloadRetryPct(bad)).toBeNull();
    expect(downloadRetryPct(null)).toBeNull();
  });

  it("retry-specific pins: normalization/single/idempotent/comparison, loose/alternate rejected", () => {
    const c = currentDownloadRetryClaim();
    expect(c.retry_form_pinned_required).toBe(true);
    expect(c.retry_idempotent_required).toBe(true);
    expect(c.retry_bounded_required).toBe(true);
    expect(c.retry_backoff_required).toBe(true);
    expect(c.retry_jitter_required).toBe(true);
    expect(c.retry_only_retryable_required).toBe(true);
    expect(c.retry_deadline_capped_required).toBe(true);
    expect(c.retry_respect_retry_after_required).toBe(true);
    expect(c.retry_full_length_required).toBe(true);
    expect(c.retry_canonical_only_required).toBe(true);
    expect(c.retry_homoglyph_rejected_required).toBe(true);
    expect(c.retry_loose_opened).toBe(false);
    expect(c.retry_truncated_opened).toBe(false);
    expect(c.retry_mismatch_ignored_opened).toBe(false);
    expect(c.retry_original_preserved_required).toBe(true);
    expect(c.retry_not_secret_required).toBe(true);
    expect(c.retry_zero_width_stripped_required).toBe(true);
    expect(c.retry_whitespace_trimmed_required).toBe(true);
    expect(c.retry_homoglyph_folded_required).toBe(true);
    expect(c.retry_case_sensitive_required).toBe(true);
    expect(c.retry_no_short_circuit_required).toBe(true);
    expect(c.retry_value_mutated_opened).toBe(false);
    expect(c.retry_early_exit_opened).toBe(false);
    expect(c.retry_infinite_opened).toBe(false);
    expect(c.retry_non_retryable_opened).toBe(false);
    expect(c.retry_immediate_storm_opened).toBe(false);
    expect(c.retry_whitespace_allowed_opened).toBe(false);
    expect(c.retry_homoglyph_allowed_opened).toBe(false);
    for (const k of ["retry_form_pinned_required",
      "retry_idempotent_required", "retry_bounded_required", "retry_backoff_required", "retry_jitter_required", "retry_only_retryable_required", "retry_deadline_capped_required", "retry_respect_retry_after_required",
      "retry_full_length_required", "retry_canonical_only_required",
      "retry_homoglyph_rejected_required",
      "retry_original_preserved_required", "retry_not_secret_required",
      "retry_zero_width_stripped_required", "retry_whitespace_trimmed_required", "retry_homoglyph_folded_required", "retry_case_sensitive_required", "retry_no_short_circuit_required"] as const) {
      expect(validateDownloadRetryClaim({ ...c, [k]: false }).ok).toBe(false);
    }
    for (const k of ["retry_loose_opened",
      "retry_truncated_opened", "retry_mismatch_ignored_opened",
      "retry_value_mutated_opened",
      "retry_early_exit_opened", "retry_infinite_opened", "retry_non_retryable_opened", "retry_immediate_storm_opened", "retry_whitespace_allowed_opened", "retry_homoglyph_allowed_opened"] as const) {
      expect(validateDownloadRetryClaim({ ...c, [k]: true }).ok).toBe(false);
    }
    expect(downloadRetrySummary(c)).toContain("形式钉死 NFKC");
    expect(downloadRetrySummary(c)).toContain("零宽须剥离");
    expect(downloadRetrySummary(c)).toContain("首尾空白须修剪");
    expect(downloadRetrySummary(c)).toContain("同形字须拒");
    expect(downloadRetrySummary(c)).toContain("大小写敏感");
    expect(downloadRetrySummary(c)).toContain("重试次数须有上限");
    expect(downloadRetrySummary(c)).toContain("须尊重Retry-After");
    expect(downloadRetrySummary(c)).toContain("只重试可重试错误");
    expect(downloadRetrySummary(c)).toContain("不无限重试");
    expect(downloadRetrySummary(c)).toContain("不重试不可重试错误");
    expect(downloadRetrySummary(c)).toContain("不无退避重试风暴");
    expect(downloadRetrySummary(c)).toContain("全长比对不许短路截断");
    expect(downloadRetrySummary(c)).toContain("只比对规范形式");
    expect(downloadRetrySummary(c)).toContain("重试须幂等");
    expect(downloadRetrySummary(c)).toContain("原值须保留不改写");
        expect(downloadRetrySummary(c)).toContain("不是秘密不能单独鉴权");
    expect(downloadRetrySummary(c)).toContain("不许宽松重试");
  });
});
