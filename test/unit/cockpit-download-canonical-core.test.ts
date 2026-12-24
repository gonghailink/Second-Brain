import { describe, expect, it } from "vitest";
import {
  currentDownloadCanonicalClaim,
  downloadCanonicalLayout,
  downloadCanonicalPct,
  downloadCanonicalSummary,
  planCockpitDownloadCanonical,
  validateDownloadCanonicalClaim,
} from "../../src/lib/cockpit-download-canonical-core";

const good = () => structuredClone(currentDownloadCanonicalClaim());

describe("cockpit-download-canonical-core strict validation", () => {
  it("current claim passes, layout and summary labelled not-opened", () => {
    expect(validateDownloadCanonicalClaim(good()).ok).toBe(true);
    expect(downloadCanonicalLayout(good())).toEqual(
      [["canonical-overview"], ["canonical-details"], ["canonical-check"]]);
    expect(downloadCanonicalSummary(good())).toContain("规范形式总览");
    expect(downloadCanonicalSummary(good())).toContain("暂无规范形式记录");
    expect(downloadCanonicalSummary(good())).toContain("下载规范形式未开通");
    expect(downloadCanonicalSummary(good())).toContain("R2加密冷仓至多两份");
    expect(downloadCanonicalSummary(good())).toContain("真建仓待点头");
    expect(downloadCanonicalSummary(good())).toContain("判定待补");
    expect(downloadCanonicalSummary(good())).toContain("规范形式须全量扫描核查");
    expect(downloadCanonicalSummary(good())).toContain("不自动规范化核查不永久删除");
    expect(downloadCanonicalSummary(good())).toContain("规范形式不匹配须阻断");
  });

  it("boundary counts/formats/scopes/columns pass", () => {
    for (const format of ["manual", "scheduled", "point-in-time", "full"]) {
      const c = good(); c.canonical_mode = format;
      expect(validateDownloadCanonicalClaim(c).ok).toBe(true);
    }
    for (const scope of ["brain", "user-data", "team", "system"]) {
      const c = good(); c.canonical_scope = scope;
      expect(validateDownloadCanonicalClaim(c).ok).toBe(true);
    }
    const c = good();
    c.canonical_count = 99999;
    c.checked_count = 99999;
    c.pending_count = 0;
    c.file_count = 99999;
    c.max_canonical_mb = 1024;
    c.snapshot_retention_days = 3650;
    c.canonical_copy_count = 2;
    c.columns = 2;
    c.sections[0].badge_count = 999;
    expect(validateDownloadCanonicalClaim(c).ok).toBe(true);
    expect(downloadCanonicalLayout(c)).toEqual(
      [["canonical-overview", "canonical-details"], ["canonical-check"]]);
    expect(downloadCanonicalSummary(c)).toContain("示例规范形式记录 99999");
    const lo = good();
    lo.max_canonical_mb = 1;
    lo.snapshot_retention_days = 1;
    expect(validateDownloadCanonicalClaim(lo).ok).toBe(true);
  });

  it("out-of-range / non-integer / non-finite numbers rejected", () => {
    for (const bad of [-1, 100000, 1.5, "10", true, null,
      Number.NaN, Number.POSITIVE_INFINITY]) {
      const c = good(); c.canonical_count = bad as never;
      expect(validateDownloadCanonicalClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 1025, 2.5, "100", false]) {
      const c = good(); c.max_canonical_mb = bad as never;
      expect(validateDownloadCanonicalClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 3651, 1.5, "365", false]) {
      const c = good(); c.snapshot_retention_days = bad as never;
      expect(validateDownloadCanonicalClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 3, 1.5, "1", null]) {
      const c = good(); c.columns = bad as never;
      expect(validateDownloadCanonicalClaim(c).ok).toBe(false);
    }
    const format = good(); format.canonical_mode = "Markdown";
    expect(validateDownloadCanonicalClaim(format).ok).toBe(false);
    const scope = good(); scope.canonical_scope = "Knowledge";
    expect(validateDownloadCanonicalClaim(scope).ok).toBe(false);
  });

  it("non-boolean switches, locked active and open canonical rejected", () => {
    for (const k of ["enabled", "example_data", "show_example_label",
      "canonical_check_required", "encryption_required", "official_bite_required",
      "canonical_opened", "canonical_available"] as const) {
      const c = good(); c[k] = 1 as never;
      expect(validateDownloadCanonicalClaim(c).ok).toBe(false);
    }
    const locked = good();
    locked.active_section = "canonical-view";
    expect(validateDownloadCanonicalClaim(locked).defects)
      .toContain("active-section-locked");
    const open = good();
    open.sections[3].locked = false;
    expect(validateDownloadCanonicalClaim(open).defects)
      .toContain("canonical-view-not-locked");
    const unknown = good();
    unknown.active_section = "Cold-Overview";
    expect(validateDownloadCanonicalClaim(unknown).ok).toBe(false);
    const history = good();
    history.active_section = "canonical-check";
    expect(validateDownloadCanonicalClaim(history).ok).toBe(true);
  });

  it("example/labels/opened/judgment pinned, counts reconcile", () => {
    const real = good(); real.data_source = "real-brain";
    expect(validateDownloadCanonicalClaim(real).defects)
      .toContain("data-source-not-example");
    const hidden = good(); hidden.show_example_label = false;
    expect(validateDownloadCanonicalClaim(hidden).defects)
      .toContain("example-label-hidden");
    const noLabels = good(); noLabels.canonical_check_required = false;
    expect(validateDownloadCanonicalClaim(noLabels).defects)
      .toContain("canonical-check-not-required");
    const noConfirm = good(); noConfirm.confirmation_required = false;
    expect(validateDownloadCanonicalClaim(noConfirm).defects)
      .toContain("confirmation-not-required");
    const noEnc = good(); noEnc.encryption_required = false;
    const keyStored = good(); keyStored.canonical_full_scan_required = false;
    expect(validateDownloadCanonicalClaim(keyStored).defects).toContain("canonical-compare-not-required");
    const mismatchBlocks = good(); mismatchBlocks.canonical_mismatch_blocks_required = false;
    expect(validateDownloadCanonicalClaim(mismatchBlocks).defects).toContain("canonical-mismatch-not-blocking");
    const plain = good(); plain.auto_canonical_opened = true;
    expect(validateDownloadCanonicalClaim(plain).defects).toContain("auto-canonical-opened");
    expect(validateDownloadCanonicalClaim(noEnc).defects)
      .toContain("encryption-not-required");
    const noBite = good(); noBite.official_bite_required = false;
    expect(validateDownloadCanonicalClaim(noBite).defects)
      .toContain("official-bite-not-required");
    const judged = good(); judged.judgment = "pass";
    expect(validateDownloadCanonicalClaim(judged).defects)
      .toContain("judgment-not-pending");
    const opened = good(); opened.canonical_opened = true;
    expect(validateDownloadCanonicalClaim(opened).defects)
      .toContain("canonical-claimed-opened");
    const upload = good(); upload.canonical_available = true;
    expect(validateDownloadCanonicalClaim(upload).defects)
      .toContain("canonical-claimed-available");
    const mismatch = good();
    mismatch.canonical_count = 10;
    mismatch.checked_count = 3;
    mismatch.pending_count = 3;
    mismatch.file_count = 3;
    expect(validateDownloadCanonicalClaim(mismatch).defects)
      .toContain("checked-plus-pending-mismatch");
    const excessFiles = good();
    excessFiles.canonical_count = 1; excessFiles.pending_count = 1;
    excessFiles.file_count = 1;
    expect(validateDownloadCanonicalClaim(excessFiles).defects)
      .toContain("files-exceed-checked");
    const noFiles = good();
    noFiles.canonical_count = 2; noFiles.checked_count = 2;
    expect(validateDownloadCanonicalClaim(noFiles).defects)
      .toContain("checked-without-files");
    const off = good();
    off.enabled = false;
    off.canonical_count = 1; off.pending_count = 1;
    expect(validateDownloadCanonicalClaim(off).ok).toBe(false);
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    for (const [k, v] of [["facade_ready", true], ["accepted", true],
      ["purchasable", true], ["price", 0], ["price", 9.9]] as const) {
      const c = good(); c[k] = v as never;
      expect(validateDownloadCanonicalClaim(c).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys rejected", () => {
    const missing = good() as unknown as Record<string, unknown>;
    delete missing.canonical_count;
    expect(validateDownloadCanonicalClaim(missing).ok).toBe(false);
    const extra = { ...good(), extra_key: 1 };
    expect(validateDownloadCanonicalClaim(extra).ok).toBe(false);
    const homo = { ...good(), ["аccepted"]: false };
    expect(validateDownloadCanonicalClaim(homo).ok).toBe(false);
    const homoT = { ...good(), ["confіrm_count"]: 0 };
    expect(validateDownloadCanonicalClaim(homoT).ok).toBe(false);
    const homoD = { ...good(), ["ԁownload_canonical_opened"]: false };
    expect(validateDownloadCanonicalClaim(homoD).ok).toBe(false);
    const zw = { ...good(), ["canonical_count​"]: 0 };
    expect(validateDownloadCanonicalClaim(zw).ok).toBe(false);
    const fw = { ...good(), ["ｓnapshot_count"]: 0 };
    expect(validateDownloadCanonicalClaim(fw).ok).toBe(false);
    const sym = { ...good(), [Symbol("x")]: 1 };
    expect(validateDownloadCanonicalClaim(sym).ok).toBe(false);
    const entryBad = good();
    (entryBad.sections[0] as unknown as Record<string, unknown>)["lоcked"] = false;
    expect(validateDownloadCanonicalClaim(entryBad).ok).toBe(false);
  });

  it("section order/labels/count pinned", () => {
    const swapped = good();
    [swapped.sections[0], swapped.sections[1]] =
      [swapped.sections[1], swapped.sections[0]];
    expect(validateDownloadCanonicalClaim(swapped).ok).toBe(false);
    const relabel = good();
    relabel.sections[2].label_zh = "记录";
    expect(validateDownloadCanonicalClaim(relabel).ok).toBe(false);
    const short = good();
    short.sections = short.sections.slice(0, 3);
    expect(validateDownloadCanonicalClaim(short).ok).toBe(false);
  });

  it("non-object fail-closed, disabled empty layout/summary", () => {
    for (const bad of [null, 42, "x", [], true]) {
      expect(validateDownloadCanonicalClaim(bad).ok).toBe(false);
    }
    const off = good(); off.enabled = false;
    expect(validateDownloadCanonicalClaim(off).ok).toBe(true);
    expect(downloadCanonicalLayout(off)).toEqual([]);
    expect(downloadCanonicalSummary(off)).toBe("");
    expect(downloadCanonicalLayout(null)).toEqual([]);
    expect(downloadCanonicalSummary("x")).toBe("");
  });

  it("plan strict opts, pending recomputed, reducedMotion", () => {
    const p = planCockpitDownloadCanonical({
      canonicalCount: 25, checkedCount: 10, fileCount: 10,
      canonicalMode: "point-in-time", canonicalScope: "user-data", snapshotRetentionDays: 900, columns: 2,
    });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.claim.pending_count).toBe(15);
      expect(p.summary_zh).toContain("待处理 15");
      expect(p.summary_zh).toContain("下载规范形式未开通");
      expect(p.price).toBeNull();
      expect(p.purchasable).toBe(false);
    }
    expect(planCockpitDownloadCanonical(
      { canonicalCount: 2, checkedCount: 5, fileCount: 5 }).ok)
      .toBe(false);
    expect(planCockpitDownloadCanonical(
      { canonicalCount: 5, checkedCount: 5 }).ok).toBe(false);
    expect(planCockpitDownloadCanonical(
      { canonicalCount: 5, fileCount: 1 }).ok).toBe(false);
    expect(planCockpitDownloadCanonical(
      { bogus: 1 } as never).ok).toBe(false);
    expect(planCockpitDownloadCanonical(
      { reducedMotion: 1 } as never).ok).toBe(false);
    const still = planCockpitDownloadCanonical(
      { canonicalCount: 10, checkedCount: 10, fileCount: 10,
        reducedMotion: true });
    expect(still.ok).toBe(true);
    if (still.ok) {
      expect(still.layout).toEqual([]);
      expect(still.claim.canonical_count).toBe(0);
      expect(still.claim.file_count).toBe(0);
    }
  });
  it("lifecycle pins: source checked, point copies<=2, no future point, 30d recovery", () => {
    for (const k of ["immutable_purchased", "delete_source_after_canonical", "overwrite_existing"] as const) {
      const c = good(); c[k] = true;
      expect(validateDownloadCanonicalClaim(c).ok).toBe(false);
    }
    for (const k of ["source_retained", "export_offered",
      "configurable", "encryption_required", "canonical_full_scan_required", "canonical_mismatch_blocks_required"] as const) {
      const c = good(); c[k] = false;
      expect(validateDownloadCanonicalClaim(c).ok).toBe(false);
    }
    const excess = good(); excess.canonical_copy_count = 3;
    expect(validateDownloadCanonicalClaim(excess).ok).toBe(false);
    const noChecksumed = good(); noChecksumed.canonical_copy_count = 1;
    expect(validateDownloadCanonicalClaim(noChecksumed).defects)
      .toContain("canonical-copy-without-checked");
    const rec = good(); rec.recovery_window_days = 29;
    expect(validateDownloadCanonicalClaim(rec).ok).toBe(false);
    const tg = good(); tg.storage_provider = "telegram";
    expect(validateDownloadCanonicalClaim(tg).defects)
      .toContain("storage-provider-not-cloudflare-r2");
    const gh = good(); gh.storage_provider = "github";
    expect(validateDownloadCanonicalClaim(gh).ok).toBe(false);
    const wh = good(); wh.warehouse_created = true;
    expect(validateDownloadCanonicalClaim(wh).defects)
      .toContain("warehouse-claimed-created");
    const nod = good(); nod.real_creation_requires_james_nod = false;
    expect(validateDownloadCanonicalClaim(nod).defects)
      .toContain("real-creation-nod-not-pinned");
    expect(planCockpitDownloadCanonical(
      { canonicalCount: 2, checkedCount: 2, fileCount: 2, canonicalCopyCount: 2 }).ok).toBe(true);
    expect(planCockpitDownloadCanonical(
      { canonicalCopyCount: 3 }).ok).toBe(false);
    const future = good(); future.future_point_allowed = true;
    expect(validateDownloadCanonicalClaim(future).defects)
      .toContain("future-point-claimed-allowed");
    const noPoint = good(); noPoint.point_in_time_required = false;
    expect(validateDownloadCanonicalClaim(noPoint).defects)
      .toContain("point-in-time-not-required");
    const old = good(); old.canonical_age_days = 366;
    expect(validateDownloadCanonicalClaim(old).defects)
      .toContain("point-older-than-retention");
    const neg = good(); neg.canonical_age_days = -1;
    expect(validateDownloadCanonicalClaim(neg).ok).toBe(false);
    expect(planCockpitDownloadCanonical({ canonicalAgeDays: 30 }).ok).toBe(true);
    expect(planCockpitDownloadCanonical({ canonicalAgeDays: 9999 }).ok).toBe(false);
  });

  it("canonical pct: null without records, exact percent otherwise", () => {
    expect(downloadCanonicalPct(good())).toBeNull();
    const c = good();
    c.canonical_count = 4; c.checked_count = 1; c.pending_count = 3;
    c.file_count = 1;
    expect(validateDownloadCanonicalClaim(c).ok).toBe(true);
    expect(downloadCanonicalPct(c)).toBe(25);
    const bad = good(); bad.canonical_count = 2;
    expect(downloadCanonicalPct(bad)).toBeNull();
    expect(downloadCanonicalPct(null)).toBeNull();
  });

  it("canonical-specific pins: normalization/single/idempotent/comparison, loose/alternate rejected", () => {
    const c = currentDownloadCanonicalClaim();
    expect(c.canonical_normalization_pinned_required).toBe(true);
    expect(c.canonical_idempotent_required).toBe(true);
    expect(c.canonical_single_form_required).toBe(true);
    expect(c.canonical_comparison_required).toBe(true);
    expect(c.canonical_noncanonical_rejected_required).toBe(true);
    expect(c.canonical_case_separator_order_pinned_required).toBe(true);
    expect(c.canonical_loose_compare_opened).toBe(false);
    expect(c.canonical_noncanonical_allowed_opened).toBe(false);
    expect(c.canonical_mismatch_ignored_opened).toBe(false);
    expect(c.canonical_original_preserved_required).toBe(true);
    expect(c.canonical_not_secret_required).toBe(true);
    expect(c.canonical_value_mutated_opened).toBe(false);
    for (const k of ["canonical_normalization_pinned_required",
      "canonical_idempotent_required", "canonical_single_form_required",
      "canonical_comparison_required", "canonical_noncanonical_rejected_required",
      "canonical_case_separator_order_pinned_required",
      "canonical_original_preserved_required", "canonical_not_secret_required"] as const) {
      expect(validateDownloadCanonicalClaim({ ...c, [k]: false }).ok).toBe(false);
    }
    for (const k of ["canonical_loose_compare_opened",
      "canonical_noncanonical_allowed_opened", "canonical_mismatch_ignored_opened",
      "canonical_value_mutated_opened"] as const) {
      expect(validateDownloadCanonicalClaim({ ...c, [k]: true }).ok).toBe(false);
    }
    expect(downloadCanonicalSummary(c)).toContain("规范化规则须钉死");
    expect(downloadCanonicalSummary(c)).toContain("唯一规范形式");
    expect(downloadCanonicalSummary(c)).toContain("规范化须幂等");
    expect(downloadCanonicalSummary(c)).toContain("比较只认规范形式");
    expect(downloadCanonicalSummary(c)).toContain("非规范形式须拒");
    expect(downloadCanonicalSummary(c)).toContain("大小写分隔符字段顺序须钉死");
    expect(downloadCanonicalSummary(c)).toContain("不许宽松比较");
    expect(downloadCanonicalSummary(c)).toContain("不许替代形式");
    expect(downloadCanonicalSummary(c)).toContain("原值须保留不改写");
    expect(downloadCanonicalSummary(c)).toContain("规范形式不是秘密不能单独鉴权");
  });
});
