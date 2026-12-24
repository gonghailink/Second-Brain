import { describe, expect, it } from "vitest";
import {
  currentDownloadNormalizeClaim,
  downloadNormalizeLayout,
  downloadNormalizePct,
  downloadNormalizeSummary,
  planCockpitDownloadNormalize,
  validateDownloadNormalizeClaim,
} from "../../src/lib/cockpit-download-normalize-core";

const good = () => structuredClone(currentDownloadNormalizeClaim());

describe("cockpit-download-normalize-core strict validation", () => {
  it("current claim passes, layout and summary labelled not-opened", () => {
    expect(validateDownloadNormalizeClaim(good()).ok).toBe(true);
    expect(downloadNormalizeLayout(good())).toEqual(
      [["normalize-overview"], ["normalize-details"], ["normalize-check"]]);
    expect(downloadNormalizeSummary(good())).toContain("规范化总览");
    expect(downloadNormalizeSummary(good())).toContain("暂无规范化记录");
    expect(downloadNormalizeSummary(good())).toContain("下载规范化未开通");
    expect(downloadNormalizeSummary(good())).toContain("R2加密冷仓至多两份");
    expect(downloadNormalizeSummary(good())).toContain("真建仓待点头");
    expect(downloadNormalizeSummary(good())).toContain("判定待补");
    expect(downloadNormalizeSummary(good())).toContain("规范化须全量扫描核查");
    expect(downloadNormalizeSummary(good())).toContain("不自动规范化核查不永久删除");
    expect(downloadNormalizeSummary(good())).toContain("规范化不匹配须阻断");
  });

  it("boundary counts/formats/scopes/columns pass", () => {
    for (const format of ["manual", "scheduled", "point-in-time", "full"]) {
      const c = good(); c.normalize_mode = format;
      expect(validateDownloadNormalizeClaim(c).ok).toBe(true);
    }
    for (const scope of ["brain", "user-data", "team", "system"]) {
      const c = good(); c.normalize_scope = scope;
      expect(validateDownloadNormalizeClaim(c).ok).toBe(true);
    }
    const c = good();
    c.normalize_count = 99999;
    c.checked_count = 99999;
    c.pending_count = 0;
    c.file_count = 99999;
    c.max_normalize_mb = 1024;
    c.snapshot_retention_days = 3650;
    c.normalize_copy_count = 2;
    c.columns = 2;
    c.sections[0].badge_count = 999;
    expect(validateDownloadNormalizeClaim(c).ok).toBe(true);
    expect(downloadNormalizeLayout(c)).toEqual(
      [["normalize-overview", "normalize-details"], ["normalize-check"]]);
    expect(downloadNormalizeSummary(c)).toContain("示例规范化记录 99999");
    const lo = good();
    lo.max_normalize_mb = 1;
    lo.snapshot_retention_days = 1;
    expect(validateDownloadNormalizeClaim(lo).ok).toBe(true);
  });

  it("out-of-range / non-integer / non-finite numbers rejected", () => {
    for (const bad of [-1, 100000, 1.5, "10", true, null,
      Number.NaN, Number.POSITIVE_INFINITY]) {
      const c = good(); c.normalize_count = bad as never;
      expect(validateDownloadNormalizeClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 1025, 2.5, "100", false]) {
      const c = good(); c.max_normalize_mb = bad as never;
      expect(validateDownloadNormalizeClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 3651, 1.5, "365", false]) {
      const c = good(); c.snapshot_retention_days = bad as never;
      expect(validateDownloadNormalizeClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 3, 1.5, "1", null]) {
      const c = good(); c.columns = bad as never;
      expect(validateDownloadNormalizeClaim(c).ok).toBe(false);
    }
    const format = good(); format.normalize_mode = "Markdown";
    expect(validateDownloadNormalizeClaim(format).ok).toBe(false);
    const scope = good(); scope.normalize_scope = "Knowledge";
    expect(validateDownloadNormalizeClaim(scope).ok).toBe(false);
  });

  it("non-boolean switches, locked active and open normalize rejected", () => {
    for (const k of ["enabled", "example_data", "show_example_label",
      "normalize_check_required", "encryption_required", "official_bite_required",
      "normalize_opened", "normalize_available"] as const) {
      const c = good(); c[k] = 1 as never;
      expect(validateDownloadNormalizeClaim(c).ok).toBe(false);
    }
    const locked = good();
    locked.active_section = "normalize-view";
    expect(validateDownloadNormalizeClaim(locked).defects)
      .toContain("active-section-locked");
    const open = good();
    open.sections[3].locked = false;
    expect(validateDownloadNormalizeClaim(open).defects)
      .toContain("normalize-view-not-locked");
    const unknown = good();
    unknown.active_section = "Cold-Overview";
    expect(validateDownloadNormalizeClaim(unknown).ok).toBe(false);
    const history = good();
    history.active_section = "normalize-check";
    expect(validateDownloadNormalizeClaim(history).ok).toBe(true);
  });

  it("example/labels/opened/judgment pinned, counts reconcile", () => {
    const real = good(); real.data_source = "real-brain";
    expect(validateDownloadNormalizeClaim(real).defects)
      .toContain("data-source-not-example");
    const hidden = good(); hidden.show_example_label = false;
    expect(validateDownloadNormalizeClaim(hidden).defects)
      .toContain("example-label-hidden");
    const noLabels = good(); noLabels.normalize_check_required = false;
    expect(validateDownloadNormalizeClaim(noLabels).defects)
      .toContain("normalize-check-not-required");
    const noConfirm = good(); noConfirm.confirmation_required = false;
    expect(validateDownloadNormalizeClaim(noConfirm).defects)
      .toContain("confirmation-not-required");
    const noEnc = good(); noEnc.encryption_required = false;
    const keyStored = good(); keyStored.normalize_full_scan_required = false;
    expect(validateDownloadNormalizeClaim(keyStored).defects).toContain("normalize-compare-not-required");
    const mismatchBlocks = good(); mismatchBlocks.normalize_mismatch_blocks_required = false;
    expect(validateDownloadNormalizeClaim(mismatchBlocks).defects).toContain("normalize-mismatch-not-blocking");
    const plain = good(); plain.auto_normalize_opened = true;
    expect(validateDownloadNormalizeClaim(plain).defects).toContain("auto-normalize-opened");
    expect(validateDownloadNormalizeClaim(noEnc).defects)
      .toContain("encryption-not-required");
    const noBite = good(); noBite.official_bite_required = false;
    expect(validateDownloadNormalizeClaim(noBite).defects)
      .toContain("official-bite-not-required");
    const judged = good(); judged.judgment = "pass";
    expect(validateDownloadNormalizeClaim(judged).defects)
      .toContain("judgment-not-pending");
    const opened = good(); opened.normalize_opened = true;
    expect(validateDownloadNormalizeClaim(opened).defects)
      .toContain("normalize-claimed-opened");
    const upload = good(); upload.normalize_available = true;
    expect(validateDownloadNormalizeClaim(upload).defects)
      .toContain("normalize-claimed-available");
    const mismatch = good();
    mismatch.normalize_count = 10;
    mismatch.checked_count = 3;
    mismatch.pending_count = 3;
    mismatch.file_count = 3;
    expect(validateDownloadNormalizeClaim(mismatch).defects)
      .toContain("checked-plus-pending-mismatch");
    const excessFiles = good();
    excessFiles.normalize_count = 1; excessFiles.pending_count = 1;
    excessFiles.file_count = 1;
    expect(validateDownloadNormalizeClaim(excessFiles).defects)
      .toContain("files-exceed-checked");
    const noFiles = good();
    noFiles.normalize_count = 2; noFiles.checked_count = 2;
    expect(validateDownloadNormalizeClaim(noFiles).defects)
      .toContain("checked-without-files");
    const off = good();
    off.enabled = false;
    off.normalize_count = 1; off.pending_count = 1;
    expect(validateDownloadNormalizeClaim(off).ok).toBe(false);
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    for (const [k, v] of [["facade_ready", true], ["accepted", true],
      ["purchasable", true], ["price", 0], ["price", 9.9]] as const) {
      const c = good(); c[k] = v as never;
      expect(validateDownloadNormalizeClaim(c).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys rejected", () => {
    const missing = good() as unknown as Record<string, unknown>;
    delete missing.normalize_count;
    expect(validateDownloadNormalizeClaim(missing).ok).toBe(false);
    const extra = { ...good(), extra_key: 1 };
    expect(validateDownloadNormalizeClaim(extra).ok).toBe(false);
    const homo = { ...good(), ["аccepted"]: false };
    expect(validateDownloadNormalizeClaim(homo).ok).toBe(false);
    const homoT = { ...good(), ["confіrm_count"]: 0 };
    expect(validateDownloadNormalizeClaim(homoT).ok).toBe(false);
    const homoD = { ...good(), ["ԁownload_normalize_opened"]: false };
    expect(validateDownloadNormalizeClaim(homoD).ok).toBe(false);
    const zw = { ...good(), ["normalize_count​"]: 0 };
    expect(validateDownloadNormalizeClaim(zw).ok).toBe(false);
    const fw = { ...good(), ["ｓnapshot_count"]: 0 };
    expect(validateDownloadNormalizeClaim(fw).ok).toBe(false);
    const sym = { ...good(), [Symbol("x")]: 1 };
    expect(validateDownloadNormalizeClaim(sym).ok).toBe(false);
    const entryBad = good();
    (entryBad.sections[0] as unknown as Record<string, unknown>)["lоcked"] = false;
    expect(validateDownloadNormalizeClaim(entryBad).ok).toBe(false);
  });

  it("section order/labels/count pinned", () => {
    const swapped = good();
    [swapped.sections[0], swapped.sections[1]] =
      [swapped.sections[1], swapped.sections[0]];
    expect(validateDownloadNormalizeClaim(swapped).ok).toBe(false);
    const relabel = good();
    relabel.sections[2].label_zh = "记录";
    expect(validateDownloadNormalizeClaim(relabel).ok).toBe(false);
    const short = good();
    short.sections = short.sections.slice(0, 3);
    expect(validateDownloadNormalizeClaim(short).ok).toBe(false);
  });

  it("non-object fail-closed, disabled empty layout/summary", () => {
    for (const bad of [null, 42, "x", [], true]) {
      expect(validateDownloadNormalizeClaim(bad).ok).toBe(false);
    }
    const off = good(); off.enabled = false;
    expect(validateDownloadNormalizeClaim(off).ok).toBe(true);
    expect(downloadNormalizeLayout(off)).toEqual([]);
    expect(downloadNormalizeSummary(off)).toBe("");
    expect(downloadNormalizeLayout(null)).toEqual([]);
    expect(downloadNormalizeSummary("x")).toBe("");
  });

  it("plan strict opts, pending recomputed, reducedMotion", () => {
    const p = planCockpitDownloadNormalize({
      normalizeCount: 25, checkedCount: 10, fileCount: 10,
      normalizeMode: "point-in-time", normalizeScope: "user-data", snapshotRetentionDays: 900, columns: 2,
    });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.claim.pending_count).toBe(15);
      expect(p.summary_zh).toContain("待处理 15");
      expect(p.summary_zh).toContain("下载规范化未开通");
      expect(p.price).toBeNull();
      expect(p.purchasable).toBe(false);
    }
    expect(planCockpitDownloadNormalize(
      { normalizeCount: 2, checkedCount: 5, fileCount: 5 }).ok)
      .toBe(false);
    expect(planCockpitDownloadNormalize(
      { normalizeCount: 5, checkedCount: 5 }).ok).toBe(false);
    expect(planCockpitDownloadNormalize(
      { normalizeCount: 5, fileCount: 1 }).ok).toBe(false);
    expect(planCockpitDownloadNormalize(
      { bogus: 1 } as never).ok).toBe(false);
    expect(planCockpitDownloadNormalize(
      { reducedMotion: 1 } as never).ok).toBe(false);
    const still = planCockpitDownloadNormalize(
      { normalizeCount: 10, checkedCount: 10, fileCount: 10,
        reducedMotion: true });
    expect(still.ok).toBe(true);
    if (still.ok) {
      expect(still.layout).toEqual([]);
      expect(still.claim.normalize_count).toBe(0);
      expect(still.claim.file_count).toBe(0);
    }
  });
  it("lifecycle pins: source checked, point copies<=2, no future point, 30d recovery", () => {
    for (const k of ["immutable_purchased", "delete_source_after_normalize", "overwrite_existing"] as const) {
      const c = good(); c[k] = true;
      expect(validateDownloadNormalizeClaim(c).ok).toBe(false);
    }
    for (const k of ["source_retained", "export_offered",
      "configurable", "encryption_required", "normalize_full_scan_required", "normalize_mismatch_blocks_required"] as const) {
      const c = good(); c[k] = false;
      expect(validateDownloadNormalizeClaim(c).ok).toBe(false);
    }
    const excess = good(); excess.normalize_copy_count = 3;
    expect(validateDownloadNormalizeClaim(excess).ok).toBe(false);
    const noChecksumed = good(); noChecksumed.normalize_copy_count = 1;
    expect(validateDownloadNormalizeClaim(noChecksumed).defects)
      .toContain("normalize-copy-without-checked");
    const rec = good(); rec.recovery_window_days = 29;
    expect(validateDownloadNormalizeClaim(rec).ok).toBe(false);
    const tg = good(); tg.storage_provider = "telegram";
    expect(validateDownloadNormalizeClaim(tg).defects)
      .toContain("storage-provider-not-cloudflare-r2");
    const gh = good(); gh.storage_provider = "github";
    expect(validateDownloadNormalizeClaim(gh).ok).toBe(false);
    const wh = good(); wh.warehouse_created = true;
    expect(validateDownloadNormalizeClaim(wh).defects)
      .toContain("warehouse-claimed-created");
    const nod = good(); nod.real_creation_requires_james_nod = false;
    expect(validateDownloadNormalizeClaim(nod).defects)
      .toContain("real-creation-nod-not-pinned");
    expect(planCockpitDownloadNormalize(
      { normalizeCount: 2, checkedCount: 2, fileCount: 2, normalizeCopyCount: 2 }).ok).toBe(true);
    expect(planCockpitDownloadNormalize(
      { normalizeCopyCount: 3 }).ok).toBe(false);
    const future = good(); future.future_point_allowed = true;
    expect(validateDownloadNormalizeClaim(future).defects)
      .toContain("future-point-claimed-allowed");
    const noPoint = good(); noPoint.point_in_time_required = false;
    expect(validateDownloadNormalizeClaim(noPoint).defects)
      .toContain("point-in-time-not-required");
    const old = good(); old.normalize_age_days = 366;
    expect(validateDownloadNormalizeClaim(old).defects)
      .toContain("point-older-than-retention");
    const neg = good(); neg.normalize_age_days = -1;
    expect(validateDownloadNormalizeClaim(neg).ok).toBe(false);
    expect(planCockpitDownloadNormalize({ normalizeAgeDays: 30 }).ok).toBe(true);
    expect(planCockpitDownloadNormalize({ normalizeAgeDays: 9999 }).ok).toBe(false);
  });

  it("normalize pct: null without records, exact percent otherwise", () => {
    expect(downloadNormalizePct(good())).toBeNull();
    const c = good();
    c.normalize_count = 4; c.checked_count = 1; c.pending_count = 3;
    c.file_count = 1;
    expect(validateDownloadNormalizeClaim(c).ok).toBe(true);
    expect(downloadNormalizePct(c)).toBe(25);
    const bad = good(); bad.normalize_count = 2;
    expect(downloadNormalizePct(bad)).toBeNull();
    expect(downloadNormalizePct(null)).toBeNull();
  });

  it("normalize-specific pins: normalization/single/idempotent/comparison, loose/alternate rejected", () => {
    const c = currentDownloadNormalizeClaim();
    expect(c.normalize_form_pinned_required).toBe(true);
    expect(c.normalize_idempotent_required).toBe(true);
    expect(c.normalize_single_form_required).toBe(true);
    expect(c.normalize_comparison_required).toBe(true);
    expect(c.normalize_noncanonical_rejected_required).toBe(true);
    expect(c.normalize_case_separator_order_pinned_required).toBe(true);
    expect(c.normalize_loose_compare_opened).toBe(false);
    expect(c.normalize_noncanonical_allowed_opened).toBe(false);
    expect(c.normalize_mismatch_ignored_opened).toBe(false);
    expect(c.normalize_original_preserved_required).toBe(true);
    expect(c.normalize_not_secret_required).toBe(true);
    expect(c.normalize_zero_width_stripped_required).toBe(true);
    expect(c.normalize_whitespace_trimmed_required).toBe(true);
    expect(c.normalize_homoglyph_folded_required).toBe(true);
    expect(c.normalize_case_preserved_required).toBe(true);
    expect(c.normalize_compare_only_required).toBe(true);
    expect(c.normalize_value_mutated_opened).toBe(false);
    expect(c.normalize_freeform_opened).toBe(false);
    expect(c.normalize_whitespace_allowed_opened).toBe(false);
    expect(c.normalize_homoglyph_allowed_opened).toBe(false);
    for (const k of ["normalize_form_pinned_required",
      "normalize_idempotent_required", "normalize_single_form_required",
      "normalize_comparison_required", "normalize_noncanonical_rejected_required",
      "normalize_case_separator_order_pinned_required",
      "normalize_original_preserved_required", "normalize_not_secret_required",
      "normalize_zero_width_stripped_required", "normalize_whitespace_trimmed_required", "normalize_homoglyph_folded_required", "normalize_case_preserved_required", "normalize_compare_only_required"] as const) {
      expect(validateDownloadNormalizeClaim({ ...c, [k]: false }).ok).toBe(false);
    }
    for (const k of ["normalize_loose_compare_opened",
      "normalize_noncanonical_allowed_opened", "normalize_mismatch_ignored_opened",
      "normalize_value_mutated_opened",
      "normalize_freeform_opened", "normalize_whitespace_allowed_opened", "normalize_homoglyph_allowed_opened"] as const) {
      expect(validateDownloadNormalizeClaim({ ...c, [k]: true }).ok).toBe(false);
    }
    expect(downloadNormalizeSummary(c)).toContain("形式钉死 NFKC");
    expect(downloadNormalizeSummary(c)).toContain("零宽须剥离");
    expect(downloadNormalizeSummary(c)).toContain("首尾空白须修剪");
    expect(downloadNormalizeSummary(c)).toContain("同形字须折叠");
    expect(downloadNormalizeSummary(c)).toContain("大小写须保留");
    expect(downloadNormalizeSummary(c)).toContain("规范化须幂等");
    expect(downloadNormalizeSummary(c)).toContain("原值须保留不改写");
    expect(downloadNormalizeSummary(c)).toContain("只供比对");
    expect(downloadNormalizeSummary(c)).toContain("不是秘密不能单独鉴权");
    expect(downloadNormalizeSummary(c)).toContain("不许空白同形字自由形式");
  });
});
