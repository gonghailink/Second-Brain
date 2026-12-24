import { describe, expect, it } from "vitest";
import {
  currentDownloadIndexClaim,
  downloadIndexLayout,
  downloadIndexPct,
  downloadIndexSummary,
  planCockpitDownloadIndex,
  validateDownloadIndexClaim,
} from "../../src/lib/cockpit-download-index-core";

const good = () => structuredClone(currentDownloadIndexClaim());

describe("cockpit-download-index-core strict validation", () => {
  it("current claim passes, layout and summary labelled not-opened", () => {
    expect(validateDownloadIndexClaim(good()).ok).toBe(true);
    expect(downloadIndexLayout(good())).toEqual(
      [["index-overview"], ["index-details"], ["index-check"]]);
    expect(downloadIndexSummary(good())).toContain("索引总览");
    expect(downloadIndexSummary(good())).toContain("暂无索引记录");
    expect(downloadIndexSummary(good())).toContain("下载索引未开通");
    expect(downloadIndexSummary(good())).toContain("R2加密冷仓至多两份");
    expect(downloadIndexSummary(good())).toContain("真建仓待点头");
    expect(downloadIndexSummary(good())).toContain("判定待补");
    expect(downloadIndexSummary(good())).toContain("索引须覆盖全部条目顺序不可乱序号不许缺口不许跳过校验不许改写索引");
    expect(downloadIndexSummary(good())).toContain("不自动建索引不永久删除");
    expect(downloadIndexSummary(good())).toContain("索引不匹配须阻断");
    expect(downloadIndexSummary(good())).toContain("索引须带哈希核对");
    expect(downloadIndexSummary(good())).toContain("索引不可篡改");
    expect(downloadIndexSummary(good())).toContain("索引须覆盖全部条目顺序不可乱序号不许缺口不许跳过校验");
    expect(downloadIndexSummary(good())).toContain("索引须重算比对");
  });

  it("boundary counts/formats/scopes/columns pass", () => {
    for (const format of ["manual", "scheduled", "point-in-time", "full"]) {
      const c = good(); c.index_mode = format;
      expect(validateDownloadIndexClaim(c).ok).toBe(true);
    }
    for (const scope of ["brain", "user-data", "team", "system"]) {
      const c = good(); c.index_scope = scope;
      expect(validateDownloadIndexClaim(c).ok).toBe(true);
    }
    const c = good();
    c.index_count = 99999;
    c.indexed_count = 99999;
    c.pending_count = 0;
    c.file_count = 99999;
    c.max_index_mb = 1024;
    c.snapshot_retention_days = 3650;
    c.index_copy_count = 2;
    c.columns = 2;
    c.sections[0].badge_count = 999;
    expect(validateDownloadIndexClaim(c).ok).toBe(true);
    expect(downloadIndexLayout(c)).toEqual(
      [["index-overview", "index-details"], ["index-check"]]);
    expect(downloadIndexSummary(c)).toContain("示例索引记录 99999");
    const lo = good();
    lo.max_index_mb = 1;
    lo.snapshot_retention_days = 1;
    expect(validateDownloadIndexClaim(lo).ok).toBe(true);
  });

  it("out-of-range / non-integer / non-finite numbers rejected", () => {
    for (const bad of [-1, 100000, 1.5, "10", true, null,
      Number.NaN, Number.POSITIVE_INFINITY]) {
      const c = good(); c.index_count = bad as never;
      expect(validateDownloadIndexClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 1025, 2.5, "100", false]) {
      const c = good(); c.max_index_mb = bad as never;
      expect(validateDownloadIndexClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 3651, 1.5, "365", false]) {
      const c = good(); c.snapshot_retention_days = bad as never;
      expect(validateDownloadIndexClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 3, 1.5, "1", null]) {
      const c = good(); c.columns = bad as never;
      expect(validateDownloadIndexClaim(c).ok).toBe(false);
    }
    const format = good(); format.index_mode = "Markdown";
    expect(validateDownloadIndexClaim(format).ok).toBe(false);
    const scope = good(); scope.index_scope = "Knowledge";
    expect(validateDownloadIndexClaim(scope).ok).toBe(false);
  });

  it("non-boolean switches, locked active and open index rejected", () => {
    for (const k of ["enabled", "example_data", "show_example_label",
      "integrity_check_required", "encryption_required", "official_bite_required",
      "index_opened", "index_available"] as const) {
      const c = good(); c[k] = 1 as never;
      expect(validateDownloadIndexClaim(c).ok).toBe(false);
    }
    const locked = good();
    locked.active_section = "index-view";
    expect(validateDownloadIndexClaim(locked).defects)
      .toContain("active-section-locked");
    const open = good();
    open.sections[3].locked = false;
    expect(validateDownloadIndexClaim(open).defects)
      .toContain("index-view-not-locked");
    const unknown = good();
    unknown.active_section = "Cold-Overview";
    expect(validateDownloadIndexClaim(unknown).ok).toBe(false);
    const history = good();
    history.active_section = "index-check";
    expect(validateDownloadIndexClaim(history).ok).toBe(true);
  });

  it("example/labels/opened/judgment pinned, counts reconcile", () => {
    const real = good(); real.data_source = "real-brain";
    expect(validateDownloadIndexClaim(real).defects)
      .toContain("data-source-not-example");
    const hidden = good(); hidden.show_example_label = false;
    expect(validateDownloadIndexClaim(hidden).defects)
      .toContain("example-label-hidden");
    const noLabels = good(); noLabels.integrity_check_required = false;
    expect(validateDownloadIndexClaim(noLabels).defects)
      .toContain("index-check-not-required");
    const noConfirm = good(); noConfirm.confirmation_required = false;
    expect(validateDownloadIndexClaim(noConfirm).defects)
      .toContain("confirmation-not-required");
    const noEnc = good(); noEnc.encryption_required = false;
    const keyStored = good(); keyStored.index_coverage_required = false;
    expect(validateDownloadIndexClaim(keyStored).defects).toContain("index-coverage-incomplete");
    const prevHash = good(); prevHash.index_no_gap_required = false;
    expect(validateDownloadIndexClaim(prevHash).defects).toContain("index-gap-ignored");
    const mismatchBlocks = good(); mismatchBlocks.index_mismatch_blocks_required = false;
    expect(validateDownloadIndexClaim(mismatchBlocks).defects).toContain("index-mismatch-not-blocking");
    const plain = good(); plain.auto_index_opened = true;
    expect(validateDownloadIndexClaim(plain).defects).toContain("auto-index-opened");
    const sampling = good(); sampling.index_rewrite_opened = true;
    expect(validateDownloadIndexClaim(sampling).defects).toContain("index-rewrite-opened");
    const noIndex = good(); noIndex.index_hash_required = false;
    expect(validateDownloadIndexClaim(noIndex).defects).toContain("index-hash-not-required");
    const noPrev = good(); noPrev.index_recompute_required = false;
    expect(validateDownloadIndexClaim(noPrev).defects).toContain("index-recompute-not-required");
    const mutable = good(); mutable.index_immutable_required = false;
    expect(validateDownloadIndexClaim(mutable).defects).toContain("index-not-immutable");
    expect(validateDownloadIndexClaim(noEnc).defects)
      .toContain("encryption-not-required");
    const noBite = good(); noBite.official_bite_required = false;
    expect(validateDownloadIndexClaim(noBite).defects)
      .toContain("official-bite-not-required");
    const judged = good(); judged.judgment = "pass";
    expect(validateDownloadIndexClaim(judged).defects)
      .toContain("judgment-not-pending");
    const opened = good(); opened.index_opened = true;
    expect(validateDownloadIndexClaim(opened).defects)
      .toContain("index-claimed-opened");
    const upload = good(); upload.index_available = true;
    expect(validateDownloadIndexClaim(upload).defects)
      .toContain("index-claimed-available");
    const mismatch = good();
    mismatch.index_count = 10;
    mismatch.indexed_count = 3;
    mismatch.pending_count = 3;
    mismatch.file_count = 3;
    expect(validateDownloadIndexClaim(mismatch).defects)
      .toContain("indexed-plus-pending-mismatch");
    const excessFiles = good();
    excessFiles.index_count = 1; excessFiles.pending_count = 1;
    excessFiles.file_count = 1;
    expect(validateDownloadIndexClaim(excessFiles).defects)
      .toContain("files-exceed-indexed");
    const noFiles = good();
    noFiles.index_count = 2; noFiles.indexed_count = 2;
    expect(validateDownloadIndexClaim(noFiles).defects)
      .toContain("indexed-without-files");
    const off = good();
    off.enabled = false;
    off.index_count = 1; off.pending_count = 1;
    expect(validateDownloadIndexClaim(off).ok).toBe(false);
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    for (const [k, v] of [["facade_ready", true], ["accepted", true],
      ["purchasable", true], ["price", 0], ["price", 9.9]] as const) {
      const c = good(); c[k] = v as never;
      expect(validateDownloadIndexClaim(c).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys rejected", () => {
    const missing = good() as unknown as Record<string, unknown>;
    delete missing.index_count;
    expect(validateDownloadIndexClaim(missing).ok).toBe(false);
    const extra = { ...good(), extra_key: 1 };
    expect(validateDownloadIndexClaim(extra).ok).toBe(false);
    const homo = { ...good(), ["аccepted"]: false };
    expect(validateDownloadIndexClaim(homo).ok).toBe(false);
    const homoT = { ...good(), ["confіrm_count"]: 0 };
    expect(validateDownloadIndexClaim(homoT).ok).toBe(false);
    const homoD = { ...good(), ["ԁownload_index_opened"]: false };
    expect(validateDownloadIndexClaim(homoD).ok).toBe(false);
    const zw = { ...good(), ["index_count​"]: 0 };
    expect(validateDownloadIndexClaim(zw).ok).toBe(false);
    const fw = { ...good(), ["ｓnapshot_count"]: 0 };
    expect(validateDownloadIndexClaim(fw).ok).toBe(false);
    const sym = { ...good(), [Symbol("x")]: 1 };
    expect(validateDownloadIndexClaim(sym).ok).toBe(false);
    const entryBad = good();
    (entryBad.sections[0] as unknown as Record<string, unknown>)["lоcked"] = false;
    expect(validateDownloadIndexClaim(entryBad).ok).toBe(false);
  });

  it("section order/labels/count pinned", () => {
    const swapped = good();
    [swapped.sections[0], swapped.sections[1]] =
      [swapped.sections[1], swapped.sections[0]];
    expect(validateDownloadIndexClaim(swapped).ok).toBe(false);
    const relabel = good();
    relabel.sections[2].label_zh = "记录";
    expect(validateDownloadIndexClaim(relabel).ok).toBe(false);
    const short = good();
    short.sections = short.sections.slice(0, 3);
    expect(validateDownloadIndexClaim(short).ok).toBe(false);
  });

  it("non-object fail-closed, disabled empty layout/summary", () => {
    for (const bad of [null, 42, "x", [], true]) {
      expect(validateDownloadIndexClaim(bad).ok).toBe(false);
    }
    const off = good(); off.enabled = false;
    expect(validateDownloadIndexClaim(off).ok).toBe(true);
    expect(downloadIndexLayout(off)).toEqual([]);
    expect(downloadIndexSummary(off)).toBe("");
    expect(downloadIndexLayout(null)).toEqual([]);
    expect(downloadIndexSummary("x")).toBe("");
  });

  it("plan strict opts, pending recomputed, reducedMotion", () => {
    const p = planCockpitDownloadIndex({
      indexCount: 25, indexedCount: 10, fileCount: 10,
      indexMode: "point-in-time", indexScope: "user-data", snapshotRetentionDays: 900, columns: 2,
    });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.claim.pending_count).toBe(15);
      expect(p.summary_zh).toContain("待处理 15");
      expect(p.summary_zh).toContain("下载索引未开通");
      expect(p.price).toBeNull();
      expect(p.purchasable).toBe(false);
    }
    expect(planCockpitDownloadIndex(
      { indexCount: 2, indexedCount: 5, fileCount: 5 }).ok)
      .toBe(false);
    expect(planCockpitDownloadIndex(
      { indexCount: 5, indexedCount: 5 }).ok).toBe(false);
    expect(planCockpitDownloadIndex(
      { indexCount: 5, fileCount: 1 }).ok).toBe(false);
    expect(planCockpitDownloadIndex(
      { bogus: 1 } as never).ok).toBe(false);
    expect(planCockpitDownloadIndex(
      { reducedMotion: 1 } as never).ok).toBe(false);
    const still = planCockpitDownloadIndex(
      { indexCount: 10, indexedCount: 10, fileCount: 10,
        reducedMotion: true });
    expect(still.ok).toBe(true);
    if (still.ok) {
      expect(still.layout).toEqual([]);
      expect(still.claim.index_count).toBe(0);
      expect(still.claim.file_count).toBe(0);
    }
  });
  it("lifecycle pins: source checked, point copies<=2, no future point, 30d recovery", () => {
    for (const k of ["immutable_purchased", "delete_source_after_index", "overwrite_existing"] as const) {
      const c = good(); c[k] = true;
      expect(validateDownloadIndexClaim(c).ok).toBe(false);
    }
    for (const k of ["source_retained", "export_offered",
      "configurable", "encryption_required", "index_coverage_required", "index_no_gap_required", "index_mismatch_blocks_required", "index_hash_required", "index_recompute_required", "index_immutable_required", "index_order_required", "index_unique_required"] as const) {
      const c = good(); c[k] = false;
      expect(validateDownloadIndexClaim(c).ok).toBe(false);
    }
    for (const k of ["auto_index_opened", "index_rewrite_opened", "index_skip_opened"] as const) {
      const c = good(); c[k] = true;
      expect(validateDownloadIndexClaim(c).ok).toBe(false);
    }
    const cov = good(); cov.index_coverage_required = false;
    expect(validateDownloadIndexClaim(cov).defects)
      .toContain("index-coverage-incomplete");
    const gap = good(); gap.index_no_gap_required = false;
    expect(validateDownloadIndexClaim(gap).defects)
      .toContain("index-gap-ignored");
    const excess = good(); excess.index_copy_count = 3;
    expect(validateDownloadIndexClaim(excess).ok).toBe(false);
    const noChecksumed = good(); noChecksumed.index_copy_count = 1;
    expect(validateDownloadIndexClaim(noChecksumed).defects)
      .toContain("index-copy-without-indexed");
    const rec = good(); rec.recovery_window_days = 29;
    expect(validateDownloadIndexClaim(rec).ok).toBe(false);
    const tg = good(); tg.storage_provider = "telegram";
    expect(validateDownloadIndexClaim(tg).defects)
      .toContain("storage-provider-not-cloudflare-r2");
    const gh = good(); gh.storage_provider = "github";
    expect(validateDownloadIndexClaim(gh).ok).toBe(false);
    const wh = good(); wh.warehouse_created = true;
    expect(validateDownloadIndexClaim(wh).defects)
      .toContain("warehouse-claimed-created");
    const nod = good(); nod.real_creation_requires_james_nod = false;
    expect(validateDownloadIndexClaim(nod).defects)
      .toContain("real-creation-nod-not-pinned");
    expect(planCockpitDownloadIndex(
      { indexCount: 2, indexedCount: 2, fileCount: 2, indexCopyCount: 2 }).ok).toBe(true);
    expect(planCockpitDownloadIndex(
      { indexCopyCount: 3 }).ok).toBe(false);
    const future = good(); future.future_point_allowed = true;
    expect(validateDownloadIndexClaim(future).defects)
      .toContain("future-point-claimed-allowed");
    const noPoint = good(); noPoint.point_in_time_required = false;
    expect(validateDownloadIndexClaim(noPoint).defects)
      .toContain("point-in-time-not-required");
    const old = good(); old.index_age_days = 366;
    expect(validateDownloadIndexClaim(old).defects)
      .toContain("point-older-than-retention");
    const neg = good(); neg.index_age_days = -1;
    expect(validateDownloadIndexClaim(neg).ok).toBe(false);
    expect(planCockpitDownloadIndex({ indexAgeDays: 30 }).ok).toBe(true);
    expect(planCockpitDownloadIndex({ indexAgeDays: 9999 }).ok).toBe(false);
  });

  it("index pct: null without records, exact percent otherwise", () => {
    expect(downloadIndexPct(good())).toBeNull();
    const c = good();
    c.index_count = 4; c.indexed_count = 1; c.pending_count = 3;
    c.file_count = 1;
    expect(validateDownloadIndexClaim(c).ok).toBe(true);
    expect(downloadIndexPct(c)).toBe(25);
    const bad = good(); bad.index_count = 2;
    expect(downloadIndexPct(bad)).toBeNull();
    expect(downloadIndexPct(null)).toBeNull();
  });
});
