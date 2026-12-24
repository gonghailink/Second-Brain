import { describe, expect, it } from "vitest";
import {
  currentDownloadTimingClaim,
  downloadTimingLayout,
  downloadTimingPct,
  downloadTimingSummary,
  planCockpitDownloadTiming,
  validateDownloadTimingClaim,
} from "../../src/lib/cockpit-download-timing-core";

const good = () => structuredClone(currentDownloadTimingClaim());

describe("cockpit-download-timing-core strict validation", () => {
  it("current claim passes, layout and summary labelled not-opened", () => {
    expect(validateDownloadTimingClaim(good()).ok).toBe(true);
    expect(downloadTimingLayout(good())).toEqual(
      [["timing-overview"], ["timing-details"], ["timing-check"]]);
    expect(downloadTimingSummary(good())).toContain("时序总览");
    expect(downloadTimingSummary(good())).toContain("暂无时序记录");
    expect(downloadTimingSummary(good())).toContain("下载时序未开通");
    expect(downloadTimingSummary(good())).toContain("R2加密冷仓至多两份");
    expect(downloadTimingSummary(good())).toContain("真建仓待点头");
    expect(downloadTimingSummary(good())).toContain("判定待补");
    expect(downloadTimingSummary(good())).toContain("时序须全量扫描核查");
    expect(downloadTimingSummary(good())).toContain("不自动时序核查不永久删除");
    expect(downloadTimingSummary(good())).toContain("时序不匹配须阻断");
  });

  it("boundary counts/formats/scopes/columns pass", () => {
    for (const format of ["manual", "scheduled", "point-in-time", "full"]) {
      const c = good(); c.timing_mode = format;
      expect(validateDownloadTimingClaim(c).ok).toBe(true);
    }
    for (const scope of ["brain", "user-data", "team", "system"]) {
      const c = good(); c.timing_scope = scope;
      expect(validateDownloadTimingClaim(c).ok).toBe(true);
    }
    const c = good();
    c.timing_count = 99999;
    c.checked_count = 99999;
    c.pending_count = 0;
    c.file_count = 99999;
    c.max_timing_mb = 1024;
    c.snapshot_retention_days = 3650;
    c.timing_copy_count = 2;
    c.columns = 2;
    c.sections[0].badge_count = 999;
    expect(validateDownloadTimingClaim(c).ok).toBe(true);
    expect(downloadTimingLayout(c)).toEqual(
      [["timing-overview", "timing-details"], ["timing-check"]]);
    expect(downloadTimingSummary(c)).toContain("示例时序记录 99999");
    const lo = good();
    lo.max_timing_mb = 1;
    lo.snapshot_retention_days = 1;
    expect(validateDownloadTimingClaim(lo).ok).toBe(true);
  });

  it("out-of-range / non-integer / non-finite numbers rejected", () => {
    for (const bad of [-1, 100000, 1.5, "10", true, null,
      Number.NaN, Number.POSITIVE_INFINITY]) {
      const c = good(); c.timing_count = bad as never;
      expect(validateDownloadTimingClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 1025, 2.5, "100", false]) {
      const c = good(); c.max_timing_mb = bad as never;
      expect(validateDownloadTimingClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 3651, 1.5, "365", false]) {
      const c = good(); c.snapshot_retention_days = bad as never;
      expect(validateDownloadTimingClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 3, 1.5, "1", null]) {
      const c = good(); c.columns = bad as never;
      expect(validateDownloadTimingClaim(c).ok).toBe(false);
    }
    const format = good(); format.timing_mode = "Markdown";
    expect(validateDownloadTimingClaim(format).ok).toBe(false);
    const scope = good(); scope.timing_scope = "Knowledge";
    expect(validateDownloadTimingClaim(scope).ok).toBe(false);
  });

  it("non-boolean switches, locked active and open fold rejected", () => {
    for (const k of ["enabled", "example_data", "show_example_label",
      "timing_check_required", "encryption_required", "official_bite_required",
      "timing_opened", "timing_available"] as const) {
      const c = good(); c[k] = 1 as never;
      expect(validateDownloadTimingClaim(c).ok).toBe(false);
    }
    const locked = good();
    locked.active_section = "timing-view";
    expect(validateDownloadTimingClaim(locked).defects)
      .toContain("active-section-locked");
    const open = good();
    open.sections[3].locked = false;
    expect(validateDownloadTimingClaim(open).defects)
      .toContain("timing-view-not-locked");
    const unknown = good();
    unknown.active_section = "Cold-Overview";
    expect(validateDownloadTimingClaim(unknown).ok).toBe(false);
    const history = good();
    history.active_section = "timing-check";
    expect(validateDownloadTimingClaim(history).ok).toBe(true);
  });

  it("example/labels/opened/judgment pinned, counts reconcile", () => {
    const real = good(); real.data_source = "real-brain";
    expect(validateDownloadTimingClaim(real).defects)
      .toContain("data-source-not-example");
    const hidden = good(); hidden.show_example_label = false;
    expect(validateDownloadTimingClaim(hidden).defects)
      .toContain("example-label-hidden");
    const noLabels = good(); noLabels.timing_check_required = false;
    expect(validateDownloadTimingClaim(noLabels).defects)
      .toContain("timing-check-not-required");
    const noConfirm = good(); noConfirm.confirmation_required = false;
    expect(validateDownloadTimingClaim(noConfirm).defects)
      .toContain("confirmation-not-required");
    const noEnc = good(); noEnc.encryption_required = false;
    const keyStored = good(); keyStored.timing_full_scan_required = false;
    expect(validateDownloadTimingClaim(keyStored).defects).toContain("timing-timing-not-required");
    const mismatchBlocks = good(); mismatchBlocks.timing_mismatch_blocks_required = false;
    expect(validateDownloadTimingClaim(mismatchBlocks).defects).toContain("timing-mismatch-not-blocking");
    const plain = good(); plain.auto_timing_opened = true;
    expect(validateDownloadTimingClaim(plain).defects).toContain("auto-timing-opened");
    expect(validateDownloadTimingClaim(noEnc).defects)
      .toContain("encryption-not-required");
    const noBite = good(); noBite.official_bite_required = false;
    expect(validateDownloadTimingClaim(noBite).defects)
      .toContain("official-bite-not-required");
    const judged = good(); judged.judgment = "pass";
    expect(validateDownloadTimingClaim(judged).defects)
      .toContain("judgment-not-pending");
    const opened = good(); opened.timing_opened = true;
    expect(validateDownloadTimingClaim(opened).defects)
      .toContain("timing-claimed-opened");
    const upload = good(); upload.timing_available = true;
    expect(validateDownloadTimingClaim(upload).defects)
      .toContain("timing-claimed-available");
    const mismatch = good();
    mismatch.timing_count = 10;
    mismatch.checked_count = 3;
    mismatch.pending_count = 3;
    mismatch.file_count = 3;
    expect(validateDownloadTimingClaim(mismatch).defects)
      .toContain("checked-plus-pending-mismatch");
    const excessFiles = good();
    excessFiles.timing_count = 1; excessFiles.pending_count = 1;
    excessFiles.file_count = 1;
    expect(validateDownloadTimingClaim(excessFiles).defects)
      .toContain("files-exceed-checked");
    const noFiles = good();
    noFiles.timing_count = 2; noFiles.checked_count = 2;
    expect(validateDownloadTimingClaim(noFiles).defects)
      .toContain("checked-without-files");
    const off = good();
    off.enabled = false;
    off.timing_count = 1; off.pending_count = 1;
    expect(validateDownloadTimingClaim(off).ok).toBe(false);
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    for (const [k, v] of [["facade_ready", true], ["accepted", true],
      ["purchasable", true], ["price", 0], ["price", 9.9]] as const) {
      const c = good(); c[k] = v as never;
      expect(validateDownloadTimingClaim(c).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys rejected", () => {
    const missing = good() as unknown as Record<string, unknown>;
    delete missing.timing_count;
    expect(validateDownloadTimingClaim(missing).ok).toBe(false);
    const extra = { ...good(), extra_key: 1 };
    expect(validateDownloadTimingClaim(extra).ok).toBe(false);
    const homo = { ...good(), ["аccepted"]: false };
    expect(validateDownloadTimingClaim(homo).ok).toBe(false);
    const homoT = { ...good(), ["confіrm_count"]: 0 };
    expect(validateDownloadTimingClaim(homoT).ok).toBe(false);
    const homoD = { ...good(), ["ԁownload_timing_opened"]: false };
    expect(validateDownloadTimingClaim(homoD).ok).toBe(false);
    const zw = { ...good(), ["timing_count​"]: 0 };
    expect(validateDownloadTimingClaim(zw).ok).toBe(false);
    const fw = { ...good(), ["ｓnapshot_count"]: 0 };
    expect(validateDownloadTimingClaim(fw).ok).toBe(false);
    const sym = { ...good(), [Symbol("x")]: 1 };
    expect(validateDownloadTimingClaim(sym).ok).toBe(false);
    const entryBad = good();
    (entryBad.sections[0] as unknown as Record<string, unknown>)["lоcked"] = false;
    expect(validateDownloadTimingClaim(entryBad).ok).toBe(false);
  });

  it("section order/labels/count pinned", () => {
    const swapped = good();
    [swapped.sections[0], swapped.sections[1]] =
      [swapped.sections[1], swapped.sections[0]];
    expect(validateDownloadTimingClaim(swapped).ok).toBe(false);
    const relabel = good();
    relabel.sections[2].label_zh = "记录";
    expect(validateDownloadTimingClaim(relabel).ok).toBe(false);
    const short = good();
    short.sections = short.sections.slice(0, 3);
    expect(validateDownloadTimingClaim(short).ok).toBe(false);
  });

  it("non-object fail-closed, disabled empty layout/summary", () => {
    for (const bad of [null, 42, "x", [], true]) {
      expect(validateDownloadTimingClaim(bad).ok).toBe(false);
    }
    const off = good(); off.enabled = false;
    expect(validateDownloadTimingClaim(off).ok).toBe(true);
    expect(downloadTimingLayout(off)).toEqual([]);
    expect(downloadTimingSummary(off)).toBe("");
    expect(downloadTimingLayout(null)).toEqual([]);
    expect(downloadTimingSummary("x")).toBe("");
  });

  it("plan strict opts, pending recomputed, reducedMotion", () => {
    const p = planCockpitDownloadTiming({
      foldCount: 25, checkedCount: 10, fileCount: 10,
      foldMode: "point-in-time", foldScope: "user-data", snapshotRetentionDays: 900, columns: 2,
    });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.claim.pending_count).toBe(15);
      expect(p.summary_zh).toContain("待处理 15");
      expect(p.summary_zh).toContain("下载时序未开通");
      expect(p.price).toBeNull();
      expect(p.purchasable).toBe(false);
    }
    expect(planCockpitDownloadTiming(
      { foldCount: 2, checkedCount: 5, fileCount: 5 }).ok)
      .toBe(false);
    expect(planCockpitDownloadTiming(
      { foldCount: 5, checkedCount: 5 }).ok).toBe(false);
    expect(planCockpitDownloadTiming(
      { foldCount: 5, fileCount: 1 }).ok).toBe(false);
    expect(planCockpitDownloadTiming(
      { bogus: 1 } as never).ok).toBe(false);
    expect(planCockpitDownloadTiming(
      { reducedMotion: 1 } as never).ok).toBe(false);
    const still = planCockpitDownloadTiming(
      { foldCount: 10, checkedCount: 10, fileCount: 10,
        reducedMotion: true });
    expect(still.ok).toBe(true);
    if (still.ok) {
      expect(still.layout).toEqual([]);
      expect(still.claim.timing_count).toBe(0);
      expect(still.claim.file_count).toBe(0);
    }
  });
  it("lifecycle pins: source checked, point copies<=2, no future point, 30d recovery", () => {
    for (const k of ["immutable_purchased", "delete_source_after_timing", "overwrite_existing"] as const) {
      const c = good(); c[k] = true;
      expect(validateDownloadTimingClaim(c).ok).toBe(false);
    }
    for (const k of ["source_retained", "export_offered",
      "configurable", "encryption_required", "timing_full_scan_required", "timing_mismatch_blocks_required"] as const) {
      const c = good(); c[k] = false;
      expect(validateDownloadTimingClaim(c).ok).toBe(false);
    }
    const excess = good(); excess.timing_copy_count = 3;
    expect(validateDownloadTimingClaim(excess).ok).toBe(false);
    const noChecksumed = good(); noChecksumed.timing_copy_count = 1;
    expect(validateDownloadTimingClaim(noChecksumed).defects)
      .toContain("timing-copy-without-checked");
    const rec = good(); rec.recovery_window_days = 29;
    expect(validateDownloadTimingClaim(rec).ok).toBe(false);
    const tg = good(); tg.storage_provider = "telegram";
    expect(validateDownloadTimingClaim(tg).defects)
      .toContain("storage-provider-not-cloudflare-r2");
    const gh = good(); gh.storage_provider = "github";
    expect(validateDownloadTimingClaim(gh).ok).toBe(false);
    const wh = good(); wh.warehouse_created = true;
    expect(validateDownloadTimingClaim(wh).defects)
      .toContain("warehouse-claimed-created");
    const nod = good(); nod.real_creation_requires_james_nod = false;
    expect(validateDownloadTimingClaim(nod).defects)
      .toContain("real-creation-nod-not-pinned");
    expect(planCockpitDownloadTiming(
      { foldCount: 2, checkedCount: 2, fileCount: 2, foldCopyCount: 2 }).ok).toBe(true);
    expect(planCockpitDownloadTiming(
      { foldCopyCount: 3 }).ok).toBe(false);
    const future = good(); future.future_point_allowed = true;
    expect(validateDownloadTimingClaim(future).defects)
      .toContain("future-point-claimed-allowed");
    const noPoint = good(); noPoint.point_in_time_required = false;
    expect(validateDownloadTimingClaim(noPoint).defects)
      .toContain("point-in-time-not-required");
    const old = good(); old.timing_age_days = 366;
    expect(validateDownloadTimingClaim(old).defects)
      .toContain("point-older-than-retention");
    const neg = good(); neg.timing_age_days = -1;
    expect(validateDownloadTimingClaim(neg).ok).toBe(false);
    expect(planCockpitDownloadTiming({ foldAgeDays: 30 }).ok).toBe(true);
    expect(planCockpitDownloadTiming({ foldAgeDays: 9999 }).ok).toBe(false);
  });

  it("fold pct: null without records, exact percent otherwise", () => {
    expect(downloadTimingPct(good())).toBeNull();
    const c = good();
    c.timing_count = 4; c.checked_count = 1; c.pending_count = 3;
    c.file_count = 1;
    expect(validateDownloadTimingClaim(c).ok).toBe(true);
    expect(downloadTimingPct(c)).toBe(25);
    const bad = good(); bad.timing_count = 2;
    expect(downloadTimingPct(bad)).toBeNull();
    expect(downloadTimingPct(null)).toBeNull();
  });

  it("timing-specific pins: normalization/single/idempotent/comparison, loose/alternate rejected", () => {
    const c = currentDownloadTimingClaim();
    expect(c.timing_form_pinned_required).toBe(true);
    expect(c.timing_idempotent_required).toBe(true);
    expect(c.timing_constant_time_required).toBe(true);
    expect(c.timing_equal_work_required).toBe(true);
    expect(c.timing_dummy_compare_required).toBe(true);
    expect(c.timing_branchless_required).toBe(true);
    expect(c.timing_length_independent_required).toBe(true);
    expect(c.timing_no_position_leak_required).toBe(true);
    expect(c.timing_full_length_required).toBe(true);
    expect(c.timing_canonical_only_required).toBe(true);
    expect(c.timing_homoglyph_rejected_required).toBe(true);
    expect(c.timing_loose_opened).toBe(false);
    expect(c.timing_truncated_opened).toBe(false);
    expect(c.timing_mismatch_ignored_opened).toBe(false);
    expect(c.timing_original_preserved_required).toBe(true);
    expect(c.timing_not_secret_required).toBe(true);
    expect(c.timing_zero_width_stripped_required).toBe(true);
    expect(c.timing_whitespace_trimmed_required).toBe(true);
    expect(c.timing_homoglyph_folded_required).toBe(true);
    expect(c.timing_case_sensitive_required).toBe(true);
    expect(c.timing_no_short_circuit_required).toBe(true);
    expect(c.timing_value_mutated_opened).toBe(false);
    expect(c.timing_early_exit_opened).toBe(false);
    expect(c.timing_leak_opened).toBe(false);
    expect(c.timing_position_leak_opened).toBe(false);
    expect(c.timing_secret_branch_opened).toBe(false);
    expect(c.timing_whitespace_allowed_opened).toBe(false);
    expect(c.timing_homoglyph_allowed_opened).toBe(false);
    for (const k of ["timing_form_pinned_required",
      "timing_idempotent_required", "timing_constant_time_required", "timing_equal_work_required", "timing_dummy_compare_required", "timing_branchless_required", "timing_length_independent_required", "timing_no_position_leak_required",
      "timing_full_length_required", "timing_canonical_only_required",
      "timing_homoglyph_rejected_required",
      "timing_original_preserved_required", "timing_not_secret_required",
      "timing_zero_width_stripped_required", "timing_whitespace_trimmed_required", "timing_homoglyph_folded_required", "timing_case_sensitive_required", "timing_no_short_circuit_required"] as const) {
      expect(validateDownloadTimingClaim({ ...c, [k]: false }).ok).toBe(false);
    }
    for (const k of ["timing_loose_opened",
      "timing_truncated_opened", "timing_mismatch_ignored_opened",
      "timing_value_mutated_opened",
      "timing_early_exit_opened", "timing_leak_opened", "timing_position_leak_opened", "timing_secret_branch_opened", "timing_whitespace_allowed_opened", "timing_homoglyph_allowed_opened"] as const) {
      expect(validateDownloadTimingClaim({ ...c, [k]: true }).ok).toBe(false);
    }
    expect(downloadTimingSummary(c)).toContain("形式钉死 NFKC");
    expect(downloadTimingSummary(c)).toContain("零宽须剥离");
    expect(downloadTimingSummary(c)).toContain("首尾空白须修剪");
    expect(downloadTimingSummary(c)).toContain("同形字须拒");
    expect(downloadTimingSummary(c)).toContain("大小写敏感");
    expect(downloadTimingSummary(c)).toContain("恒定时间防时序泄漏");
    expect(downloadTimingSummary(c)).toContain("无论匹配位置工作量恒等");
    expect(downloadTimingSummary(c)).toContain("缺失也须哑比对");
    expect(downloadTimingSummary(c)).toContain("无秘密相关分支");
    expect(downloadTimingSummary(c)).toContain("耗时不随匹配长度变");
    expect(downloadTimingSummary(c)).toContain("不许位置泄漏");
    expect(downloadTimingSummary(c)).toContain("全长比对不许短路截断");
    expect(downloadTimingSummary(c)).toContain("只比对规范形式");
    expect(downloadTimingSummary(c)).toContain("时序须幂等");
    expect(downloadTimingSummary(c)).toContain("原值须保留不改写");
        expect(downloadTimingSummary(c)).toContain("不是秘密不能单独鉴权");
    expect(downloadTimingSummary(c)).toContain("不许宽松时序");
  });
});
