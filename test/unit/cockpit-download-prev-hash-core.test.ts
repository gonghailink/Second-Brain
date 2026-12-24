import { describe, expect, it } from "vitest";
import {
  currentDownloadPrevHashClaim,
  downloadPrevHashLayout,
  downloadPrevHashPct,
  downloadPrevHashSummary,
  planCockpitDownloadPrevHash,
  validateDownloadPrevHashClaim,
} from "../../src/lib/cockpit-download-prev-hash-core";

const good = () => structuredClone(currentDownloadPrevHashClaim());

describe("cockpit-download-prev-hash-core strict validation", () => {
  it("current claim passes, layout and summary labelled not-opened", () => {
    expect(validateDownloadPrevHashClaim(good()).ok).toBe(true);
    expect(downloadPrevHashLayout(good())).toEqual(
      [["prev-hash-overview"], ["prev-hash-details"], ["prev-hash-check"]]);
    expect(downloadPrevHashSummary(good())).toContain("前环哈希总览");
    expect(downloadPrevHashSummary(good())).toContain("暂无前环哈希记录");
    expect(downloadPrevHashSummary(good())).toContain("下载前环哈希未开通");
    expect(downloadPrevHashSummary(good())).toContain("R2加密冷仓至多两份");
    expect(downloadPrevHashSummary(good())).toContain("真建仓待点头");
    expect(downloadPrevHashSummary(good())).toContain("判定待补");
    expect(downloadPrevHashSummary(good())).toContain("每环须引用前环哈希不许跳过前环引用忽略放行");
    expect(downloadPrevHashSummary(good())).toContain("不自动建前环引用不永久删除");
    expect(downloadPrevHashSummary(good())).toContain("前环哈希不匹配须阻断");
    expect(downloadPrevHashSummary(good())).toContain("前环哈希算法须钉死");
    expect(downloadPrevHashSummary(good())).toContain("前环哈希不可篡改");
    expect(downloadPrevHashSummary(good())).toContain("每环须引用前环哈希");
    expect(downloadPrevHashSummary(good())).toContain("前环哈希须重算比对");
    expect(downloadPrevHashSummary(good())).toContain("首环须钉锚点代替前环引用");
  });

  it("boundary counts/formats/scopes/columns pass", () => {
    for (const format of ["manual", "scheduled", "point-in-time", "full"]) {
      const c = good(); c.prev_hash_mode = format;
      expect(validateDownloadPrevHashClaim(c).ok).toBe(true);
    }
    for (const scope of ["brain", "user-data", "team", "system"]) {
      const c = good(); c.prev_hash_scope = scope;
      expect(validateDownloadPrevHashClaim(c).ok).toBe(true);
    }
    const c = good();
    c.prev_hash_count = 99999;
    c.verified_count = 99999;
    c.pending_count = 0;
    c.file_count = 99999;
    c.max_prev_hash_mb = 1024;
    c.snapshot_retention_days = 3650;
    c.prev_hash_copy_count = 2;
    c.columns = 2;
    c.sections[0].badge_count = 999;
    expect(validateDownloadPrevHashClaim(c).ok).toBe(true);
    expect(downloadPrevHashLayout(c)).toEqual(
      [["prev-hash-overview", "prev-hash-details"], ["prev-hash-check"]]);
    expect(downloadPrevHashSummary(c)).toContain("示例前环哈希记录 99999");
    const lo = good();
    lo.max_prev_hash_mb = 1;
    lo.snapshot_retention_days = 1;
    expect(validateDownloadPrevHashClaim(lo).ok).toBe(true);
  });

  it("out-of-range / non-integer / non-finite numbers rejected", () => {
    for (const bad of [-1, 100000, 1.5, "10", true, null,
      Number.NaN, Number.POSITIVE_INFINITY]) {
      const c = good(); c.prev_hash_count = bad as never;
      expect(validateDownloadPrevHashClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 1025, 2.5, "100", false]) {
      const c = good(); c.max_prev_hash_mb = bad as never;
      expect(validateDownloadPrevHashClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 3651, 1.5, "365", false]) {
      const c = good(); c.snapshot_retention_days = bad as never;
      expect(validateDownloadPrevHashClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 3, 1.5, "1", null]) {
      const c = good(); c.columns = bad as never;
      expect(validateDownloadPrevHashClaim(c).ok).toBe(false);
    }
    const format = good(); format.prev_hash_mode = "Markdown";
    expect(validateDownloadPrevHashClaim(format).ok).toBe(false);
    const scope = good(); scope.prev_hash_scope = "Knowledge";
    expect(validateDownloadPrevHashClaim(scope).ok).toBe(false);
  });

  it("non-boolean switches, locked active and open prev_hash rejected", () => {
    for (const k of ["enabled", "example_data", "show_example_label",
      "integrity_check_required", "encryption_required", "official_bite_required",
      "prev_hash_opened", "prev_hash_available"] as const) {
      const c = good(); c[k] = 1 as never;
      expect(validateDownloadPrevHashClaim(c).ok).toBe(false);
    }
    const locked = good();
    locked.active_section = "prev-hash-view";
    expect(validateDownloadPrevHashClaim(locked).defects)
      .toContain("active-section-locked");
    const open = good();
    open.sections[3].locked = false;
    expect(validateDownloadPrevHashClaim(open).defects)
      .toContain("prev-hash-view-not-locked");
    const unknown = good();
    unknown.active_section = "Cold-Overview";
    expect(validateDownloadPrevHashClaim(unknown).ok).toBe(false);
    const history = good();
    history.active_section = "prev-hash-check";
    expect(validateDownloadPrevHashClaim(history).ok).toBe(true);
  });

  it("example/labels/opened/judgment pinned, counts reconcile", () => {
    const real = good(); real.data_source = "real-brain";
    expect(validateDownloadPrevHashClaim(real).defects)
      .toContain("data-source-not-example");
    const hidden = good(); hidden.show_example_label = false;
    expect(validateDownloadPrevHashClaim(hidden).defects)
      .toContain("example-label-hidden");
    const noLabels = good(); noLabels.integrity_check_required = false;
    expect(validateDownloadPrevHashClaim(noLabels).defects)
      .toContain("prev-hash-check-not-required");
    const noConfirm = good(); noConfirm.confirmation_required = false;
    expect(validateDownloadPrevHashClaim(noConfirm).defects)
      .toContain("confirmation-not-required");
    const noEnc = good(); noEnc.encryption_required = false;
    const keyStored = good(); keyStored.prev_hash_reference_required = false;
    expect(validateDownloadPrevHashClaim(keyStored).defects).toContain("prev-hash-reference-not-required");
    const mismatchBlocks = good(); mismatchBlocks.prev_hash_mismatch_blocks_required = false;
    expect(validateDownloadPrevHashClaim(mismatchBlocks).defects).toContain("prev-hash-mismatch-not-blocking");
    const plain = good(); plain.auto_prev_hash_opened = true;
    expect(validateDownloadPrevHashClaim(plain).defects).toContain("auto-prev-hash-opened");
    const sampling = good(); sampling.prev_hash_skip_ignored_opened = true;
    expect(validateDownloadPrevHashClaim(sampling).defects).toContain("prev-hash-skip-ignored-opened");
    const noPrevHash = good(); noPrevHash.prev_hash_algorithm_required = false;
    expect(validateDownloadPrevHashClaim(noPrevHash).defects).toContain("prev-hash-algorithm-not-required");
    const noPrev = good(); noPrev.prev_hash_recompute_required = false;
    expect(validateDownloadPrevHashClaim(noPrev).defects).toContain("prev-hash-recompute-not-required");
    const mutable = good(); mutable.prev_hash_immutable_required = false;
    expect(validateDownloadPrevHashClaim(mutable).defects).toContain("prev-hash-not-immutable");
    const noFirst = good(); noFirst.prev_hash_first_link_anchor_required = false;
    expect(validateDownloadPrevHashClaim(noFirst).defects).toContain("prev-hash-first-link-anchor-not-required");
    expect(validateDownloadPrevHashClaim(noEnc).defects)
      .toContain("encryption-not-required");
    const noBite = good(); noBite.official_bite_required = false;
    expect(validateDownloadPrevHashClaim(noBite).defects)
      .toContain("official-bite-not-required");
    const judged = good(); judged.judgment = "pass";
    expect(validateDownloadPrevHashClaim(judged).defects)
      .toContain("judgment-not-pending");
    const opened = good(); opened.prev_hash_opened = true;
    expect(validateDownloadPrevHashClaim(opened).defects)
      .toContain("prev-hash-claimed-opened");
    const upload = good(); upload.prev_hash_available = true;
    expect(validateDownloadPrevHashClaim(upload).defects)
      .toContain("prev-hash-claimed-available");
    const mismatch = good();
    mismatch.prev_hash_count = 10;
    mismatch.verified_count = 3;
    mismatch.pending_count = 3;
    mismatch.file_count = 3;
    expect(validateDownloadPrevHashClaim(mismatch).defects)
      .toContain("verified-plus-pending-mismatch");
    const excessFiles = good();
    excessFiles.prev_hash_count = 1; excessFiles.pending_count = 1;
    excessFiles.file_count = 1;
    expect(validateDownloadPrevHashClaim(excessFiles).defects)
      .toContain("files-exceed-verified");
    const noFiles = good();
    noFiles.prev_hash_count = 2; noFiles.verified_count = 2;
    expect(validateDownloadPrevHashClaim(noFiles).defects)
      .toContain("verified-without-files");
    const off = good();
    off.enabled = false;
    off.prev_hash_count = 1; off.pending_count = 1;
    expect(validateDownloadPrevHashClaim(off).ok).toBe(false);
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    for (const [k, v] of [["facade_ready", true], ["accepted", true],
      ["purchasable", true], ["price", 0], ["price", 9.9]] as const) {
      const c = good(); c[k] = v as never;
      expect(validateDownloadPrevHashClaim(c).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys rejected", () => {
    const missing = good() as unknown as Record<string, unknown>;
    delete missing.prev_hash_count;
    expect(validateDownloadPrevHashClaim(missing).ok).toBe(false);
    const extra = { ...good(), extra_key: 1 };
    expect(validateDownloadPrevHashClaim(extra).ok).toBe(false);
    const homo = { ...good(), ["аccepted"]: false };
    expect(validateDownloadPrevHashClaim(homo).ok).toBe(false);
    const homoT = { ...good(), ["confіrm_count"]: 0 };
    expect(validateDownloadPrevHashClaim(homoT).ok).toBe(false);
    const homoD = { ...good(), ["ԁownload_prev_hash_opened"]: false };
    expect(validateDownloadPrevHashClaim(homoD).ok).toBe(false);
    const zw = { ...good(), ["prev_hash_count​"]: 0 };
    expect(validateDownloadPrevHashClaim(zw).ok).toBe(false);
    const fw = { ...good(), ["ｓnapshot_count"]: 0 };
    expect(validateDownloadPrevHashClaim(fw).ok).toBe(false);
    const sym = { ...good(), [Symbol("x")]: 1 };
    expect(validateDownloadPrevHashClaim(sym).ok).toBe(false);
    const entryBad = good();
    (entryBad.sections[0] as unknown as Record<string, unknown>)["lоcked"] = false;
    expect(validateDownloadPrevHashClaim(entryBad).ok).toBe(false);
  });

  it("section order/labels/count pinned", () => {
    const swapped = good();
    [swapped.sections[0], swapped.sections[1]] =
      [swapped.sections[1], swapped.sections[0]];
    expect(validateDownloadPrevHashClaim(swapped).ok).toBe(false);
    const relabel = good();
    relabel.sections[2].label_zh = "记录";
    expect(validateDownloadPrevHashClaim(relabel).ok).toBe(false);
    const short = good();
    short.sections = short.sections.slice(0, 3);
    expect(validateDownloadPrevHashClaim(short).ok).toBe(false);
  });

  it("non-object fail-closed, disabled empty layout/summary", () => {
    for (const bad of [null, 42, "x", [], true]) {
      expect(validateDownloadPrevHashClaim(bad).ok).toBe(false);
    }
    const off = good(); off.enabled = false;
    expect(validateDownloadPrevHashClaim(off).ok).toBe(true);
    expect(downloadPrevHashLayout(off)).toEqual([]);
    expect(downloadPrevHashSummary(off)).toBe("");
    expect(downloadPrevHashLayout(null)).toEqual([]);
    expect(downloadPrevHashSummary("x")).toBe("");
  });

  it("plan strict opts, pending recomputed, reducedMotion", () => {
    const p = planCockpitDownloadPrevHash({
      prevHashCount: 25, verifiedCount: 10, fileCount: 10,
      prevHashMode: "point-in-time", prevHashScope: "user-data", snapshotRetentionDays: 900, columns: 2,
    });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.claim.pending_count).toBe(15);
      expect(p.summary_zh).toContain("待处理 15");
      expect(p.summary_zh).toContain("下载前环哈希未开通");
      expect(p.price).toBeNull();
      expect(p.purchasable).toBe(false);
    }
    expect(planCockpitDownloadPrevHash(
      { prevHashCount: 2, verifiedCount: 5, fileCount: 5 }).ok)
      .toBe(false);
    expect(planCockpitDownloadPrevHash(
      { prevHashCount: 5, verifiedCount: 5 }).ok).toBe(false);
    expect(planCockpitDownloadPrevHash(
      { prevHashCount: 5, fileCount: 1 }).ok).toBe(false);
    expect(planCockpitDownloadPrevHash(
      { bogus: 1 } as never).ok).toBe(false);
    expect(planCockpitDownloadPrevHash(
      { reducedMotion: 1 } as never).ok).toBe(false);
    const still = planCockpitDownloadPrevHash(
      { prevHashCount: 10, verifiedCount: 10, fileCount: 10,
        reducedMotion: true });
    expect(still.ok).toBe(true);
    if (still.ok) {
      expect(still.layout).toEqual([]);
      expect(still.claim.prev_hash_count).toBe(0);
      expect(still.claim.file_count).toBe(0);
    }
  });
  it("lifecycle pins: source checked, point copies<=2, no future point, 30d recovery", () => {
    for (const k of ["immutable_purchased", "delete_source_after_prev_hash", "overwrite_existing"] as const) {
      const c = good(); c[k] = true;
      expect(validateDownloadPrevHashClaim(c).ok).toBe(false);
    }
    for (const k of ["source_retained", "export_offered",
      "configurable", "encryption_required", "prev_hash_reference_required", "prev_hash_mismatch_blocks_required", "prev_hash_algorithm_required", "prev_hash_recompute_required", "prev_hash_immutable_required", "prev_hash_first_link_anchor_required"] as const) {
      const c = good(); c[k] = false;
      expect(validateDownloadPrevHashClaim(c).ok).toBe(false);
    }
    const excess = good(); excess.prev_hash_copy_count = 3;
    expect(validateDownloadPrevHashClaim(excess).ok).toBe(false);
    const noChecksumed = good(); noChecksumed.prev_hash_copy_count = 1;
    expect(validateDownloadPrevHashClaim(noChecksumed).defects)
      .toContain("prev-hash-copy-without-verified");
    const rec = good(); rec.recovery_window_days = 29;
    expect(validateDownloadPrevHashClaim(rec).ok).toBe(false);
    const tg = good(); tg.storage_provider = "telegram";
    expect(validateDownloadPrevHashClaim(tg).defects)
      .toContain("storage-provider-not-cloudflare-r2");
    const gh = good(); gh.storage_provider = "github";
    expect(validateDownloadPrevHashClaim(gh).ok).toBe(false);
    const wh = good(); wh.warehouse_created = true;
    expect(validateDownloadPrevHashClaim(wh).defects)
      .toContain("warehouse-claimed-created");
    const nod = good(); nod.real_creation_requires_james_nod = false;
    expect(validateDownloadPrevHashClaim(nod).defects)
      .toContain("real-creation-nod-not-pinned");
    expect(planCockpitDownloadPrevHash(
      { prevHashCount: 2, verifiedCount: 2, fileCount: 2, prevHashCopyCount: 2 }).ok).toBe(true);
    expect(planCockpitDownloadPrevHash(
      { prevHashCopyCount: 3 }).ok).toBe(false);
    const future = good(); future.future_point_allowed = true;
    expect(validateDownloadPrevHashClaim(future).defects)
      .toContain("future-point-claimed-allowed");
    const noPoint = good(); noPoint.point_in_time_required = false;
    expect(validateDownloadPrevHashClaim(noPoint).defects)
      .toContain("point-in-time-not-required");
    const old = good(); old.prev_hash_age_days = 366;
    expect(validateDownloadPrevHashClaim(old).defects)
      .toContain("point-older-than-retention");
    const neg = good(); neg.prev_hash_age_days = -1;
    expect(validateDownloadPrevHashClaim(neg).ok).toBe(false);
    expect(planCockpitDownloadPrevHash({ prevHashAgeDays: 30 }).ok).toBe(true);
    expect(planCockpitDownloadPrevHash({ prevHashAgeDays: 9999 }).ok).toBe(false);
  });

  it("prev_hash pct: null without records, exact percent otherwise", () => {
    expect(downloadPrevHashPct(good())).toBeNull();
    const c = good();
    c.prev_hash_count = 4; c.verified_count = 1; c.pending_count = 3;
    c.file_count = 1;
    expect(validateDownloadPrevHashClaim(c).ok).toBe(true);
    expect(downloadPrevHashPct(c)).toBe(25);
    const bad = good(); bad.prev_hash_count = 2;
    expect(downloadPrevHashPct(bad)).toBeNull();
    expect(downloadPrevHashPct(null)).toBeNull();
  });
});
