import { describe, expect, it } from "vitest";
import {
  currentDownloadDigestClaim,
  downloadDigestLayout,
  downloadDigestPct,
  downloadDigestSummary,
  planCockpitDownloadDigest,
  validateDownloadDigestClaim,
} from "../../src/lib/cockpit-download-digest-core";

const good = () => structuredClone(currentDownloadDigestClaim());

describe("cockpit-download-digest-core strict validation", () => {
  it("current claim passes, layout and summary labelled not-opened", () => {
    expect(validateDownloadDigestClaim(good()).ok).toBe(true);
    expect(downloadDigestLayout(good())).toEqual(
      [["digest-overview"], ["digest-details"], ["digest-check"]]);
    expect(downloadDigestSummary(good())).toContain("摘要总览");
    expect(downloadDigestSummary(good())).toContain("暂无摘要记录");
    expect(downloadDigestSummary(good())).toContain("下载摘要未开通");
    expect(downloadDigestSummary(good())).toContain("R2加密冷仓至多两份");
    expect(downloadDigestSummary(good())).toContain("真建仓待点头");
    expect(downloadDigestSummary(good())).toContain("判定待补");
    expect(downloadDigestSummary(good())).toContain("摘要须全量扫描核查");
    expect(downloadDigestSummary(good())).toContain("不自动摘要核查不永久删除");
    expect(downloadDigestSummary(good())).toContain("摘要不匹配须阻断");
  });

  it("boundary counts/formats/scopes/columns pass", () => {
    for (const format of ["manual", "scheduled", "point-in-time", "full"]) {
      const c = good(); c.digest_mode = format;
      expect(validateDownloadDigestClaim(c).ok).toBe(true);
    }
    for (const scope of ["brain", "user-data", "team", "system"]) {
      const c = good(); c.digest_scope = scope;
      expect(validateDownloadDigestClaim(c).ok).toBe(true);
    }
    const c = good();
    c.digest_count = 99999;
    c.checked_count = 99999;
    c.pending_count = 0;
    c.file_count = 99999;
    c.max_digest_mb = 1024;
    c.snapshot_retention_days = 3650;
    c.digest_copy_count = 2;
    c.columns = 2;
    c.sections[0].badge_count = 999;
    expect(validateDownloadDigestClaim(c).ok).toBe(true);
    expect(downloadDigestLayout(c)).toEqual(
      [["digest-overview", "digest-details"], ["digest-check"]]);
    expect(downloadDigestSummary(c)).toContain("示例摘要记录 99999");
    const lo = good();
    lo.max_digest_mb = 1;
    lo.snapshot_retention_days = 1;
    expect(validateDownloadDigestClaim(lo).ok).toBe(true);
  });

  it("out-of-range / non-integer / non-finite numbers rejected", () => {
    for (const bad of [-1, 100000, 1.5, "10", true, null,
      Number.NaN, Number.POSITIVE_INFINITY]) {
      const c = good(); c.digest_count = bad as never;
      expect(validateDownloadDigestClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 1025, 2.5, "100", false]) {
      const c = good(); c.max_digest_mb = bad as never;
      expect(validateDownloadDigestClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 3651, 1.5, "365", false]) {
      const c = good(); c.snapshot_retention_days = bad as never;
      expect(validateDownloadDigestClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 3, 1.5, "1", null]) {
      const c = good(); c.columns = bad as never;
      expect(validateDownloadDigestClaim(c).ok).toBe(false);
    }
    const format = good(); format.digest_mode = "Markdown";
    expect(validateDownloadDigestClaim(format).ok).toBe(false);
    const scope = good(); scope.digest_scope = "Knowledge";
    expect(validateDownloadDigestClaim(scope).ok).toBe(false);
  });

  it("non-boolean switches, locked active and open digest rejected", () => {
    for (const k of ["enabled", "example_data", "show_example_label",
      "digest_check_required", "encryption_required", "official_bite_required",
      "digest_opened", "digest_available"] as const) {
      const c = good(); c[k] = 1 as never;
      expect(validateDownloadDigestClaim(c).ok).toBe(false);
    }
    const locked = good();
    locked.active_section = "digest-view";
    expect(validateDownloadDigestClaim(locked).defects)
      .toContain("active-section-locked");
    const open = good();
    open.sections[3].locked = false;
    expect(validateDownloadDigestClaim(open).defects)
      .toContain("digest-view-not-locked");
    const unknown = good();
    unknown.active_section = "Cold-Overview";
    expect(validateDownloadDigestClaim(unknown).ok).toBe(false);
    const history = good();
    history.active_section = "digest-check";
    expect(validateDownloadDigestClaim(history).ok).toBe(true);
  });

  it("example/labels/opened/judgment pinned, counts reconcile", () => {
    const real = good(); real.data_source = "real-brain";
    expect(validateDownloadDigestClaim(real).defects)
      .toContain("data-source-not-example");
    const hidden = good(); hidden.show_example_label = false;
    expect(validateDownloadDigestClaim(hidden).defects)
      .toContain("example-label-hidden");
    const noLabels = good(); noLabels.digest_check_required = false;
    expect(validateDownloadDigestClaim(noLabels).defects)
      .toContain("digest-check-not-required");
    const noConfirm = good(); noConfirm.confirmation_required = false;
    expect(validateDownloadDigestClaim(noConfirm).defects)
      .toContain("confirmation-not-required");
    const noEnc = good(); noEnc.encryption_required = false;
    const keyStored = good(); keyStored.digest_full_scan_required = false;
    expect(validateDownloadDigestClaim(keyStored).defects).toContain("digest-compare-not-required");
    const mismatchBlocks = good(); mismatchBlocks.digest_mismatch_blocks_required = false;
    expect(validateDownloadDigestClaim(mismatchBlocks).defects).toContain("digest-mismatch-not-blocking");
    const plain = good(); plain.auto_digest_opened = true;
    expect(validateDownloadDigestClaim(plain).defects).toContain("auto-digest-opened");
    expect(validateDownloadDigestClaim(noEnc).defects)
      .toContain("encryption-not-required");
    const noBite = good(); noBite.official_bite_required = false;
    expect(validateDownloadDigestClaim(noBite).defects)
      .toContain("official-bite-not-required");
    const judged = good(); judged.judgment = "pass";
    expect(validateDownloadDigestClaim(judged).defects)
      .toContain("judgment-not-pending");
    const opened = good(); opened.digest_opened = true;
    expect(validateDownloadDigestClaim(opened).defects)
      .toContain("digest-claimed-opened");
    const upload = good(); upload.digest_available = true;
    expect(validateDownloadDigestClaim(upload).defects)
      .toContain("digest-claimed-available");
    const mismatch = good();
    mismatch.digest_count = 10;
    mismatch.checked_count = 3;
    mismatch.pending_count = 3;
    mismatch.file_count = 3;
    expect(validateDownloadDigestClaim(mismatch).defects)
      .toContain("checked-plus-pending-mismatch");
    const excessFiles = good();
    excessFiles.digest_count = 1; excessFiles.pending_count = 1;
    excessFiles.file_count = 1;
    expect(validateDownloadDigestClaim(excessFiles).defects)
      .toContain("files-exceed-checked");
    const noFiles = good();
    noFiles.digest_count = 2; noFiles.checked_count = 2;
    expect(validateDownloadDigestClaim(noFiles).defects)
      .toContain("checked-without-files");
    const off = good();
    off.enabled = false;
    off.digest_count = 1; off.pending_count = 1;
    expect(validateDownloadDigestClaim(off).ok).toBe(false);
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    for (const [k, v] of [["facade_ready", true], ["accepted", true],
      ["purchasable", true], ["price", 0], ["price", 9.9]] as const) {
      const c = good(); c[k] = v as never;
      expect(validateDownloadDigestClaim(c).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys rejected", () => {
    const missing = good() as unknown as Record<string, unknown>;
    delete missing.digest_count;
    expect(validateDownloadDigestClaim(missing).ok).toBe(false);
    const extra = { ...good(), extra_key: 1 };
    expect(validateDownloadDigestClaim(extra).ok).toBe(false);
    const homo = { ...good(), ["аccepted"]: false };
    expect(validateDownloadDigestClaim(homo).ok).toBe(false);
    const homoT = { ...good(), ["confіrm_count"]: 0 };
    expect(validateDownloadDigestClaim(homoT).ok).toBe(false);
    const homoD = { ...good(), ["ԁownload_digest_opened"]: false };
    expect(validateDownloadDigestClaim(homoD).ok).toBe(false);
    const zw = { ...good(), ["digest_count​"]: 0 };
    expect(validateDownloadDigestClaim(zw).ok).toBe(false);
    const fw = { ...good(), ["ｓnapshot_count"]: 0 };
    expect(validateDownloadDigestClaim(fw).ok).toBe(false);
    const sym = { ...good(), [Symbol("x")]: 1 };
    expect(validateDownloadDigestClaim(sym).ok).toBe(false);
    const entryBad = good();
    (entryBad.sections[0] as unknown as Record<string, unknown>)["lоcked"] = false;
    expect(validateDownloadDigestClaim(entryBad).ok).toBe(false);
  });

  it("section order/labels/count pinned", () => {
    const swapped = good();
    [swapped.sections[0], swapped.sections[1]] =
      [swapped.sections[1], swapped.sections[0]];
    expect(validateDownloadDigestClaim(swapped).ok).toBe(false);
    const relabel = good();
    relabel.sections[2].label_zh = "记录";
    expect(validateDownloadDigestClaim(relabel).ok).toBe(false);
    const short = good();
    short.sections = short.sections.slice(0, 3);
    expect(validateDownloadDigestClaim(short).ok).toBe(false);
  });

  it("non-object fail-closed, disabled empty layout/summary", () => {
    for (const bad of [null, 42, "x", [], true]) {
      expect(validateDownloadDigestClaim(bad).ok).toBe(false);
    }
    const off = good(); off.enabled = false;
    expect(validateDownloadDigestClaim(off).ok).toBe(true);
    expect(downloadDigestLayout(off)).toEqual([]);
    expect(downloadDigestSummary(off)).toBe("");
    expect(downloadDigestLayout(null)).toEqual([]);
    expect(downloadDigestSummary("x")).toBe("");
  });

  it("plan strict opts, pending recomputed, reducedMotion", () => {
    const p = planCockpitDownloadDigest({
      digestCount: 25, checkedCount: 10, fileCount: 10,
      digestMode: "point-in-time", digestScope: "user-data", snapshotRetentionDays: 900, columns: 2,
    });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.claim.pending_count).toBe(15);
      expect(p.summary_zh).toContain("待处理 15");
      expect(p.summary_zh).toContain("下载摘要未开通");
      expect(p.price).toBeNull();
      expect(p.purchasable).toBe(false);
    }
    expect(planCockpitDownloadDigest(
      { digestCount: 2, checkedCount: 5, fileCount: 5 }).ok)
      .toBe(false);
    expect(planCockpitDownloadDigest(
      { digestCount: 5, checkedCount: 5 }).ok).toBe(false);
    expect(planCockpitDownloadDigest(
      { digestCount: 5, fileCount: 1 }).ok).toBe(false);
    expect(planCockpitDownloadDigest(
      { bogus: 1 } as never).ok).toBe(false);
    expect(planCockpitDownloadDigest(
      { reducedMotion: 1 } as never).ok).toBe(false);
    const still = planCockpitDownloadDigest(
      { digestCount: 10, checkedCount: 10, fileCount: 10,
        reducedMotion: true });
    expect(still.ok).toBe(true);
    if (still.ok) {
      expect(still.layout).toEqual([]);
      expect(still.claim.digest_count).toBe(0);
      expect(still.claim.file_count).toBe(0);
    }
  });
  it("lifecycle pins: source checked, point copies<=2, no future point, 30d recovery", () => {
    for (const k of ["immutable_purchased", "delete_source_after_digest", "overwrite_existing"] as const) {
      const c = good(); c[k] = true;
      expect(validateDownloadDigestClaim(c).ok).toBe(false);
    }
    for (const k of ["source_retained", "export_offered",
      "configurable", "encryption_required", "digest_full_scan_required", "digest_mismatch_blocks_required"] as const) {
      const c = good(); c[k] = false;
      expect(validateDownloadDigestClaim(c).ok).toBe(false);
    }
    const excess = good(); excess.digest_copy_count = 3;
    expect(validateDownloadDigestClaim(excess).ok).toBe(false);
    const noChecksumed = good(); noChecksumed.digest_copy_count = 1;
    expect(validateDownloadDigestClaim(noChecksumed).defects)
      .toContain("digest-copy-without-checked");
    const rec = good(); rec.recovery_window_days = 29;
    expect(validateDownloadDigestClaim(rec).ok).toBe(false);
    const tg = good(); tg.storage_provider = "telegram";
    expect(validateDownloadDigestClaim(tg).defects)
      .toContain("storage-provider-not-cloudflare-r2");
    const gh = good(); gh.storage_provider = "github";
    expect(validateDownloadDigestClaim(gh).ok).toBe(false);
    const wh = good(); wh.warehouse_created = true;
    expect(validateDownloadDigestClaim(wh).defects)
      .toContain("warehouse-claimed-created");
    const nod = good(); nod.real_creation_requires_james_nod = false;
    expect(validateDownloadDigestClaim(nod).defects)
      .toContain("real-creation-nod-not-pinned");
    expect(planCockpitDownloadDigest(
      { digestCount: 2, checkedCount: 2, fileCount: 2, digestCopyCount: 2 }).ok).toBe(true);
    expect(planCockpitDownloadDigest(
      { digestCopyCount: 3 }).ok).toBe(false);
    const future = good(); future.future_point_allowed = true;
    expect(validateDownloadDigestClaim(future).defects)
      .toContain("future-point-claimed-allowed");
    const noPoint = good(); noPoint.point_in_time_required = false;
    expect(validateDownloadDigestClaim(noPoint).defects)
      .toContain("point-in-time-not-required");
    const old = good(); old.digest_age_days = 366;
    expect(validateDownloadDigestClaim(old).defects)
      .toContain("point-older-than-retention");
    const neg = good(); neg.digest_age_days = -1;
    expect(validateDownloadDigestClaim(neg).ok).toBe(false);
    expect(planCockpitDownloadDigest({ digestAgeDays: 30 }).ok).toBe(true);
    expect(planCockpitDownloadDigest({ digestAgeDays: 9999 }).ok).toBe(false);
  });

  it("digest pct: null without records, exact percent otherwise", () => {
    expect(downloadDigestPct(good())).toBeNull();
    const c = good();
    c.digest_count = 4; c.checked_count = 1; c.pending_count = 3;
    c.file_count = 1;
    expect(validateDownloadDigestClaim(c).ok).toBe(true);
    expect(downloadDigestPct(c)).toBe(25);
    const bad = good(); bad.digest_count = 2;
    expect(downloadDigestPct(bad)).toBeNull();
    expect(downloadDigestPct(null)).toBeNull();
  });

  it("digest-specific pins: algorithm/recompute/value-hidden/unique, mismatch-ignore rejected", () => {
    const c = currentDownloadDigestClaim();
    expect(c.digest_algorithm_pinned_required).toBe(true);
    expect(c.digest_recompute_required).toBe(true);
    expect(c.digest_value_not_shown_required).toBe(true);
    expect(c.digest_unique_required).toBe(true);
    expect(c.digest_length_pinned_required).toBe(true);
    expect(c.digest_full_length_required).toBe(true);
    expect(c.digest_truncated_opened).toBe(false);
    expect(c.digest_collision_ignored_opened).toBe(false);
    expect(c.digest_mismatch_ignored_opened).toBe(false);
    for (const k of ["digest_algorithm_pinned_required",
      "digest_recompute_required", "digest_value_not_shown_required",
      "digest_unique_required"] as const) {
      const bad = { ...c, [k]: false };
      expect(validateDownloadDigestClaim(bad).ok).toBe(false);
    }
    expect(validateDownloadDigestClaim(
      { ...c, digest_mismatch_ignored_opened: true }).ok).toBe(false);
    for (const k of ["digest_length_pinned_required",
      "digest_full_length_required"] as const) {
      expect(validateDownloadDigestClaim({ ...c, [k]: false }).ok).toBe(false);
    }
    for (const k of ["digest_truncated_opened",
      "digest_collision_ignored_opened"] as const) {
      expect(validateDownloadDigestClaim({ ...c, [k]: true }).ok).toBe(false);
    }
    expect(downloadDigestSummary(c)).toContain("摘要算法须钉死");
    expect(downloadDigestSummary(c)).toContain("摘要长度须钉死");
    expect(downloadDigestSummary(c)).toContain("须全长比对不许截断");
    expect(downloadDigestSummary(c)).toContain("碰撞不许忽略放行");
    expect(downloadDigestSummary(c)).toContain("摘要值不显");
  });
});
