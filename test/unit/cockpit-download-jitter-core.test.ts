import { describe, expect, it } from "vitest";
import {
  currentDownloadJitterClaim,
  downloadJitterLayout,
  downloadJitterPct,
  downloadJitterSummary,
  planCockpitDownloadJitter,
  validateDownloadJitterClaim,
} from "../../src/lib/cockpit-download-jitter-core";

const good = () => structuredClone(currentDownloadJitterClaim());

describe("cockpit-download-jitter-core strict validation", () => {
  it("current claim passes, layout and summary labelled not-opened", () => {
    expect(validateDownloadJitterClaim(good()).ok).toBe(true);
    expect(downloadJitterLayout(good())).toEqual(
      [["jitter-overview"], ["jitter-details"], ["jitter-check"]]);
    expect(downloadJitterSummary(good())).toContain("抖动总览");
    expect(downloadJitterSummary(good())).toContain("暂无抖动记录");
    expect(downloadJitterSummary(good())).toContain("下载抖动未开通");
    expect(downloadJitterSummary(good())).toContain("R2加密冷仓至多两份");
    expect(downloadJitterSummary(good())).toContain("真建仓待点头");
    expect(downloadJitterSummary(good())).toContain("判定待补");
    expect(downloadJitterSummary(good())).toContain("抖动须全量扫描核查");
    expect(downloadJitterSummary(good())).toContain("不自动抖动核查不永久删除");
    expect(downloadJitterSummary(good())).toContain("抖动不匹配须阻断");
  });

  it("boundary counts/formats/scopes/columns pass", () => {
    for (const format of ["manual", "scheduled", "point-in-time", "full"]) {
      const c = good(); c.jitter_mode = format;
      expect(validateDownloadJitterClaim(c).ok).toBe(true);
    }
    for (const scope of ["brain", "user-data", "team", "system"]) {
      const c = good(); c.jitter_scope = scope;
      expect(validateDownloadJitterClaim(c).ok).toBe(true);
    }
    const c = good();
    c.jitter_count = 99999;
    c.checked_count = 99999;
    c.pending_count = 0;
    c.file_count = 99999;
    c.max_jitter_mb = 1024;
    c.snapshot_retention_days = 3650;
    c.jitter_copy_count = 2;
    c.columns = 2;
    c.sections[0].badge_count = 999;
    expect(validateDownloadJitterClaim(c).ok).toBe(true);
    expect(downloadJitterLayout(c)).toEqual(
      [["jitter-overview", "jitter-details"], ["jitter-check"]]);
    expect(downloadJitterSummary(c)).toContain("示例抖动记录 99999");
    const lo = good();
    lo.max_jitter_mb = 1;
    lo.snapshot_retention_days = 1;
    expect(validateDownloadJitterClaim(lo).ok).toBe(true);
  });

  it("out-of-range / non-integer / non-finite numbers rejected", () => {
    for (const bad of [-1, 100000, 1.5, "10", true, null,
      Number.NaN, Number.POSITIVE_INFINITY]) {
      const c = good(); c.jitter_count = bad as never;
      expect(validateDownloadJitterClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 1025, 2.5, "100", false]) {
      const c = good(); c.max_jitter_mb = bad as never;
      expect(validateDownloadJitterClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 3651, 1.5, "365", false]) {
      const c = good(); c.snapshot_retention_days = bad as never;
      expect(validateDownloadJitterClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 3, 1.5, "1", null]) {
      const c = good(); c.columns = bad as never;
      expect(validateDownloadJitterClaim(c).ok).toBe(false);
    }
    const format = good(); format.jitter_mode = "Markdown";
    expect(validateDownloadJitterClaim(format).ok).toBe(false);
    const scope = good(); scope.jitter_scope = "Knowledge";
    expect(validateDownloadJitterClaim(scope).ok).toBe(false);
  });

  it("non-boolean switches, locked active and open fold rejected", () => {
    for (const k of ["enabled", "example_data", "show_example_label",
      "jitter_check_required", "encryption_required", "official_bite_required",
      "jitter_opened", "jitter_available"] as const) {
      const c = good(); c[k] = 1 as never;
      expect(validateDownloadJitterClaim(c).ok).toBe(false);
    }
    const locked = good();
    locked.active_section = "jitter-view";
    expect(validateDownloadJitterClaim(locked).defects)
      .toContain("active-section-locked");
    const open = good();
    open.sections[3].locked = false;
    expect(validateDownloadJitterClaim(open).defects)
      .toContain("jitter-view-not-locked");
    const unknown = good();
    unknown.active_section = "Cold-Overview";
    expect(validateDownloadJitterClaim(unknown).ok).toBe(false);
    const history = good();
    history.active_section = "jitter-check";
    expect(validateDownloadJitterClaim(history).ok).toBe(true);
  });

  it("example/labels/opened/judgment pinned, counts reconcile", () => {
    const real = good(); real.data_source = "real-brain";
    expect(validateDownloadJitterClaim(real).defects)
      .toContain("data-source-not-example");
    const hidden = good(); hidden.show_example_label = false;
    expect(validateDownloadJitterClaim(hidden).defects)
      .toContain("example-label-hidden");
    const noLabels = good(); noLabels.jitter_check_required = false;
    expect(validateDownloadJitterClaim(noLabels).defects)
      .toContain("jitter-check-not-required");
    const noConfirm = good(); noConfirm.confirmation_required = false;
    expect(validateDownloadJitterClaim(noConfirm).defects)
      .toContain("confirmation-not-required");
    const noEnc = good(); noEnc.encryption_required = false;
    const keyStored = good(); keyStored.jitter_full_scan_required = false;
    expect(validateDownloadJitterClaim(keyStored).defects).toContain("jitter-full-scan-not-required");
    const mismatchBlocks = good(); mismatchBlocks.jitter_mismatch_blocks_required = false;
    expect(validateDownloadJitterClaim(mismatchBlocks).defects).toContain("jitter-mismatch-not-blocking");
    const plain = good(); plain.auto_jitter_opened = true;
    expect(validateDownloadJitterClaim(plain).defects).toContain("auto-jitter-opened");
    expect(validateDownloadJitterClaim(noEnc).defects)
      .toContain("encryption-not-required");
    const noBite = good(); noBite.official_bite_required = false;
    expect(validateDownloadJitterClaim(noBite).defects)
      .toContain("official-bite-not-required");
    const judged = good(); judged.judgment = "pass";
    expect(validateDownloadJitterClaim(judged).defects)
      .toContain("judgment-not-pending");
    const opened = good(); opened.jitter_opened = true;
    expect(validateDownloadJitterClaim(opened).defects)
      .toContain("jitter-claimed-opened");
    const upload = good(); upload.jitter_available = true;
    expect(validateDownloadJitterClaim(upload).defects)
      .toContain("jitter-claimed-available");
    const mismatch = good();
    mismatch.jitter_count = 10;
    mismatch.checked_count = 3;
    mismatch.pending_count = 3;
    mismatch.file_count = 3;
    expect(validateDownloadJitterClaim(mismatch).defects)
      .toContain("checked-plus-pending-mismatch");
    const excessFiles = good();
    excessFiles.jitter_count = 1; excessFiles.pending_count = 1;
    excessFiles.file_count = 1;
    expect(validateDownloadJitterClaim(excessFiles).defects)
      .toContain("files-exceed-checked");
    const noFiles = good();
    noFiles.jitter_count = 2; noFiles.checked_count = 2;
    expect(validateDownloadJitterClaim(noFiles).defects)
      .toContain("checked-without-files");
    const off = good();
    off.enabled = false;
    off.jitter_count = 1; off.pending_count = 1;
    expect(validateDownloadJitterClaim(off).ok).toBe(false);
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    for (const [k, v] of [["facade_ready", true], ["accepted", true],
      ["purchasable", true], ["price", 0], ["price", 9.9]] as const) {
      const c = good(); c[k] = v as never;
      expect(validateDownloadJitterClaim(c).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys rejected", () => {
    const missing = good() as unknown as Record<string, unknown>;
    delete missing.jitter_count;
    expect(validateDownloadJitterClaim(missing).ok).toBe(false);
    const extra = { ...good(), extra_key: 1 };
    expect(validateDownloadJitterClaim(extra).ok).toBe(false);
    const homo = { ...good(), ["аccepted"]: false };
    expect(validateDownloadJitterClaim(homo).ok).toBe(false);
    const homoT = { ...good(), ["confіrm_count"]: 0 };
    expect(validateDownloadJitterClaim(homoT).ok).toBe(false);
    const homoD = { ...good(), ["ԁownload_jitter_opened"]: false };
    expect(validateDownloadJitterClaim(homoD).ok).toBe(false);
    const zw = { ...good(), ["jitter_count​"]: 0 };
    expect(validateDownloadJitterClaim(zw).ok).toBe(false);
    const fw = { ...good(), ["ｓnapshot_count"]: 0 };
    expect(validateDownloadJitterClaim(fw).ok).toBe(false);
    const sym = { ...good(), [Symbol("x")]: 1 };
    expect(validateDownloadJitterClaim(sym).ok).toBe(false);
    const entryBad = good();
    (entryBad.sections[0] as unknown as Record<string, unknown>)["lоcked"] = false;
    expect(validateDownloadJitterClaim(entryBad).ok).toBe(false);
  });

  it("section order/labels/count pinned", () => {
    const swapped = good();
    [swapped.sections[0], swapped.sections[1]] =
      [swapped.sections[1], swapped.sections[0]];
    expect(validateDownloadJitterClaim(swapped).ok).toBe(false);
    const relabel = good();
    relabel.sections[2].label_zh = "记录";
    expect(validateDownloadJitterClaim(relabel).ok).toBe(false);
    const short = good();
    short.sections = short.sections.slice(0, 3);
    expect(validateDownloadJitterClaim(short).ok).toBe(false);
  });

  it("non-object fail-closed, disabled empty layout/summary", () => {
    for (const bad of [null, 42, "x", [], true]) {
      expect(validateDownloadJitterClaim(bad).ok).toBe(false);
    }
    const off = good(); off.enabled = false;
    expect(validateDownloadJitterClaim(off).ok).toBe(true);
    expect(downloadJitterLayout(off)).toEqual([]);
    expect(downloadJitterSummary(off)).toBe("");
    expect(downloadJitterLayout(null)).toEqual([]);
    expect(downloadJitterSummary("x")).toBe("");
  });

  it("plan strict opts, pending recomputed, reducedMotion", () => {
    const p = planCockpitDownloadJitter({
      foldCount: 25, checkedCount: 10, fileCount: 10,
      foldMode: "point-in-time", foldScope: "user-data", snapshotRetentionDays: 900, columns: 2,
    });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.claim.pending_count).toBe(15);
      expect(p.summary_zh).toContain("待处理 15");
      expect(p.summary_zh).toContain("下载抖动未开通");
      expect(p.price).toBeNull();
      expect(p.purchasable).toBe(false);
    }
    expect(planCockpitDownloadJitter(
      { foldCount: 2, checkedCount: 5, fileCount: 5 }).ok)
      .toBe(false);
    expect(planCockpitDownloadJitter(
      { foldCount: 5, checkedCount: 5 }).ok).toBe(false);
    expect(planCockpitDownloadJitter(
      { foldCount: 5, fileCount: 1 }).ok).toBe(false);
    expect(planCockpitDownloadJitter(
      { bogus: 1 } as never).ok).toBe(false);
    expect(planCockpitDownloadJitter(
      { reducedMotion: 1 } as never).ok).toBe(false);
    const still = planCockpitDownloadJitter(
      { foldCount: 10, checkedCount: 10, fileCount: 10,
        reducedMotion: true });
    expect(still.ok).toBe(true);
    if (still.ok) {
      expect(still.layout).toEqual([]);
      expect(still.claim.jitter_count).toBe(0);
      expect(still.claim.file_count).toBe(0);
    }
  });
  it("lifecycle pins: source checked, point copies<=2, no future point, 30d recovery", () => {
    for (const k of ["immutable_purchased", "delete_source_after_jitter", "overwrite_existing"] as const) {
      const c = good(); c[k] = true;
      expect(validateDownloadJitterClaim(c).ok).toBe(false);
    }
    for (const k of ["source_retained", "export_offered",
      "configurable", "encryption_required", "jitter_full_scan_required", "jitter_mismatch_blocks_required"] as const) {
      const c = good(); c[k] = false;
      expect(validateDownloadJitterClaim(c).ok).toBe(false);
    }
    const excess = good(); excess.jitter_copy_count = 3;
    expect(validateDownloadJitterClaim(excess).ok).toBe(false);
    const noChecksumed = good(); noChecksumed.jitter_copy_count = 1;
    expect(validateDownloadJitterClaim(noChecksumed).defects)
      .toContain("jitter-copy-without-checked");
    const rec = good(); rec.recovery_window_days = 29;
    expect(validateDownloadJitterClaim(rec).ok).toBe(false);
    const tg = good(); tg.storage_provider = "telegram";
    expect(validateDownloadJitterClaim(tg).defects)
      .toContain("storage-provider-not-cloudflare-r2");
    const gh = good(); gh.storage_provider = "github";
    expect(validateDownloadJitterClaim(gh).ok).toBe(false);
    const wh = good(); wh.warehouse_created = true;
    expect(validateDownloadJitterClaim(wh).defects)
      .toContain("warehouse-claimed-created");
    const nod = good(); nod.real_creation_requires_james_nod = false;
    expect(validateDownloadJitterClaim(nod).defects)
      .toContain("real-creation-nod-not-pinned");
    expect(planCockpitDownloadJitter(
      { foldCount: 2, checkedCount: 2, fileCount: 2, foldCopyCount: 2 }).ok).toBe(true);
    expect(planCockpitDownloadJitter(
      { foldCopyCount: 3 }).ok).toBe(false);
    const future = good(); future.future_point_allowed = true;
    expect(validateDownloadJitterClaim(future).defects)
      .toContain("future-point-claimed-allowed");
    const noPoint = good(); noPoint.point_in_time_required = false;
    expect(validateDownloadJitterClaim(noPoint).defects)
      .toContain("point-in-time-not-required");
    const old = good(); old.jitter_age_days = 366;
    expect(validateDownloadJitterClaim(old).defects)
      .toContain("point-older-than-retention");
    const neg = good(); neg.jitter_age_days = -1;
    expect(validateDownloadJitterClaim(neg).ok).toBe(false);
    expect(planCockpitDownloadJitter({ foldAgeDays: 30 }).ok).toBe(true);
    expect(planCockpitDownloadJitter({ foldAgeDays: 9999 }).ok).toBe(false);
  });

  it("fold pct: null without records, exact percent otherwise", () => {
    expect(downloadJitterPct(good())).toBeNull();
    const c = good();
    c.jitter_count = 4; c.checked_count = 1; c.pending_count = 3;
    c.file_count = 1;
    expect(validateDownloadJitterClaim(c).ok).toBe(true);
    expect(downloadJitterPct(c)).toBe(25);
    const bad = good(); bad.jitter_count = 2;
    expect(downloadJitterPct(bad)).toBeNull();
    expect(downloadJitterPct(null)).toBeNull();
  });

  it("jitter-specific pins: exponential/base/cap/multiplier/full-jitter/retry-after/monotonic, fixed/immediate/unbounded/no-jitter rejected", () => {
    const c = currentDownloadJitterClaim();
    expect(c.jitter_form_pinned_required).toBe(true);
    expect(c.jitter_full_range_required).toBe(true);
    expect(c.jitter_uniform_required).toBe(true);
    expect(c.jitter_random_source_unpredictable_required).toBe(true);
    expect(c.jitter_seed_not_fixed_required).toBe(true);
    expect(c.jitter_independent_per_client_required).toBe(true);
    expect(c.jitter_cap_respected_required).toBe(true);
    expect(c.jitter_retry_after_floor_required).toBe(true);
    expect(c.jitter_full_length_required).toBe(true);
    expect(c.jitter_canonical_only_required).toBe(true);
    expect(c.jitter_homoglyph_rejected_required).toBe(true);
    expect(c.jitter_loose_opened).toBe(false);
    expect(c.jitter_truncated_opened).toBe(false);
    expect(c.jitter_mismatch_ignored_opened).toBe(false);
    expect(c.jitter_original_preserved_required).toBe(true);
    expect(c.jitter_not_secret_required).toBe(true);
    expect(c.jitter_zero_width_stripped_required).toBe(true);
    expect(c.jitter_whitespace_trimmed_required).toBe(true);
    expect(c.jitter_homoglyph_folded_required).toBe(true);
    expect(c.jitter_case_sensitive_required).toBe(true);
    expect(c.jitter_no_short_circuit_required).toBe(true);
    expect(c.jitter_value_mutated_opened).toBe(false);
    expect(c.jitter_early_exit_opened).toBe(false);
    expect(c.jitter_fixed_seed_opened).toBe(false);
    expect(c.jitter_synchronized_opened).toBe(false);
    expect(c.jitter_predictable_opened).toBe(false);
    expect(c.jitter_exceeds_cap_opened).toBe(false);
    expect(c.jitter_whitespace_allowed_opened).toBe(false);
    expect(c.jitter_homoglyph_allowed_opened).toBe(false);
    for (const k of ["jitter_form_pinned_required",
      "jitter_full_range_required", "jitter_uniform_required", "jitter_random_source_unpredictable_required", "jitter_seed_not_fixed_required", "jitter_independent_per_client_required", "jitter_cap_respected_required", "jitter_retry_after_floor_required",
      "jitter_full_length_required", "jitter_canonical_only_required",
      "jitter_homoglyph_rejected_required",
      "jitter_original_preserved_required", "jitter_not_secret_required",
      "jitter_zero_width_stripped_required", "jitter_whitespace_trimmed_required", "jitter_homoglyph_folded_required", "jitter_case_sensitive_required", "jitter_no_short_circuit_required"] as const) {
      expect(validateDownloadJitterClaim({ ...c, [k]: false }).ok).toBe(false);
    }
    for (const k of ["jitter_loose_opened",
      "jitter_truncated_opened", "jitter_mismatch_ignored_opened",
      "jitter_value_mutated_opened",
      "jitter_early_exit_opened", "jitter_fixed_seed_opened", "jitter_synchronized_opened", "jitter_predictable_opened", "jitter_exceeds_cap_opened", "jitter_whitespace_allowed_opened", "jitter_homoglyph_allowed_opened"] as const) {
      expect(validateDownloadJitterClaim({ ...c, [k]: true }).ok).toBe(false);
    }
    expect(downloadJitterSummary(c)).toContain("形式钉死 NFKC");
    expect(downloadJitterSummary(c)).toContain("零宽须剥离");
    expect(downloadJitterSummary(c)).toContain("首尾空白须修剪");
    expect(downloadJitterSummary(c)).toContain("同形字须拒");
    expect(downloadJitterSummary(c)).toContain("大小写敏感");
    expect(downloadJitterSummary(c)).toContain("抖动须全范围随机");
    expect(downloadJitterSummary(c)).toContain("抖动后不低于Retry-After");
    expect(downloadJitterSummary(c)).toContain("抖动须均匀随机");
    expect(downloadJitterSummary(c)).toContain("随机源须不可预测");
    expect(downloadJitterSummary(c)).toContain("种子须不固定");
    expect(downloadJitterSummary(c)).toContain("抖动后不超封顶");
    expect(downloadJitterSummary(c)).toContain("全长比对不许短路截断");
    expect(downloadJitterSummary(c)).toContain("只比对规范形式");
    expect(downloadJitterSummary(c)).toContain("各客户端须独立抖动防同步重试");
    expect(downloadJitterSummary(c)).toContain("不固定种子");
    expect(downloadJitterSummary(c)).toContain("不同步抖动");
    expect(downloadJitterSummary(c)).toContain("不可预测");
    expect(downloadJitterSummary(c)).toContain("不超封顶");
    expect(downloadJitterSummary(c)).toContain("原值须保留不改写");
        expect(downloadJitterSummary(c)).toContain("不是秘密不能单独鉴权");
    expect(downloadJitterSummary(c)).toContain("不许宽松抖动");
  });
});
