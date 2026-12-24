import { describe, expect, it } from "vitest";
import {
  currentDownloadVerifyHashClaim,
  downloadVerifyHashLayout,
  downloadVerifyHashPct,
  downloadVerifyHashSummary,
  planCockpitDownloadVerifyHash,
  validateDownloadVerifyHashClaim,
} from "../../src/lib/cockpit-download-verify-hash-core";

const good = () => structuredClone(currentDownloadVerifyHashClaim());

describe("cockpit-download-verify-hash-core strict validation", () => {
  it("current claim passes, layout and summary labelled not-opened", () => {
    expect(validateDownloadVerifyHashClaim(good()).ok).toBe(true);
    expect(downloadVerifyHashLayout(good())).toEqual(
      [["verify-hash-overview"], ["verify-hash-details"], ["verify-hash-check"]]);
    expect(downloadVerifyHashSummary(good())).toContain("哈希核验总览");
    expect(downloadVerifyHashSummary(good())).toContain("暂无哈希核验记录");
    expect(downloadVerifyHashSummary(good())).toContain("下载哈希核验未开通");
    expect(downloadVerifyHashSummary(good())).toContain("R2加密冷仓至多两份");
    expect(downloadVerifyHashSummary(good())).toContain("真建仓待点头");
    expect(downloadVerifyHashSummary(good())).toContain("判定待补");
    expect(downloadVerifyHashSummary(good())).toContain("哈希核验须逐文件比对哈希");
    expect(downloadVerifyHashSummary(good())).toContain("不自动生成哈希核验不永久删除");
    expect(downloadVerifyHashSummary(good())).toContain("哈希不匹配须阻断");
  });

  it("boundary counts/formats/scopes/columns pass", () => {
    for (const format of ["manual", "scheduled", "point-in-time", "full"]) {
      const c = good(); c.verify_hash_mode = format;
      expect(validateDownloadVerifyHashClaim(c).ok).toBe(true);
    }
    for (const scope of ["brain", "user-data", "team", "system"]) {
      const c = good(); c.verify_hash_scope = scope;
      expect(validateDownloadVerifyHashClaim(c).ok).toBe(true);
    }
    const c = good();
    c.verify_hash_count = 99999;
    c.verified_count = 99999;
    c.pending_count = 0;
    c.file_count = 99999;
    c.max_verify_hash_mb = 1024;
    c.snapshot_retention_days = 3650;
    c.verify_hash_copy_count = 2;
    c.columns = 2;
    c.sections[0].badge_count = 999;
    expect(validateDownloadVerifyHashClaim(c).ok).toBe(true);
    expect(downloadVerifyHashLayout(c)).toEqual(
      [["verify-hash-overview", "verify-hash-details"], ["verify-hash-check"]]);
    expect(downloadVerifyHashSummary(c)).toContain("示例哈希核验记录 99999");
    const lo = good();
    lo.max_verify_hash_mb = 1;
    lo.snapshot_retention_days = 1;
    expect(validateDownloadVerifyHashClaim(lo).ok).toBe(true);
  });

  it("out-of-range / non-integer / non-finite numbers rejected", () => {
    for (const bad of [-1, 100000, 1.5, "10", true, null,
      Number.NaN, Number.POSITIVE_INFINITY]) {
      const c = good(); c.verify_hash_count = bad as never;
      expect(validateDownloadVerifyHashClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 1025, 2.5, "100", false]) {
      const c = good(); c.max_verify_hash_mb = bad as never;
      expect(validateDownloadVerifyHashClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 3651, 1.5, "365", false]) {
      const c = good(); c.snapshot_retention_days = bad as never;
      expect(validateDownloadVerifyHashClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 3, 1.5, "1", null]) {
      const c = good(); c.columns = bad as never;
      expect(validateDownloadVerifyHashClaim(c).ok).toBe(false);
    }
    const format = good(); format.verify_hash_mode = "Markdown";
    expect(validateDownloadVerifyHashClaim(format).ok).toBe(false);
    const scope = good(); scope.verify_hash_scope = "Knowledge";
    expect(validateDownloadVerifyHashClaim(scope).ok).toBe(false);
  });

  it("non-boolean switches, locked active and open verify_hash rejected", () => {
    for (const k of ["enabled", "example_data", "show_example_label",
      "integrity_check_required", "encryption_required", "official_bite_required",
      "verify_hash_opened", "verify_hash_available"] as const) {
      const c = good(); c[k] = 1 as never;
      expect(validateDownloadVerifyHashClaim(c).ok).toBe(false);
    }
    const locked = good();
    locked.active_section = "verify-hash-view";
    expect(validateDownloadVerifyHashClaim(locked).defects)
      .toContain("active-section-locked");
    const open = good();
    open.sections[3].locked = false;
    expect(validateDownloadVerifyHashClaim(open).defects)
      .toContain("verify-hash-view-not-locked");
    const unknown = good();
    unknown.active_section = "Cold-Overview";
    expect(validateDownloadVerifyHashClaim(unknown).ok).toBe(false);
    const history = good();
    history.active_section = "verify-hash-check";
    expect(validateDownloadVerifyHashClaim(history).ok).toBe(true);
  });

  it("example/labels/opened/judgment pinned, counts reconcile", () => {
    const real = good(); real.data_source = "real-brain";
    expect(validateDownloadVerifyHashClaim(real).defects)
      .toContain("data-source-not-example");
    const hidden = good(); hidden.show_example_label = false;
    expect(validateDownloadVerifyHashClaim(hidden).defects)
      .toContain("example-label-hidden");
    const noLabels = good(); noLabels.integrity_check_required = false;
    expect(validateDownloadVerifyHashClaim(noLabels).defects)
      .toContain("integrity-check-not-required");
    const noConfirm = good(); noConfirm.confirmation_required = false;
    expect(validateDownloadVerifyHashClaim(noConfirm).defects)
      .toContain("confirmation-not-required");
    const noEnc = good(); noEnc.encryption_required = false;
    const keyStored = good(); keyStored.verify_hash_compare_required = false;
    expect(validateDownloadVerifyHashClaim(keyStored).defects).toContain("verify-hash-compare-not-required");
    const mismatchBlocks = good(); mismatchBlocks.verify_hash_mismatch_blocks_required = false;
    expect(validateDownloadVerifyHashClaim(mismatchBlocks).defects).toContain("verify-hash-mismatch-not-blocking");
    const plain = good(); plain.auto_verify_hash_opened = true;
    expect(validateDownloadVerifyHashClaim(plain).defects).toContain("auto-verify-hash-opened");
    expect(validateDownloadVerifyHashClaim(noEnc).defects)
      .toContain("encryption-not-required");
    const noBite = good(); noBite.official_bite_required = false;
    expect(validateDownloadVerifyHashClaim(noBite).defects)
      .toContain("official-bite-not-required");
    const judged = good(); judged.judgment = "pass";
    expect(validateDownloadVerifyHashClaim(judged).defects)
      .toContain("judgment-not-pending");
    const opened = good(); opened.verify_hash_opened = true;
    expect(validateDownloadVerifyHashClaim(opened).defects)
      .toContain("verify-hash-claimed-opened");
    const upload = good(); upload.verify_hash_available = true;
    expect(validateDownloadVerifyHashClaim(upload).defects)
      .toContain("verify-hash-claimed-available");
    const mismatch = good();
    mismatch.verify_hash_count = 10;
    mismatch.verified_count = 3;
    mismatch.pending_count = 3;
    mismatch.file_count = 3;
    expect(validateDownloadVerifyHashClaim(mismatch).defects)
      .toContain("verified-plus-pending-mismatch");
    const excessFiles = good();
    excessFiles.verify_hash_count = 1; excessFiles.pending_count = 1;
    excessFiles.file_count = 1;
    expect(validateDownloadVerifyHashClaim(excessFiles).defects)
      .toContain("files-exceed-verified");
    const noFiles = good();
    noFiles.verify_hash_count = 2; noFiles.verified_count = 2;
    expect(validateDownloadVerifyHashClaim(noFiles).defects)
      .toContain("verified-without-files");
    const off = good();
    off.enabled = false;
    off.verify_hash_count = 1; off.pending_count = 1;
    expect(validateDownloadVerifyHashClaim(off).ok).toBe(false);
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    for (const [k, v] of [["facade_ready", true], ["accepted", true],
      ["purchasable", true], ["price", 0], ["price", 9.9]] as const) {
      const c = good(); c[k] = v as never;
      expect(validateDownloadVerifyHashClaim(c).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys rejected", () => {
    const missing = good() as unknown as Record<string, unknown>;
    delete missing.verify_hash_count;
    expect(validateDownloadVerifyHashClaim(missing).ok).toBe(false);
    const extra = { ...good(), extra_key: 1 };
    expect(validateDownloadVerifyHashClaim(extra).ok).toBe(false);
    const homo = { ...good(), ["аccepted"]: false };
    expect(validateDownloadVerifyHashClaim(homo).ok).toBe(false);
    const homoT = { ...good(), ["confіrm_count"]: 0 };
    expect(validateDownloadVerifyHashClaim(homoT).ok).toBe(false);
    const homoD = { ...good(), ["ԁownload_verify_hash_opened"]: false };
    expect(validateDownloadVerifyHashClaim(homoD).ok).toBe(false);
    const zw = { ...good(), ["verify_hash_count​"]: 0 };
    expect(validateDownloadVerifyHashClaim(zw).ok).toBe(false);
    const fw = { ...good(), ["ｓnapshot_count"]: 0 };
    expect(validateDownloadVerifyHashClaim(fw).ok).toBe(false);
    const sym = { ...good(), [Symbol("x")]: 1 };
    expect(validateDownloadVerifyHashClaim(sym).ok).toBe(false);
    const entryBad = good();
    (entryBad.sections[0] as unknown as Record<string, unknown>)["lоcked"] = false;
    expect(validateDownloadVerifyHashClaim(entryBad).ok).toBe(false);
  });

  it("section order/labels/count pinned", () => {
    const swapped = good();
    [swapped.sections[0], swapped.sections[1]] =
      [swapped.sections[1], swapped.sections[0]];
    expect(validateDownloadVerifyHashClaim(swapped).ok).toBe(false);
    const relabel = good();
    relabel.sections[2].label_zh = "记录";
    expect(validateDownloadVerifyHashClaim(relabel).ok).toBe(false);
    const short = good();
    short.sections = short.sections.slice(0, 3);
    expect(validateDownloadVerifyHashClaim(short).ok).toBe(false);
  });

  it("non-object fail-closed, disabled empty layout/summary", () => {
    for (const bad of [null, 42, "x", [], true]) {
      expect(validateDownloadVerifyHashClaim(bad).ok).toBe(false);
    }
    const off = good(); off.enabled = false;
    expect(validateDownloadVerifyHashClaim(off).ok).toBe(true);
    expect(downloadVerifyHashLayout(off)).toEqual([]);
    expect(downloadVerifyHashSummary(off)).toBe("");
    expect(downloadVerifyHashLayout(null)).toEqual([]);
    expect(downloadVerifyHashSummary("x")).toBe("");
  });

  it("plan strict opts, pending recomputed, reducedMotion", () => {
    const p = planCockpitDownloadVerifyHash({
      verifyHashCount: 25, verifiedCount: 10, fileCount: 10,
      verifyHashMode: "point-in-time", verifyHashScope: "user-data", snapshotRetentionDays: 900, columns: 2,
    });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.claim.pending_count).toBe(15);
      expect(p.summary_zh).toContain("待处理 15");
      expect(p.summary_zh).toContain("下载哈希核验未开通");
      expect(p.price).toBeNull();
      expect(p.purchasable).toBe(false);
    }
    expect(planCockpitDownloadVerifyHash(
      { verifyHashCount: 2, verifiedCount: 5, fileCount: 5 }).ok)
      .toBe(false);
    expect(planCockpitDownloadVerifyHash(
      { verifyHashCount: 5, verifiedCount: 5 }).ok).toBe(false);
    expect(planCockpitDownloadVerifyHash(
      { verifyHashCount: 5, fileCount: 1 }).ok).toBe(false);
    expect(planCockpitDownloadVerifyHash(
      { bogus: 1 } as never).ok).toBe(false);
    expect(planCockpitDownloadVerifyHash(
      { reducedMotion: 1 } as never).ok).toBe(false);
    const still = planCockpitDownloadVerifyHash(
      { verifyHashCount: 10, verifiedCount: 10, fileCount: 10,
        reducedMotion: true });
    expect(still.ok).toBe(true);
    if (still.ok) {
      expect(still.layout).toEqual([]);
      expect(still.claim.verify_hash_count).toBe(0);
      expect(still.claim.file_count).toBe(0);
    }
  });
  it("lifecycle pins: source verified, point copies<=2, no future point, 30d recovery", () => {
    for (const k of ["immutable_purchased", "delete_source_after_verify_hash", "overwrite_existing"] as const) {
      const c = good(); c[k] = true;
      expect(validateDownloadVerifyHashClaim(c).ok).toBe(false);
    }
    for (const k of ["source_retained", "export_offered",
      "configurable", "encryption_required", "verify_hash_compare_required", "verify_hash_mismatch_blocks_required"] as const) {
      const c = good(); c[k] = false;
      expect(validateDownloadVerifyHashClaim(c).ok).toBe(false);
    }
    const excess = good(); excess.verify_hash_copy_count = 3;
    expect(validateDownloadVerifyHashClaim(excess).ok).toBe(false);
    const noChecksumed = good(); noChecksumed.verify_hash_copy_count = 1;
    expect(validateDownloadVerifyHashClaim(noChecksumed).defects)
      .toContain("verify-hash-copy-without-verified");
    const rec = good(); rec.recovery_window_days = 29;
    expect(validateDownloadVerifyHashClaim(rec).ok).toBe(false);
    const tg = good(); tg.storage_provider = "telegram";
    expect(validateDownloadVerifyHashClaim(tg).defects)
      .toContain("storage-provider-not-cloudflare-r2");
    const gh = good(); gh.storage_provider = "github";
    expect(validateDownloadVerifyHashClaim(gh).ok).toBe(false);
    const wh = good(); wh.warehouse_created = true;
    expect(validateDownloadVerifyHashClaim(wh).defects)
      .toContain("warehouse-claimed-created");
    const nod = good(); nod.real_creation_requires_james_nod = false;
    expect(validateDownloadVerifyHashClaim(nod).defects)
      .toContain("real-creation-nod-not-pinned");
    expect(planCockpitDownloadVerifyHash(
      { verifyHashCount: 2, verifiedCount: 2, fileCount: 2, verifyHashCopyCount: 2 }).ok).toBe(true);
    expect(planCockpitDownloadVerifyHash(
      { verifyHashCopyCount: 3 }).ok).toBe(false);
    const future = good(); future.future_point_allowed = true;
    expect(validateDownloadVerifyHashClaim(future).defects)
      .toContain("future-point-claimed-allowed");
    const noPoint = good(); noPoint.point_in_time_required = false;
    expect(validateDownloadVerifyHashClaim(noPoint).defects)
      .toContain("point-in-time-not-required");
    const old = good(); old.verify_hash_age_days = 366;
    expect(validateDownloadVerifyHashClaim(old).defects)
      .toContain("point-older-than-retention");
    const neg = good(); neg.verify_hash_age_days = -1;
    expect(validateDownloadVerifyHashClaim(neg).ok).toBe(false);
    expect(planCockpitDownloadVerifyHash({ verifyHashAgeDays: 30 }).ok).toBe(true);
    expect(planCockpitDownloadVerifyHash({ verifyHashAgeDays: 9999 }).ok).toBe(false);
  });

  it("verify_hash pct: null without records, exact percent otherwise", () => {
    expect(downloadVerifyHashPct(good())).toBeNull();
    const c = good();
    c.verify_hash_count = 4; c.verified_count = 1; c.pending_count = 3;
    c.file_count = 1;
    expect(validateDownloadVerifyHashClaim(c).ok).toBe(true);
    expect(downloadVerifyHashPct(c)).toBe(25);
    const bad = good(); bad.verify_hash_count = 2;
    expect(downloadVerifyHashPct(bad)).toBeNull();
    expect(downloadVerifyHashPct(null)).toBeNull();
  });
});
