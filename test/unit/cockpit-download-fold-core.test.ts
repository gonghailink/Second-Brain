import { describe, expect, it } from "vitest";
import {
  currentDownloadFoldClaim,
  downloadFoldLayout,
  downloadFoldPct,
  downloadFoldSummary,
  planCockpitDownloadFold,
  validateDownloadFoldClaim,
} from "../../src/lib/cockpit-download-fold-core";

const good = () => structuredClone(currentDownloadFoldClaim());

describe("cockpit-download-fold-core strict validation", () => {
  it("current claim passes, layout and summary labelled not-opened", () => {
    expect(validateDownloadFoldClaim(good()).ok).toBe(true);
    expect(downloadFoldLayout(good())).toEqual(
      [["fold-overview"], ["fold-details"], ["fold-check"]]);
    expect(downloadFoldSummary(good())).toContain("折叠总览");
    expect(downloadFoldSummary(good())).toContain("暂无折叠记录");
    expect(downloadFoldSummary(good())).toContain("下载折叠未开通");
    expect(downloadFoldSummary(good())).toContain("R2加密冷仓至多两份");
    expect(downloadFoldSummary(good())).toContain("真建仓待点头");
    expect(downloadFoldSummary(good())).toContain("判定待补");
    expect(downloadFoldSummary(good())).toContain("折叠须全量扫描核查");
    expect(downloadFoldSummary(good())).toContain("不自动折叠核查不永久删除");
    expect(downloadFoldSummary(good())).toContain("折叠不匹配须阻断");
  });

  it("boundary counts/formats/scopes/columns pass", () => {
    for (const format of ["manual", "scheduled", "point-in-time", "full"]) {
      const c = good(); c.fold_mode = format;
      expect(validateDownloadFoldClaim(c).ok).toBe(true);
    }
    for (const scope of ["brain", "user-data", "team", "system"]) {
      const c = good(); c.fold_scope = scope;
      expect(validateDownloadFoldClaim(c).ok).toBe(true);
    }
    const c = good();
    c.fold_count = 99999;
    c.checked_count = 99999;
    c.pending_count = 0;
    c.file_count = 99999;
    c.max_fold_mb = 1024;
    c.snapshot_retention_days = 3650;
    c.fold_copy_count = 2;
    c.columns = 2;
    c.sections[0].badge_count = 999;
    expect(validateDownloadFoldClaim(c).ok).toBe(true);
    expect(downloadFoldLayout(c)).toEqual(
      [["fold-overview", "fold-details"], ["fold-check"]]);
    expect(downloadFoldSummary(c)).toContain("示例折叠记录 99999");
    const lo = good();
    lo.max_fold_mb = 1;
    lo.snapshot_retention_days = 1;
    expect(validateDownloadFoldClaim(lo).ok).toBe(true);
  });

  it("out-of-range / non-integer / non-finite numbers rejected", () => {
    for (const bad of [-1, 100000, 1.5, "10", true, null,
      Number.NaN, Number.POSITIVE_INFINITY]) {
      const c = good(); c.fold_count = bad as never;
      expect(validateDownloadFoldClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 1025, 2.5, "100", false]) {
      const c = good(); c.max_fold_mb = bad as never;
      expect(validateDownloadFoldClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 3651, 1.5, "365", false]) {
      const c = good(); c.snapshot_retention_days = bad as never;
      expect(validateDownloadFoldClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 3, 1.5, "1", null]) {
      const c = good(); c.columns = bad as never;
      expect(validateDownloadFoldClaim(c).ok).toBe(false);
    }
    const format = good(); format.fold_mode = "Markdown";
    expect(validateDownloadFoldClaim(format).ok).toBe(false);
    const scope = good(); scope.fold_scope = "Knowledge";
    expect(validateDownloadFoldClaim(scope).ok).toBe(false);
  });

  it("non-boolean switches, locked active and open fold rejected", () => {
    for (const k of ["enabled", "example_data", "show_example_label",
      "fold_check_required", "encryption_required", "official_bite_required",
      "fold_opened", "fold_available"] as const) {
      const c = good(); c[k] = 1 as never;
      expect(validateDownloadFoldClaim(c).ok).toBe(false);
    }
    const locked = good();
    locked.active_section = "fold-view";
    expect(validateDownloadFoldClaim(locked).defects)
      .toContain("active-section-locked");
    const open = good();
    open.sections[3].locked = false;
    expect(validateDownloadFoldClaim(open).defects)
      .toContain("fold-view-not-locked");
    const unknown = good();
    unknown.active_section = "Cold-Overview";
    expect(validateDownloadFoldClaim(unknown).ok).toBe(false);
    const history = good();
    history.active_section = "fold-check";
    expect(validateDownloadFoldClaim(history).ok).toBe(true);
  });

  it("example/labels/opened/judgment pinned, counts reconcile", () => {
    const real = good(); real.data_source = "real-brain";
    expect(validateDownloadFoldClaim(real).defects)
      .toContain("data-source-not-example");
    const hidden = good(); hidden.show_example_label = false;
    expect(validateDownloadFoldClaim(hidden).defects)
      .toContain("example-label-hidden");
    const noLabels = good(); noLabels.fold_check_required = false;
    expect(validateDownloadFoldClaim(noLabels).defects)
      .toContain("fold-check-not-required");
    const noConfirm = good(); noConfirm.confirmation_required = false;
    expect(validateDownloadFoldClaim(noConfirm).defects)
      .toContain("confirmation-not-required");
    const noEnc = good(); noEnc.encryption_required = false;
    const keyStored = good(); keyStored.fold_full_scan_required = false;
    expect(validateDownloadFoldClaim(keyStored).defects).toContain("fold-compare-not-required");
    const mismatchBlocks = good(); mismatchBlocks.fold_mismatch_blocks_required = false;
    expect(validateDownloadFoldClaim(mismatchBlocks).defects).toContain("fold-mismatch-not-blocking");
    const plain = good(); plain.auto_fold_opened = true;
    expect(validateDownloadFoldClaim(plain).defects).toContain("auto-fold-opened");
    expect(validateDownloadFoldClaim(noEnc).defects)
      .toContain("encryption-not-required");
    const noBite = good(); noBite.official_bite_required = false;
    expect(validateDownloadFoldClaim(noBite).defects)
      .toContain("official-bite-not-required");
    const judged = good(); judged.judgment = "pass";
    expect(validateDownloadFoldClaim(judged).defects)
      .toContain("judgment-not-pending");
    const opened = good(); opened.fold_opened = true;
    expect(validateDownloadFoldClaim(opened).defects)
      .toContain("fold-claimed-opened");
    const upload = good(); upload.fold_available = true;
    expect(validateDownloadFoldClaim(upload).defects)
      .toContain("fold-claimed-available");
    const mismatch = good();
    mismatch.fold_count = 10;
    mismatch.checked_count = 3;
    mismatch.pending_count = 3;
    mismatch.file_count = 3;
    expect(validateDownloadFoldClaim(mismatch).defects)
      .toContain("checked-plus-pending-mismatch");
    const excessFiles = good();
    excessFiles.fold_count = 1; excessFiles.pending_count = 1;
    excessFiles.file_count = 1;
    expect(validateDownloadFoldClaim(excessFiles).defects)
      .toContain("files-exceed-checked");
    const noFiles = good();
    noFiles.fold_count = 2; noFiles.checked_count = 2;
    expect(validateDownloadFoldClaim(noFiles).defects)
      .toContain("checked-without-files");
    const off = good();
    off.enabled = false;
    off.fold_count = 1; off.pending_count = 1;
    expect(validateDownloadFoldClaim(off).ok).toBe(false);
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    for (const [k, v] of [["facade_ready", true], ["accepted", true],
      ["purchasable", true], ["price", 0], ["price", 9.9]] as const) {
      const c = good(); c[k] = v as never;
      expect(validateDownloadFoldClaim(c).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys rejected", () => {
    const missing = good() as unknown as Record<string, unknown>;
    delete missing.fold_count;
    expect(validateDownloadFoldClaim(missing).ok).toBe(false);
    const extra = { ...good(), extra_key: 1 };
    expect(validateDownloadFoldClaim(extra).ok).toBe(false);
    const homo = { ...good(), ["аccepted"]: false };
    expect(validateDownloadFoldClaim(homo).ok).toBe(false);
    const homoT = { ...good(), ["confіrm_count"]: 0 };
    expect(validateDownloadFoldClaim(homoT).ok).toBe(false);
    const homoD = { ...good(), ["ԁownload_fold_opened"]: false };
    expect(validateDownloadFoldClaim(homoD).ok).toBe(false);
    const zw = { ...good(), ["fold_count​"]: 0 };
    expect(validateDownloadFoldClaim(zw).ok).toBe(false);
    const fw = { ...good(), ["ｓnapshot_count"]: 0 };
    expect(validateDownloadFoldClaim(fw).ok).toBe(false);
    const sym = { ...good(), [Symbol("x")]: 1 };
    expect(validateDownloadFoldClaim(sym).ok).toBe(false);
    const entryBad = good();
    (entryBad.sections[0] as unknown as Record<string, unknown>)["lоcked"] = false;
    expect(validateDownloadFoldClaim(entryBad).ok).toBe(false);
  });

  it("section order/labels/count pinned", () => {
    const swapped = good();
    [swapped.sections[0], swapped.sections[1]] =
      [swapped.sections[1], swapped.sections[0]];
    expect(validateDownloadFoldClaim(swapped).ok).toBe(false);
    const relabel = good();
    relabel.sections[2].label_zh = "记录";
    expect(validateDownloadFoldClaim(relabel).ok).toBe(false);
    const short = good();
    short.sections = short.sections.slice(0, 3);
    expect(validateDownloadFoldClaim(short).ok).toBe(false);
  });

  it("non-object fail-closed, disabled empty layout/summary", () => {
    for (const bad of [null, 42, "x", [], true]) {
      expect(validateDownloadFoldClaim(bad).ok).toBe(false);
    }
    const off = good(); off.enabled = false;
    expect(validateDownloadFoldClaim(off).ok).toBe(true);
    expect(downloadFoldLayout(off)).toEqual([]);
    expect(downloadFoldSummary(off)).toBe("");
    expect(downloadFoldLayout(null)).toEqual([]);
    expect(downloadFoldSummary("x")).toBe("");
  });

  it("plan strict opts, pending recomputed, reducedMotion", () => {
    const p = planCockpitDownloadFold({
      foldCount: 25, checkedCount: 10, fileCount: 10,
      foldMode: "point-in-time", foldScope: "user-data", snapshotRetentionDays: 900, columns: 2,
    });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.claim.pending_count).toBe(15);
      expect(p.summary_zh).toContain("待处理 15");
      expect(p.summary_zh).toContain("下载折叠未开通");
      expect(p.price).toBeNull();
      expect(p.purchasable).toBe(false);
    }
    expect(planCockpitDownloadFold(
      { foldCount: 2, checkedCount: 5, fileCount: 5 }).ok)
      .toBe(false);
    expect(planCockpitDownloadFold(
      { foldCount: 5, checkedCount: 5 }).ok).toBe(false);
    expect(planCockpitDownloadFold(
      { foldCount: 5, fileCount: 1 }).ok).toBe(false);
    expect(planCockpitDownloadFold(
      { bogus: 1 } as never).ok).toBe(false);
    expect(planCockpitDownloadFold(
      { reducedMotion: 1 } as never).ok).toBe(false);
    const still = planCockpitDownloadFold(
      { foldCount: 10, checkedCount: 10, fileCount: 10,
        reducedMotion: true });
    expect(still.ok).toBe(true);
    if (still.ok) {
      expect(still.layout).toEqual([]);
      expect(still.claim.fold_count).toBe(0);
      expect(still.claim.file_count).toBe(0);
    }
  });
  it("lifecycle pins: source checked, point copies<=2, no future point, 30d recovery", () => {
    for (const k of ["immutable_purchased", "delete_source_after_fold", "overwrite_existing"] as const) {
      const c = good(); c[k] = true;
      expect(validateDownloadFoldClaim(c).ok).toBe(false);
    }
    for (const k of ["source_retained", "export_offered",
      "configurable", "encryption_required", "fold_full_scan_required", "fold_mismatch_blocks_required"] as const) {
      const c = good(); c[k] = false;
      expect(validateDownloadFoldClaim(c).ok).toBe(false);
    }
    const excess = good(); excess.fold_copy_count = 3;
    expect(validateDownloadFoldClaim(excess).ok).toBe(false);
    const noChecksumed = good(); noChecksumed.fold_copy_count = 1;
    expect(validateDownloadFoldClaim(noChecksumed).defects)
      .toContain("fold-copy-without-checked");
    const rec = good(); rec.recovery_window_days = 29;
    expect(validateDownloadFoldClaim(rec).ok).toBe(false);
    const tg = good(); tg.storage_provider = "telegram";
    expect(validateDownloadFoldClaim(tg).defects)
      .toContain("storage-provider-not-cloudflare-r2");
    const gh = good(); gh.storage_provider = "github";
    expect(validateDownloadFoldClaim(gh).ok).toBe(false);
    const wh = good(); wh.warehouse_created = true;
    expect(validateDownloadFoldClaim(wh).defects)
      .toContain("warehouse-claimed-created");
    const nod = good(); nod.real_creation_requires_james_nod = false;
    expect(validateDownloadFoldClaim(nod).defects)
      .toContain("real-creation-nod-not-pinned");
    expect(planCockpitDownloadFold(
      { foldCount: 2, checkedCount: 2, fileCount: 2, foldCopyCount: 2 }).ok).toBe(true);
    expect(planCockpitDownloadFold(
      { foldCopyCount: 3 }).ok).toBe(false);
    const future = good(); future.future_point_allowed = true;
    expect(validateDownloadFoldClaim(future).defects)
      .toContain("future-point-claimed-allowed");
    const noPoint = good(); noPoint.point_in_time_required = false;
    expect(validateDownloadFoldClaim(noPoint).defects)
      .toContain("point-in-time-not-required");
    const old = good(); old.fold_age_days = 366;
    expect(validateDownloadFoldClaim(old).defects)
      .toContain("point-older-than-retention");
    const neg = good(); neg.fold_age_days = -1;
    expect(validateDownloadFoldClaim(neg).ok).toBe(false);
    expect(planCockpitDownloadFold({ foldAgeDays: 30 }).ok).toBe(true);
    expect(planCockpitDownloadFold({ foldAgeDays: 9999 }).ok).toBe(false);
  });

  it("fold pct: null without records, exact percent otherwise", () => {
    expect(downloadFoldPct(good())).toBeNull();
    const c = good();
    c.fold_count = 4; c.checked_count = 1; c.pending_count = 3;
    c.file_count = 1;
    expect(validateDownloadFoldClaim(c).ok).toBe(true);
    expect(downloadFoldPct(c)).toBe(25);
    const bad = good(); bad.fold_count = 2;
    expect(downloadFoldPct(bad)).toBeNull();
    expect(downloadFoldPct(null)).toBeNull();
  });

  it("fold-specific pins: normalization/single/idempotent/comparison, loose/alternate rejected", () => {
    const c = currentDownloadFoldClaim();
    expect(c.fold_form_pinned_required).toBe(true);
    expect(c.fold_idempotent_required).toBe(true);
    expect(c.fold_table_pinned_required).toBe(true);
    expect(c.fold_collision_not_ignored_required).toBe(true);
    expect(c.fold_noncanonical_rejected_required).toBe(true);
    expect(c.fold_case_separator_order_pinned_required).toBe(true);
    expect(c.fold_loose_compare_opened).toBe(false);
    expect(c.fold_noncanonical_allowed_opened).toBe(false);
    expect(c.fold_mismatch_ignored_opened).toBe(false);
    expect(c.fold_original_preserved_required).toBe(true);
    expect(c.fold_not_secret_required).toBe(true);
    expect(c.fold_zero_width_stripped_required).toBe(true);
    expect(c.fold_whitespace_trimmed_required).toBe(true);
    expect(c.fold_homoglyph_folded_required).toBe(true);
    expect(c.fold_case_folded_required).toBe(true);
    expect(c.fold_compare_only_required).toBe(true);
    expect(c.fold_value_mutated_opened).toBe(false);
    expect(c.fold_freeform_opened).toBe(false);
    expect(c.fold_whitespace_allowed_opened).toBe(false);
    expect(c.fold_homoglyph_allowed_opened).toBe(false);
    for (const k of ["fold_form_pinned_required",
      "fold_idempotent_required", "fold_table_pinned_required",
      "fold_collision_not_ignored_required", "fold_noncanonical_rejected_required",
      "fold_case_separator_order_pinned_required",
      "fold_original_preserved_required", "fold_not_secret_required",
      "fold_zero_width_stripped_required", "fold_whitespace_trimmed_required", "fold_homoglyph_folded_required", "fold_case_folded_required", "fold_compare_only_required"] as const) {
      expect(validateDownloadFoldClaim({ ...c, [k]: false }).ok).toBe(false);
    }
    for (const k of ["fold_loose_compare_opened",
      "fold_noncanonical_allowed_opened", "fold_mismatch_ignored_opened",
      "fold_value_mutated_opened",
      "fold_freeform_opened", "fold_whitespace_allowed_opened", "fold_homoglyph_allowed_opened"] as const) {
      expect(validateDownloadFoldClaim({ ...c, [k]: true }).ok).toBe(false);
    }
    expect(downloadFoldSummary(c)).toContain("形式钉死 NFKC");
    expect(downloadFoldSummary(c)).toContain("零宽须剥离");
    expect(downloadFoldSummary(c)).toContain("首尾空白须修剪");
    expect(downloadFoldSummary(c)).toContain("同形字须折叠");
    expect(downloadFoldSummary(c)).toContain("大小写须折叠");
    expect(downloadFoldSummary(c)).toContain("折叠须幂等");
    expect(downloadFoldSummary(c)).toContain("原值须保留不改写");
    expect(downloadFoldSummary(c)).toContain("只供比对");
    expect(downloadFoldSummary(c)).toContain("不是秘密不能单独鉴权");
    expect(downloadFoldSummary(c)).toContain("不许空白同形字自由形式");
  });
});
