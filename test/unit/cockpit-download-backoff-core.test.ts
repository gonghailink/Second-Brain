import { describe, expect, it } from "vitest";
import {
  currentDownloadBackoffClaim,
  downloadBackoffLayout,
  downloadBackoffPct,
  downloadBackoffSummary,
  planCockpitDownloadBackoff,
  validateDownloadBackoffClaim,
} from "../../src/lib/cockpit-download-backoff-core";

const good = () => structuredClone(currentDownloadBackoffClaim());

describe("cockpit-download-backoff-core strict validation", () => {
  it("current claim passes, layout and summary labelled not-opened", () => {
    expect(validateDownloadBackoffClaim(good()).ok).toBe(true);
    expect(downloadBackoffLayout(good())).toEqual(
      [["backoff-overview"], ["backoff-details"], ["backoff-check"]]);
    expect(downloadBackoffSummary(good())).toContain("退避总览");
    expect(downloadBackoffSummary(good())).toContain("暂无退避记录");
    expect(downloadBackoffSummary(good())).toContain("下载退避未开通");
    expect(downloadBackoffSummary(good())).toContain("R2加密冷仓至多两份");
    expect(downloadBackoffSummary(good())).toContain("真建仓待点头");
    expect(downloadBackoffSummary(good())).toContain("判定待补");
    expect(downloadBackoffSummary(good())).toContain("退避须全量扫描核查");
    expect(downloadBackoffSummary(good())).toContain("不自动退避核查不永久删除");
    expect(downloadBackoffSummary(good())).toContain("退避不匹配须阻断");
  });

  it("boundary counts/formats/scopes/columns pass", () => {
    for (const format of ["manual", "scheduled", "point-in-time", "full"]) {
      const c = good(); c.backoff_mode = format;
      expect(validateDownloadBackoffClaim(c).ok).toBe(true);
    }
    for (const scope of ["brain", "user-data", "team", "system"]) {
      const c = good(); c.backoff_scope = scope;
      expect(validateDownloadBackoffClaim(c).ok).toBe(true);
    }
    const c = good();
    c.backoff_count = 99999;
    c.checked_count = 99999;
    c.pending_count = 0;
    c.file_count = 99999;
    c.max_backoff_mb = 1024;
    c.snapshot_retention_days = 3650;
    c.backoff_copy_count = 2;
    c.columns = 2;
    c.sections[0].badge_count = 999;
    expect(validateDownloadBackoffClaim(c).ok).toBe(true);
    expect(downloadBackoffLayout(c)).toEqual(
      [["backoff-overview", "backoff-details"], ["backoff-check"]]);
    expect(downloadBackoffSummary(c)).toContain("示例退避记录 99999");
    const lo = good();
    lo.max_backoff_mb = 1;
    lo.snapshot_retention_days = 1;
    expect(validateDownloadBackoffClaim(lo).ok).toBe(true);
  });

  it("out-of-range / non-integer / non-finite numbers rejected", () => {
    for (const bad of [-1, 100000, 1.5, "10", true, null,
      Number.NaN, Number.POSITIVE_INFINITY]) {
      const c = good(); c.backoff_count = bad as never;
      expect(validateDownloadBackoffClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 1025, 2.5, "100", false]) {
      const c = good(); c.max_backoff_mb = bad as never;
      expect(validateDownloadBackoffClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 3651, 1.5, "365", false]) {
      const c = good(); c.snapshot_retention_days = bad as never;
      expect(validateDownloadBackoffClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 3, 1.5, "1", null]) {
      const c = good(); c.columns = bad as never;
      expect(validateDownloadBackoffClaim(c).ok).toBe(false);
    }
    const format = good(); format.backoff_mode = "Markdown";
    expect(validateDownloadBackoffClaim(format).ok).toBe(false);
    const scope = good(); scope.backoff_scope = "Knowledge";
    expect(validateDownloadBackoffClaim(scope).ok).toBe(false);
  });

  it("non-boolean switches, locked active and open fold rejected", () => {
    for (const k of ["enabled", "example_data", "show_example_label",
      "backoff_check_required", "encryption_required", "official_bite_required",
      "backoff_opened", "backoff_available"] as const) {
      const c = good(); c[k] = 1 as never;
      expect(validateDownloadBackoffClaim(c).ok).toBe(false);
    }
    const locked = good();
    locked.active_section = "backoff-view";
    expect(validateDownloadBackoffClaim(locked).defects)
      .toContain("active-section-locked");
    const open = good();
    open.sections[3].locked = false;
    expect(validateDownloadBackoffClaim(open).defects)
      .toContain("backoff-view-not-locked");
    const unknown = good();
    unknown.active_section = "Cold-Overview";
    expect(validateDownloadBackoffClaim(unknown).ok).toBe(false);
    const history = good();
    history.active_section = "backoff-check";
    expect(validateDownloadBackoffClaim(history).ok).toBe(true);
  });

  it("example/labels/opened/judgment pinned, counts reconcile", () => {
    const real = good(); real.data_source = "real-brain";
    expect(validateDownloadBackoffClaim(real).defects)
      .toContain("data-source-not-example");
    const hidden = good(); hidden.show_example_label = false;
    expect(validateDownloadBackoffClaim(hidden).defects)
      .toContain("example-label-hidden");
    const noLabels = good(); noLabels.backoff_check_required = false;
    expect(validateDownloadBackoffClaim(noLabels).defects)
      .toContain("backoff-check-not-required");
    const noConfirm = good(); noConfirm.confirmation_required = false;
    expect(validateDownloadBackoffClaim(noConfirm).defects)
      .toContain("confirmation-not-required");
    const noEnc = good(); noEnc.encryption_required = false;
    const keyStored = good(); keyStored.backoff_full_scan_required = false;
    expect(validateDownloadBackoffClaim(keyStored).defects).toContain("backoff-full-scan-not-required");
    const mismatchBlocks = good(); mismatchBlocks.backoff_mismatch_blocks_required = false;
    expect(validateDownloadBackoffClaim(mismatchBlocks).defects).toContain("backoff-mismatch-not-blocking");
    const plain = good(); plain.auto_backoff_opened = true;
    expect(validateDownloadBackoffClaim(plain).defects).toContain("auto-backoff-opened");
    expect(validateDownloadBackoffClaim(noEnc).defects)
      .toContain("encryption-not-required");
    const noBite = good(); noBite.official_bite_required = false;
    expect(validateDownloadBackoffClaim(noBite).defects)
      .toContain("official-bite-not-required");
    const judged = good(); judged.judgment = "pass";
    expect(validateDownloadBackoffClaim(judged).defects)
      .toContain("judgment-not-pending");
    const opened = good(); opened.backoff_opened = true;
    expect(validateDownloadBackoffClaim(opened).defects)
      .toContain("backoff-claimed-opened");
    const upload = good(); upload.backoff_available = true;
    expect(validateDownloadBackoffClaim(upload).defects)
      .toContain("backoff-claimed-available");
    const mismatch = good();
    mismatch.backoff_count = 10;
    mismatch.checked_count = 3;
    mismatch.pending_count = 3;
    mismatch.file_count = 3;
    expect(validateDownloadBackoffClaim(mismatch).defects)
      .toContain("checked-plus-pending-mismatch");
    const excessFiles = good();
    excessFiles.backoff_count = 1; excessFiles.pending_count = 1;
    excessFiles.file_count = 1;
    expect(validateDownloadBackoffClaim(excessFiles).defects)
      .toContain("files-exceed-checked");
    const noFiles = good();
    noFiles.backoff_count = 2; noFiles.checked_count = 2;
    expect(validateDownloadBackoffClaim(noFiles).defects)
      .toContain("checked-without-files");
    const off = good();
    off.enabled = false;
    off.backoff_count = 1; off.pending_count = 1;
    expect(validateDownloadBackoffClaim(off).ok).toBe(false);
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    for (const [k, v] of [["facade_ready", true], ["accepted", true],
      ["purchasable", true], ["price", 0], ["price", 9.9]] as const) {
      const c = good(); c[k] = v as never;
      expect(validateDownloadBackoffClaim(c).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys rejected", () => {
    const missing = good() as unknown as Record<string, unknown>;
    delete missing.backoff_count;
    expect(validateDownloadBackoffClaim(missing).ok).toBe(false);
    const extra = { ...good(), extra_key: 1 };
    expect(validateDownloadBackoffClaim(extra).ok).toBe(false);
    const homo = { ...good(), ["аccepted"]: false };
    expect(validateDownloadBackoffClaim(homo).ok).toBe(false);
    const homoT = { ...good(), ["confіrm_count"]: 0 };
    expect(validateDownloadBackoffClaim(homoT).ok).toBe(false);
    const homoD = { ...good(), ["ԁownload_backoff_opened"]: false };
    expect(validateDownloadBackoffClaim(homoD).ok).toBe(false);
    const zw = { ...good(), ["backoff_count​"]: 0 };
    expect(validateDownloadBackoffClaim(zw).ok).toBe(false);
    const fw = { ...good(), ["ｓnapshot_count"]: 0 };
    expect(validateDownloadBackoffClaim(fw).ok).toBe(false);
    const sym = { ...good(), [Symbol("x")]: 1 };
    expect(validateDownloadBackoffClaim(sym).ok).toBe(false);
    const entryBad = good();
    (entryBad.sections[0] as unknown as Record<string, unknown>)["lоcked"] = false;
    expect(validateDownloadBackoffClaim(entryBad).ok).toBe(false);
  });

  it("section order/labels/count pinned", () => {
    const swapped = good();
    [swapped.sections[0], swapped.sections[1]] =
      [swapped.sections[1], swapped.sections[0]];
    expect(validateDownloadBackoffClaim(swapped).ok).toBe(false);
    const relabel = good();
    relabel.sections[2].label_zh = "记录";
    expect(validateDownloadBackoffClaim(relabel).ok).toBe(false);
    const short = good();
    short.sections = short.sections.slice(0, 3);
    expect(validateDownloadBackoffClaim(short).ok).toBe(false);
  });

  it("non-object fail-closed, disabled empty layout/summary", () => {
    for (const bad of [null, 42, "x", [], true]) {
      expect(validateDownloadBackoffClaim(bad).ok).toBe(false);
    }
    const off = good(); off.enabled = false;
    expect(validateDownloadBackoffClaim(off).ok).toBe(true);
    expect(downloadBackoffLayout(off)).toEqual([]);
    expect(downloadBackoffSummary(off)).toBe("");
    expect(downloadBackoffLayout(null)).toEqual([]);
    expect(downloadBackoffSummary("x")).toBe("");
  });

  it("plan strict opts, pending recomputed, reducedMotion", () => {
    const p = planCockpitDownloadBackoff({
      foldCount: 25, checkedCount: 10, fileCount: 10,
      foldMode: "point-in-time", foldScope: "user-data", snapshotRetentionDays: 900, columns: 2,
    });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.claim.pending_count).toBe(15);
      expect(p.summary_zh).toContain("待处理 15");
      expect(p.summary_zh).toContain("下载退避未开通");
      expect(p.price).toBeNull();
      expect(p.purchasable).toBe(false);
    }
    expect(planCockpitDownloadBackoff(
      { foldCount: 2, checkedCount: 5, fileCount: 5 }).ok)
      .toBe(false);
    expect(planCockpitDownloadBackoff(
      { foldCount: 5, checkedCount: 5 }).ok).toBe(false);
    expect(planCockpitDownloadBackoff(
      { foldCount: 5, fileCount: 1 }).ok).toBe(false);
    expect(planCockpitDownloadBackoff(
      { bogus: 1 } as never).ok).toBe(false);
    expect(planCockpitDownloadBackoff(
      { reducedMotion: 1 } as never).ok).toBe(false);
    const still = planCockpitDownloadBackoff(
      { foldCount: 10, checkedCount: 10, fileCount: 10,
        reducedMotion: true });
    expect(still.ok).toBe(true);
    if (still.ok) {
      expect(still.layout).toEqual([]);
      expect(still.claim.backoff_count).toBe(0);
      expect(still.claim.file_count).toBe(0);
    }
  });
  it("lifecycle pins: source checked, point copies<=2, no future point, 30d recovery", () => {
    for (const k of ["immutable_purchased", "delete_source_after_backoff", "overwrite_existing"] as const) {
      const c = good(); c[k] = true;
      expect(validateDownloadBackoffClaim(c).ok).toBe(false);
    }
    for (const k of ["source_retained", "export_offered",
      "configurable", "encryption_required", "backoff_full_scan_required", "backoff_mismatch_blocks_required"] as const) {
      const c = good(); c[k] = false;
      expect(validateDownloadBackoffClaim(c).ok).toBe(false);
    }
    const excess = good(); excess.backoff_copy_count = 3;
    expect(validateDownloadBackoffClaim(excess).ok).toBe(false);
    const noChecksumed = good(); noChecksumed.backoff_copy_count = 1;
    expect(validateDownloadBackoffClaim(noChecksumed).defects)
      .toContain("backoff-copy-without-checked");
    const rec = good(); rec.recovery_window_days = 29;
    expect(validateDownloadBackoffClaim(rec).ok).toBe(false);
    const tg = good(); tg.storage_provider = "telegram";
    expect(validateDownloadBackoffClaim(tg).defects)
      .toContain("storage-provider-not-cloudflare-r2");
    const gh = good(); gh.storage_provider = "github";
    expect(validateDownloadBackoffClaim(gh).ok).toBe(false);
    const wh = good(); wh.warehouse_created = true;
    expect(validateDownloadBackoffClaim(wh).defects)
      .toContain("warehouse-claimed-created");
    const nod = good(); nod.real_creation_requires_james_nod = false;
    expect(validateDownloadBackoffClaim(nod).defects)
      .toContain("real-creation-nod-not-pinned");
    expect(planCockpitDownloadBackoff(
      { foldCount: 2, checkedCount: 2, fileCount: 2, foldCopyCount: 2 }).ok).toBe(true);
    expect(planCockpitDownloadBackoff(
      { foldCopyCount: 3 }).ok).toBe(false);
    const future = good(); future.future_point_allowed = true;
    expect(validateDownloadBackoffClaim(future).defects)
      .toContain("future-point-claimed-allowed");
    const noPoint = good(); noPoint.point_in_time_required = false;
    expect(validateDownloadBackoffClaim(noPoint).defects)
      .toContain("point-in-time-not-required");
    const old = good(); old.backoff_age_days = 366;
    expect(validateDownloadBackoffClaim(old).defects)
      .toContain("point-older-than-retention");
    const neg = good(); neg.backoff_age_days = -1;
    expect(validateDownloadBackoffClaim(neg).ok).toBe(false);
    expect(planCockpitDownloadBackoff({ foldAgeDays: 30 }).ok).toBe(true);
    expect(planCockpitDownloadBackoff({ foldAgeDays: 9999 }).ok).toBe(false);
  });

  it("fold pct: null without records, exact percent otherwise", () => {
    expect(downloadBackoffPct(good())).toBeNull();
    const c = good();
    c.backoff_count = 4; c.checked_count = 1; c.pending_count = 3;
    c.file_count = 1;
    expect(validateDownloadBackoffClaim(c).ok).toBe(true);
    expect(downloadBackoffPct(c)).toBe(25);
    const bad = good(); bad.backoff_count = 2;
    expect(downloadBackoffPct(bad)).toBeNull();
    expect(downloadBackoffPct(null)).toBeNull();
  });

  it("backoff-specific pins: exponential/base/cap/multiplier/full-jitter/retry-after/monotonic, fixed/immediate/unbounded/no-jitter rejected", () => {
    const c = currentDownloadBackoffClaim();
    expect(c.backoff_form_pinned_required).toBe(true);
    expect(c.backoff_exponential_required).toBe(true);
    expect(c.backoff_base_delay_pinned_required).toBe(true);
    expect(c.backoff_max_delay_capped_required).toBe(true);
    expect(c.backoff_multiplier_pinned_required).toBe(true);
    expect(c.backoff_full_jitter_required).toBe(true);
    expect(c.backoff_monotonic_required).toBe(true);
    expect(c.backoff_respect_retry_after_required).toBe(true);
    expect(c.backoff_full_length_required).toBe(true);
    expect(c.backoff_canonical_only_required).toBe(true);
    expect(c.backoff_homoglyph_rejected_required).toBe(true);
    expect(c.backoff_loose_opened).toBe(false);
    expect(c.backoff_truncated_opened).toBe(false);
    expect(c.backoff_mismatch_ignored_opened).toBe(false);
    expect(c.backoff_original_preserved_required).toBe(true);
    expect(c.backoff_not_secret_required).toBe(true);
    expect(c.backoff_zero_width_stripped_required).toBe(true);
    expect(c.backoff_whitespace_trimmed_required).toBe(true);
    expect(c.backoff_homoglyph_folded_required).toBe(true);
    expect(c.backoff_case_sensitive_required).toBe(true);
    expect(c.backoff_no_short_circuit_required).toBe(true);
    expect(c.backoff_value_mutated_opened).toBe(false);
    expect(c.backoff_early_exit_opened).toBe(false);
    expect(c.backoff_fixed_interval_opened).toBe(false);
    expect(c.backoff_immediate_opened).toBe(false);
    expect(c.backoff_unbounded_delay_opened).toBe(false);
    expect(c.backoff_no_jitter_opened).toBe(false);
    expect(c.backoff_whitespace_allowed_opened).toBe(false);
    expect(c.backoff_homoglyph_allowed_opened).toBe(false);
    for (const k of ["backoff_form_pinned_required",
      "backoff_exponential_required", "backoff_base_delay_pinned_required", "backoff_max_delay_capped_required", "backoff_multiplier_pinned_required", "backoff_full_jitter_required", "backoff_monotonic_required", "backoff_respect_retry_after_required",
      "backoff_full_length_required", "backoff_canonical_only_required",
      "backoff_homoglyph_rejected_required",
      "backoff_original_preserved_required", "backoff_not_secret_required",
      "backoff_zero_width_stripped_required", "backoff_whitespace_trimmed_required", "backoff_homoglyph_folded_required", "backoff_case_sensitive_required", "backoff_no_short_circuit_required"] as const) {
      expect(validateDownloadBackoffClaim({ ...c, [k]: false }).ok).toBe(false);
    }
    for (const k of ["backoff_loose_opened",
      "backoff_truncated_opened", "backoff_mismatch_ignored_opened",
      "backoff_value_mutated_opened",
      "backoff_early_exit_opened", "backoff_fixed_interval_opened", "backoff_immediate_opened", "backoff_unbounded_delay_opened", "backoff_no_jitter_opened", "backoff_whitespace_allowed_opened", "backoff_homoglyph_allowed_opened"] as const) {
      expect(validateDownloadBackoffClaim({ ...c, [k]: true }).ok).toBe(false);
    }
    expect(downloadBackoffSummary(c)).toContain("形式钉死 NFKC");
    expect(downloadBackoffSummary(c)).toContain("零宽须剥离");
    expect(downloadBackoffSummary(c)).toContain("首尾空白须修剪");
    expect(downloadBackoffSummary(c)).toContain("同形字须拒");
    expect(downloadBackoffSummary(c)).toContain("大小写敏感");
    expect(downloadBackoffSummary(c)).toContain("退避须指数增长");
    expect(downloadBackoffSummary(c)).toContain("须尊重Retry-After");
    expect(downloadBackoffSummary(c)).toContain("基延迟须钉死");
    expect(downloadBackoffSummary(c)).toContain("最大延迟须封顶");
    expect(downloadBackoffSummary(c)).toContain("倍率须钉死");
    expect(downloadBackoffSummary(c)).toContain("延迟单调不减");
    expect(downloadBackoffSummary(c)).toContain("全长比对不许短路截断");
    expect(downloadBackoffSummary(c)).toContain("只比对规范形式");
    expect(downloadBackoffSummary(c)).toContain("须全抖动");
    expect(downloadBackoffSummary(c)).toContain("不固定间隔");
    expect(downloadBackoffSummary(c)).toContain("不立即重试");
    expect(downloadBackoffSummary(c)).toContain("不无上限延迟");
    expect(downloadBackoffSummary(c)).toContain("不无抖动");
    expect(downloadBackoffSummary(c)).toContain("原值须保留不改写");
        expect(downloadBackoffSummary(c)).toContain("不是秘密不能单独鉴权");
    expect(downloadBackoffSummary(c)).toContain("不许宽松退避");
  });
});
