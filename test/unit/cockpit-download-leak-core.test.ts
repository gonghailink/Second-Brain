import { describe, expect, it } from "vitest";
import {
  currentDownloadLeakClaim,
  downloadLeakLayout,
  downloadLeakPct,
  downloadLeakSummary,
  planCockpitDownloadLeak,
  validateDownloadLeakClaim,
} from "../../src/lib/cockpit-download-leak-core";

const good = () => structuredClone(currentDownloadLeakClaim());

describe("cockpit-download-leak-core strict validation", () => {
  it("current claim passes, layout and summary labelled not-opened", () => {
    expect(validateDownloadLeakClaim(good()).ok).toBe(true);
    expect(downloadLeakLayout(good())).toEqual(
      [["leak-overview"], ["leak-details"], ["leak-check"]]);
    expect(downloadLeakSummary(good())).toContain("防泄漏总览");
    expect(downloadLeakSummary(good())).toContain("暂无防泄漏记录");
    expect(downloadLeakSummary(good())).toContain("下载防泄漏未开通");
    expect(downloadLeakSummary(good())).toContain("R2加密冷仓至多两份");
    expect(downloadLeakSummary(good())).toContain("真建仓待点头");
    expect(downloadLeakSummary(good())).toContain("判定待补");
    expect(downloadLeakSummary(good())).toContain("防泄漏须全量扫描核查");
    expect(downloadLeakSummary(good())).toContain("不自动防泄漏核查不永久删除");
    expect(downloadLeakSummary(good())).toContain("防泄漏不匹配须阻断");
  });

  it("boundary counts/formats/scopes/columns pass", () => {
    for (const format of ["manual", "scheduled", "point-in-time", "full"]) {
      const c = good(); c.leak_mode = format;
      expect(validateDownloadLeakClaim(c).ok).toBe(true);
    }
    for (const scope of ["brain", "user-data", "team", "system"]) {
      const c = good(); c.leak_scope = scope;
      expect(validateDownloadLeakClaim(c).ok).toBe(true);
    }
    const c = good();
    c.leak_count = 99999;
    c.checked_count = 99999;
    c.pending_count = 0;
    c.file_count = 99999;
    c.max_leak_mb = 1024;
    c.snapshot_retention_days = 3650;
    c.leak_copy_count = 2;
    c.columns = 2;
    c.sections[0].badge_count = 999;
    expect(validateDownloadLeakClaim(c).ok).toBe(true);
    expect(downloadLeakLayout(c)).toEqual(
      [["leak-overview", "leak-details"], ["leak-check"]]);
    expect(downloadLeakSummary(c)).toContain("示例防泄漏记录 99999");
    const lo = good();
    lo.max_leak_mb = 1;
    lo.snapshot_retention_days = 1;
    expect(validateDownloadLeakClaim(lo).ok).toBe(true);
  });

  it("out-of-range / non-integer / non-finite numbers rejected", () => {
    for (const bad of [-1, 100000, 1.5, "10", true, null,
      Number.NaN, Number.POSITIVE_INFINITY]) {
      const c = good(); c.leak_count = bad as never;
      expect(validateDownloadLeakClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 1025, 2.5, "100", false]) {
      const c = good(); c.max_leak_mb = bad as never;
      expect(validateDownloadLeakClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 3651, 1.5, "365", false]) {
      const c = good(); c.snapshot_retention_days = bad as never;
      expect(validateDownloadLeakClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 3, 1.5, "1", null]) {
      const c = good(); c.columns = bad as never;
      expect(validateDownloadLeakClaim(c).ok).toBe(false);
    }
    const format = good(); format.leak_mode = "Markdown";
    expect(validateDownloadLeakClaim(format).ok).toBe(false);
    const scope = good(); scope.leak_scope = "Knowledge";
    expect(validateDownloadLeakClaim(scope).ok).toBe(false);
  });

  it("non-boolean switches, locked active and open fold rejected", () => {
    for (const k of ["enabled", "example_data", "show_example_label",
      "leak_check_required", "encryption_required", "official_bite_required",
      "leak_opened", "leak_available"] as const) {
      const c = good(); c[k] = 1 as never;
      expect(validateDownloadLeakClaim(c).ok).toBe(false);
    }
    const locked = good();
    locked.active_section = "leak-view";
    expect(validateDownloadLeakClaim(locked).defects)
      .toContain("active-section-locked");
    const open = good();
    open.sections[3].locked = false;
    expect(validateDownloadLeakClaim(open).defects)
      .toContain("leak-view-not-locked");
    const unknown = good();
    unknown.active_section = "Cold-Overview";
    expect(validateDownloadLeakClaim(unknown).ok).toBe(false);
    const history = good();
    history.active_section = "leak-check";
    expect(validateDownloadLeakClaim(history).ok).toBe(true);
  });

  it("example/labels/opened/judgment pinned, counts reconcile", () => {
    const real = good(); real.data_source = "real-brain";
    expect(validateDownloadLeakClaim(real).defects)
      .toContain("data-source-not-example");
    const hidden = good(); hidden.show_example_label = false;
    expect(validateDownloadLeakClaim(hidden).defects)
      .toContain("example-label-hidden");
    const noLabels = good(); noLabels.leak_check_required = false;
    expect(validateDownloadLeakClaim(noLabels).defects)
      .toContain("leak-check-not-required");
    const noConfirm = good(); noConfirm.confirmation_required = false;
    expect(validateDownloadLeakClaim(noConfirm).defects)
      .toContain("confirmation-not-required");
    const noEnc = good(); noEnc.encryption_required = false;
    const keyStored = good(); keyStored.leak_full_scan_required = false;
    expect(validateDownloadLeakClaim(keyStored).defects).toContain("leak-leak-not-required");
    const mismatchBlocks = good(); mismatchBlocks.leak_mismatch_blocks_required = false;
    expect(validateDownloadLeakClaim(mismatchBlocks).defects).toContain("leak-mismatch-not-blocking");
    const plain = good(); plain.auto_leak_opened = true;
    expect(validateDownloadLeakClaim(plain).defects).toContain("auto-leak-opened");
    expect(validateDownloadLeakClaim(noEnc).defects)
      .toContain("encryption-not-required");
    const noBite = good(); noBite.official_bite_required = false;
    expect(validateDownloadLeakClaim(noBite).defects)
      .toContain("official-bite-not-required");
    const judged = good(); judged.judgment = "pass";
    expect(validateDownloadLeakClaim(judged).defects)
      .toContain("judgment-not-pending");
    const opened = good(); opened.leak_opened = true;
    expect(validateDownloadLeakClaim(opened).defects)
      .toContain("leak-claimed-opened");
    const upload = good(); upload.leak_available = true;
    expect(validateDownloadLeakClaim(upload).defects)
      .toContain("leak-claimed-available");
    const mismatch = good();
    mismatch.leak_count = 10;
    mismatch.checked_count = 3;
    mismatch.pending_count = 3;
    mismatch.file_count = 3;
    expect(validateDownloadLeakClaim(mismatch).defects)
      .toContain("checked-plus-pending-mismatch");
    const excessFiles = good();
    excessFiles.leak_count = 1; excessFiles.pending_count = 1;
    excessFiles.file_count = 1;
    expect(validateDownloadLeakClaim(excessFiles).defects)
      .toContain("files-exceed-checked");
    const noFiles = good();
    noFiles.leak_count = 2; noFiles.checked_count = 2;
    expect(validateDownloadLeakClaim(noFiles).defects)
      .toContain("checked-without-files");
    const off = good();
    off.enabled = false;
    off.leak_count = 1; off.pending_count = 1;
    expect(validateDownloadLeakClaim(off).ok).toBe(false);
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    for (const [k, v] of [["facade_ready", true], ["accepted", true],
      ["purchasable", true], ["price", 0], ["price", 9.9]] as const) {
      const c = good(); c[k] = v as never;
      expect(validateDownloadLeakClaim(c).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys rejected", () => {
    const missing = good() as unknown as Record<string, unknown>;
    delete missing.leak_count;
    expect(validateDownloadLeakClaim(missing).ok).toBe(false);
    const extra = { ...good(), extra_key: 1 };
    expect(validateDownloadLeakClaim(extra).ok).toBe(false);
    const homo = { ...good(), ["аccepted"]: false };
    expect(validateDownloadLeakClaim(homo).ok).toBe(false);
    const homoT = { ...good(), ["confіrm_count"]: 0 };
    expect(validateDownloadLeakClaim(homoT).ok).toBe(false);
    const homoD = { ...good(), ["ԁownload_leak_opened"]: false };
    expect(validateDownloadLeakClaim(homoD).ok).toBe(false);
    const zw = { ...good(), ["leak_count​"]: 0 };
    expect(validateDownloadLeakClaim(zw).ok).toBe(false);
    const fw = { ...good(), ["ｓnapshot_count"]: 0 };
    expect(validateDownloadLeakClaim(fw).ok).toBe(false);
    const sym = { ...good(), [Symbol("x")]: 1 };
    expect(validateDownloadLeakClaim(sym).ok).toBe(false);
    const entryBad = good();
    (entryBad.sections[0] as unknown as Record<string, unknown>)["lоcked"] = false;
    expect(validateDownloadLeakClaim(entryBad).ok).toBe(false);
  });

  it("section order/labels/count pinned", () => {
    const swapped = good();
    [swapped.sections[0], swapped.sections[1]] =
      [swapped.sections[1], swapped.sections[0]];
    expect(validateDownloadLeakClaim(swapped).ok).toBe(false);
    const relabel = good();
    relabel.sections[2].label_zh = "记录";
    expect(validateDownloadLeakClaim(relabel).ok).toBe(false);
    const short = good();
    short.sections = short.sections.slice(0, 3);
    expect(validateDownloadLeakClaim(short).ok).toBe(false);
  });

  it("non-object fail-closed, disabled empty layout/summary", () => {
    for (const bad of [null, 42, "x", [], true]) {
      expect(validateDownloadLeakClaim(bad).ok).toBe(false);
    }
    const off = good(); off.enabled = false;
    expect(validateDownloadLeakClaim(off).ok).toBe(true);
    expect(downloadLeakLayout(off)).toEqual([]);
    expect(downloadLeakSummary(off)).toBe("");
    expect(downloadLeakLayout(null)).toEqual([]);
    expect(downloadLeakSummary("x")).toBe("");
  });

  it("plan strict opts, pending recomputed, reducedMotion", () => {
    const p = planCockpitDownloadLeak({
      foldCount: 25, checkedCount: 10, fileCount: 10,
      foldMode: "point-in-time", foldScope: "user-data", snapshotRetentionDays: 900, columns: 2,
    });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.claim.pending_count).toBe(15);
      expect(p.summary_zh).toContain("待处理 15");
      expect(p.summary_zh).toContain("下载防泄漏未开通");
      expect(p.price).toBeNull();
      expect(p.purchasable).toBe(false);
    }
    expect(planCockpitDownloadLeak(
      { foldCount: 2, checkedCount: 5, fileCount: 5 }).ok)
      .toBe(false);
    expect(planCockpitDownloadLeak(
      { foldCount: 5, checkedCount: 5 }).ok).toBe(false);
    expect(planCockpitDownloadLeak(
      { foldCount: 5, fileCount: 1 }).ok).toBe(false);
    expect(planCockpitDownloadLeak(
      { bogus: 1 } as never).ok).toBe(false);
    expect(planCockpitDownloadLeak(
      { reducedMotion: 1 } as never).ok).toBe(false);
    const still = planCockpitDownloadLeak(
      { foldCount: 10, checkedCount: 10, fileCount: 10,
        reducedMotion: true });
    expect(still.ok).toBe(true);
    if (still.ok) {
      expect(still.layout).toEqual([]);
      expect(still.claim.leak_count).toBe(0);
      expect(still.claim.file_count).toBe(0);
    }
  });
  it("lifecycle pins: source checked, point copies<=2, no future point, 30d recovery", () => {
    for (const k of ["immutable_purchased", "delete_source_after_leak", "overwrite_existing"] as const) {
      const c = good(); c[k] = true;
      expect(validateDownloadLeakClaim(c).ok).toBe(false);
    }
    for (const k of ["source_retained", "export_offered",
      "configurable", "encryption_required", "leak_full_scan_required", "leak_mismatch_blocks_required"] as const) {
      const c = good(); c[k] = false;
      expect(validateDownloadLeakClaim(c).ok).toBe(false);
    }
    const excess = good(); excess.leak_copy_count = 3;
    expect(validateDownloadLeakClaim(excess).ok).toBe(false);
    const noChecksumed = good(); noChecksumed.leak_copy_count = 1;
    expect(validateDownloadLeakClaim(noChecksumed).defects)
      .toContain("leak-copy-without-checked");
    const rec = good(); rec.recovery_window_days = 29;
    expect(validateDownloadLeakClaim(rec).ok).toBe(false);
    const tg = good(); tg.storage_provider = "telegram";
    expect(validateDownloadLeakClaim(tg).defects)
      .toContain("storage-provider-not-cloudflare-r2");
    const gh = good(); gh.storage_provider = "github";
    expect(validateDownloadLeakClaim(gh).ok).toBe(false);
    const wh = good(); wh.warehouse_created = true;
    expect(validateDownloadLeakClaim(wh).defects)
      .toContain("warehouse-claimed-created");
    const nod = good(); nod.real_creation_requires_james_nod = false;
    expect(validateDownloadLeakClaim(nod).defects)
      .toContain("real-creation-nod-not-pinned");
    expect(planCockpitDownloadLeak(
      { foldCount: 2, checkedCount: 2, fileCount: 2, foldCopyCount: 2 }).ok).toBe(true);
    expect(planCockpitDownloadLeak(
      { foldCopyCount: 3 }).ok).toBe(false);
    const future = good(); future.future_point_allowed = true;
    expect(validateDownloadLeakClaim(future).defects)
      .toContain("future-point-claimed-allowed");
    const noPoint = good(); noPoint.point_in_time_required = false;
    expect(validateDownloadLeakClaim(noPoint).defects)
      .toContain("point-in-time-not-required");
    const old = good(); old.leak_age_days = 366;
    expect(validateDownloadLeakClaim(old).defects)
      .toContain("point-older-than-retention");
    const neg = good(); neg.leak_age_days = -1;
    expect(validateDownloadLeakClaim(neg).ok).toBe(false);
    expect(planCockpitDownloadLeak({ foldAgeDays: 30 }).ok).toBe(true);
    expect(planCockpitDownloadLeak({ foldAgeDays: 9999 }).ok).toBe(false);
  });

  it("fold pct: null without records, exact percent otherwise", () => {
    expect(downloadLeakPct(good())).toBeNull();
    const c = good();
    c.leak_count = 4; c.checked_count = 1; c.pending_count = 3;
    c.file_count = 1;
    expect(validateDownloadLeakClaim(c).ok).toBe(true);
    expect(downloadLeakPct(c)).toBe(25);
    const bad = good(); bad.leak_count = 2;
    expect(downloadLeakPct(bad)).toBeNull();
    expect(downloadLeakPct(null)).toBeNull();
  });

  it("leak-specific pins: normalization/single/idempotent/comparison, loose/alternate rejected", () => {
    const c = currentDownloadLeakClaim();
    expect(c.leak_form_pinned_required).toBe(true);
    expect(c.leak_idempotent_required).toBe(true);
    expect(c.leak_no_timing_leak_required).toBe(true);
    expect(c.leak_no_error_detail_leak_required).toBe(true);
    expect(c.leak_no_existence_leak_required).toBe(true);
    expect(c.leak_no_log_leak_required).toBe(true);
    expect(c.leak_no_response_leak_required).toBe(true);
    expect(c.leak_no_position_leak_required).toBe(true);
    expect(c.leak_full_length_required).toBe(true);
    expect(c.leak_canonical_only_required).toBe(true);
    expect(c.leak_homoglyph_rejected_required).toBe(true);
    expect(c.leak_loose_opened).toBe(false);
    expect(c.leak_truncated_opened).toBe(false);
    expect(c.leak_mismatch_ignored_opened).toBe(false);
    expect(c.leak_original_preserved_required).toBe(true);
    expect(c.leak_not_secret_required).toBe(true);
    expect(c.leak_zero_width_stripped_required).toBe(true);
    expect(c.leak_whitespace_trimmed_required).toBe(true);
    expect(c.leak_homoglyph_folded_required).toBe(true);
    expect(c.leak_case_sensitive_required).toBe(true);
    expect(c.leak_no_short_circuit_required).toBe(true);
    expect(c.leak_value_mutated_opened).toBe(false);
    expect(c.leak_early_exit_opened).toBe(false);
    expect(c.leak_timing_leak_opened).toBe(false);
    expect(c.leak_position_leak_opened).toBe(false);
    expect(c.leak_secret_branch_opened).toBe(false);
    expect(c.leak_whitespace_allowed_opened).toBe(false);
    expect(c.leak_homoglyph_allowed_opened).toBe(false);
    for (const k of ["leak_form_pinned_required",
      "leak_idempotent_required", "leak_no_timing_leak_required", "leak_no_error_detail_leak_required", "leak_no_existence_leak_required", "leak_no_log_leak_required", "leak_no_response_leak_required", "leak_no_position_leak_required",
      "leak_full_length_required", "leak_canonical_only_required",
      "leak_homoglyph_rejected_required",
      "leak_original_preserved_required", "leak_not_secret_required",
      "leak_zero_width_stripped_required", "leak_whitespace_trimmed_required", "leak_homoglyph_folded_required", "leak_case_sensitive_required", "leak_no_short_circuit_required"] as const) {
      expect(validateDownloadLeakClaim({ ...c, [k]: false }).ok).toBe(false);
    }
    for (const k of ["leak_loose_opened",
      "leak_truncated_opened", "leak_mismatch_ignored_opened",
      "leak_value_mutated_opened",
      "leak_early_exit_opened", "leak_timing_leak_opened", "leak_position_leak_opened", "leak_secret_branch_opened", "leak_whitespace_allowed_opened", "leak_homoglyph_allowed_opened"] as const) {
      expect(validateDownloadLeakClaim({ ...c, [k]: true }).ok).toBe(false);
    }
    expect(downloadLeakSummary(c)).toContain("形式钉死 NFKC");
    expect(downloadLeakSummary(c)).toContain("零宽须剥离");
    expect(downloadLeakSummary(c)).toContain("首尾空白须修剪");
    expect(downloadLeakSummary(c)).toContain("同形字须拒");
    expect(downloadLeakSummary(c)).toContain("大小写敏感");
    expect(downloadLeakSummary(c)).toContain("防时序泄漏");
    expect(downloadLeakSummary(c)).toContain("错误信息不泄漏细节");
    expect(downloadLeakSummary(c)).toContain("存在性不泄漏须哑比对");
    expect(downloadLeakSummary(c)).toContain("无秘密相关分支");
    expect(downloadLeakSummary(c)).toContain("响应不区分不泄漏");
    expect(downloadLeakSummary(c)).toContain("不许位置泄漏");
    expect(downloadLeakSummary(c)).toContain("全长比对不许短路截断");
    expect(downloadLeakSummary(c)).toContain("只比对规范形式");
    expect(downloadLeakSummary(c)).toContain("防泄漏须幂等");
    expect(downloadLeakSummary(c)).toContain("原值须保留不改写");
        expect(downloadLeakSummary(c)).toContain("不是秘密不能单独鉴权");
    expect(downloadLeakSummary(c)).toContain("不许宽松防泄漏");
  });
});
