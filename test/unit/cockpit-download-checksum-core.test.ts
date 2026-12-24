import { describe, expect, it } from "vitest";
import {
  currentDownloadChecksumClaim,
  downloadChecksumLayout,
  downloadChecksumPct,
  downloadChecksumSummary,
  planCockpitDownloadChecksum,
  validateDownloadChecksumClaim,
} from "../../src/lib/cockpit-download-checksum-core";

const good = () => structuredClone(currentDownloadChecksumClaim());

describe("cockpit-download-checksum-core strict validation", () => {
  it("current claim passes, layout and summary labelled not-opened", () => {
    expect(validateDownloadChecksumClaim(good()).ok).toBe(true);
    expect(downloadChecksumLayout(good())).toEqual(
      [["checksum-overview"], ["checksum-details"], ["checksum-check"]]);
    expect(downloadChecksumSummary(good())).toContain("校验和总览");
    expect(downloadChecksumSummary(good())).toContain("暂无校验和记录");
    expect(downloadChecksumSummary(good())).toContain("下载校验和未开通");
    expect(downloadChecksumSummary(good())).toContain("R2加密冷仓至多两份");
    expect(downloadChecksumSummary(good())).toContain("真建仓待点头");
    expect(downloadChecksumSummary(good())).toContain("判定待补");
    expect(downloadChecksumSummary(good())).toContain("校验和须带哈希核对");
    expect(downloadChecksumSummary(good())).toContain("不自动生成校验和不永久删除");
    expect(downloadChecksumSummary(good())).toContain("校验和不匹配须阻断");
  });

  it("boundary counts/formats/scopes/columns pass", () => {
    for (const format of ["manual", "scheduled", "point-in-time", "full"]) {
      const c = good(); c.checksum_mode = format;
      expect(validateDownloadChecksumClaim(c).ok).toBe(true);
    }
    for (const scope of ["brain", "user-data", "team", "system"]) {
      const c = good(); c.checksum_scope = scope;
      expect(validateDownloadChecksumClaim(c).ok).toBe(true);
    }
    const c = good();
    c.checksum_count = 99999;
    c.verified_count = 99999;
    c.pending_count = 0;
    c.file_count = 99999;
    c.max_checksum_mb = 1024;
    c.snapshot_retention_days = 3650;
    c.checksum_copy_count = 2;
    c.columns = 2;
    c.sections[0].badge_count = 999;
    expect(validateDownloadChecksumClaim(c).ok).toBe(true);
    expect(downloadChecksumLayout(c)).toEqual(
      [["checksum-overview", "checksum-details"], ["checksum-check"]]);
    expect(downloadChecksumSummary(c)).toContain("示例校验和记录 99999");
    const lo = good();
    lo.max_checksum_mb = 1;
    lo.snapshot_retention_days = 1;
    expect(validateDownloadChecksumClaim(lo).ok).toBe(true);
  });

  it("out-of-range / non-integer / non-finite numbers rejected", () => {
    for (const bad of [-1, 100000, 1.5, "10", true, null,
      Number.NaN, Number.POSITIVE_INFINITY]) {
      const c = good(); c.checksum_count = bad as never;
      expect(validateDownloadChecksumClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 1025, 2.5, "100", false]) {
      const c = good(); c.max_checksum_mb = bad as never;
      expect(validateDownloadChecksumClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 3651, 1.5, "365", false]) {
      const c = good(); c.snapshot_retention_days = bad as never;
      expect(validateDownloadChecksumClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 3, 1.5, "1", null]) {
      const c = good(); c.columns = bad as never;
      expect(validateDownloadChecksumClaim(c).ok).toBe(false);
    }
    const format = good(); format.checksum_mode = "Markdown";
    expect(validateDownloadChecksumClaim(format).ok).toBe(false);
    const scope = good(); scope.checksum_scope = "Knowledge";
    expect(validateDownloadChecksumClaim(scope).ok).toBe(false);
  });

  it("non-boolean switches, locked active and open checksum rejected", () => {
    for (const k of ["enabled", "example_data", "show_example_label",
      "integrity_check_required", "encryption_required", "official_bite_required",
      "checksum_opened", "checksum_available"] as const) {
      const c = good(); c[k] = 1 as never;
      expect(validateDownloadChecksumClaim(c).ok).toBe(false);
    }
    const locked = good();
    locked.active_section = "checksum-view";
    expect(validateDownloadChecksumClaim(locked).defects)
      .toContain("active-section-locked");
    const open = good();
    open.sections[3].locked = false;
    expect(validateDownloadChecksumClaim(open).defects)
      .toContain("checksum-view-not-locked");
    const unknown = good();
    unknown.active_section = "Cold-Overview";
    expect(validateDownloadChecksumClaim(unknown).ok).toBe(false);
    const history = good();
    history.active_section = "checksum-check";
    expect(validateDownloadChecksumClaim(history).ok).toBe(true);
  });

  it("example/labels/opened/judgment pinned, counts reconcile", () => {
    const real = good(); real.data_source = "real-brain";
    expect(validateDownloadChecksumClaim(real).defects)
      .toContain("data-source-not-example");
    const hidden = good(); hidden.show_example_label = false;
    expect(validateDownloadChecksumClaim(hidden).defects)
      .toContain("example-label-hidden");
    const noLabels = good(); noLabels.integrity_check_required = false;
    expect(validateDownloadChecksumClaim(noLabels).defects)
      .toContain("integrity-check-not-required");
    const noConfirm = good(); noConfirm.confirmation_required = false;
    expect(validateDownloadChecksumClaim(noConfirm).defects)
      .toContain("confirmation-not-required");
    const noEnc = good(); noEnc.encryption_required = false;
    const keyStored = good(); keyStored.checksum_hash_required = false;
    expect(validateDownloadChecksumClaim(keyStored).defects).toContain("checksum-hash-not-required");
    const mismatchBlocks = good(); mismatchBlocks.checksum_mismatch_blocks_required = false;
    expect(validateDownloadChecksumClaim(mismatchBlocks).defects).toContain("checksum-mismatch-not-blocking");
    const plain = good(); plain.auto_checksum_opened = true;
    expect(validateDownloadChecksumClaim(plain).defects).toContain("auto-checksum-opened");
    expect(validateDownloadChecksumClaim(noEnc).defects)
      .toContain("encryption-not-required");
    const noBite = good(); noBite.official_bite_required = false;
    expect(validateDownloadChecksumClaim(noBite).defects)
      .toContain("official-bite-not-required");
    const judged = good(); judged.judgment = "pass";
    expect(validateDownloadChecksumClaim(judged).defects)
      .toContain("judgment-not-pending");
    const opened = good(); opened.checksum_opened = true;
    expect(validateDownloadChecksumClaim(opened).defects)
      .toContain("checksum-claimed-opened");
    const upload = good(); upload.checksum_available = true;
    expect(validateDownloadChecksumClaim(upload).defects)
      .toContain("checksum-claimed-available");
    const mismatch = good();
    mismatch.checksum_count = 10;
    mismatch.verified_count = 3;
    mismatch.pending_count = 3;
    mismatch.file_count = 3;
    expect(validateDownloadChecksumClaim(mismatch).defects)
      .toContain("verified-plus-pending-mismatch");
    const excessFiles = good();
    excessFiles.checksum_count = 1; excessFiles.pending_count = 1;
    excessFiles.file_count = 1;
    expect(validateDownloadChecksumClaim(excessFiles).defects)
      .toContain("files-exceed-verified");
    const noFiles = good();
    noFiles.checksum_count = 2; noFiles.verified_count = 2;
    expect(validateDownloadChecksumClaim(noFiles).defects)
      .toContain("verified-without-files");
    const off = good();
    off.enabled = false;
    off.checksum_count = 1; off.pending_count = 1;
    expect(validateDownloadChecksumClaim(off).ok).toBe(false);
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    for (const [k, v] of [["facade_ready", true], ["accepted", true],
      ["purchasable", true], ["price", 0], ["price", 9.9]] as const) {
      const c = good(); c[k] = v as never;
      expect(validateDownloadChecksumClaim(c).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys rejected", () => {
    const missing = good() as unknown as Record<string, unknown>;
    delete missing.checksum_count;
    expect(validateDownloadChecksumClaim(missing).ok).toBe(false);
    const extra = { ...good(), extra_key: 1 };
    expect(validateDownloadChecksumClaim(extra).ok).toBe(false);
    const homo = { ...good(), ["аccepted"]: false };
    expect(validateDownloadChecksumClaim(homo).ok).toBe(false);
    const homoT = { ...good(), ["confіrm_count"]: 0 };
    expect(validateDownloadChecksumClaim(homoT).ok).toBe(false);
    const homoD = { ...good(), ["ԁownload_checksum_opened"]: false };
    expect(validateDownloadChecksumClaim(homoD).ok).toBe(false);
    const zw = { ...good(), ["checksum_count​"]: 0 };
    expect(validateDownloadChecksumClaim(zw).ok).toBe(false);
    const fw = { ...good(), ["ｓnapshot_count"]: 0 };
    expect(validateDownloadChecksumClaim(fw).ok).toBe(false);
    const sym = { ...good(), [Symbol("x")]: 1 };
    expect(validateDownloadChecksumClaim(sym).ok).toBe(false);
    const entryBad = good();
    (entryBad.sections[0] as unknown as Record<string, unknown>)["lоcked"] = false;
    expect(validateDownloadChecksumClaim(entryBad).ok).toBe(false);
  });

  it("section order/labels/count pinned", () => {
    const swapped = good();
    [swapped.sections[0], swapped.sections[1]] =
      [swapped.sections[1], swapped.sections[0]];
    expect(validateDownloadChecksumClaim(swapped).ok).toBe(false);
    const relabel = good();
    relabel.sections[2].label_zh = "记录";
    expect(validateDownloadChecksumClaim(relabel).ok).toBe(false);
    const short = good();
    short.sections = short.sections.slice(0, 3);
    expect(validateDownloadChecksumClaim(short).ok).toBe(false);
  });

  it("non-object fail-closed, disabled empty layout/summary", () => {
    for (const bad of [null, 42, "x", [], true]) {
      expect(validateDownloadChecksumClaim(bad).ok).toBe(false);
    }
    const off = good(); off.enabled = false;
    expect(validateDownloadChecksumClaim(off).ok).toBe(true);
    expect(downloadChecksumLayout(off)).toEqual([]);
    expect(downloadChecksumSummary(off)).toBe("");
    expect(downloadChecksumLayout(null)).toEqual([]);
    expect(downloadChecksumSummary("x")).toBe("");
  });

  it("plan strict opts, pending recomputed, reducedMotion", () => {
    const p = planCockpitDownloadChecksum({
      checksumCount: 25, verifiedCount: 10, fileCount: 10,
      checksumMode: "point-in-time", checksumScope: "user-data", snapshotRetentionDays: 900, columns: 2,
    });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.claim.pending_count).toBe(15);
      expect(p.summary_zh).toContain("待处理 15");
      expect(p.summary_zh).toContain("下载校验和未开通");
      expect(p.price).toBeNull();
      expect(p.purchasable).toBe(false);
    }
    expect(planCockpitDownloadChecksum(
      { checksumCount: 2, verifiedCount: 5, fileCount: 5 }).ok)
      .toBe(false);
    expect(planCockpitDownloadChecksum(
      { checksumCount: 5, verifiedCount: 5 }).ok).toBe(false);
    expect(planCockpitDownloadChecksum(
      { checksumCount: 5, fileCount: 1 }).ok).toBe(false);
    expect(planCockpitDownloadChecksum(
      { bogus: 1 } as never).ok).toBe(false);
    expect(planCockpitDownloadChecksum(
      { reducedMotion: 1 } as never).ok).toBe(false);
    const still = planCockpitDownloadChecksum(
      { checksumCount: 10, verifiedCount: 10, fileCount: 10,
        reducedMotion: true });
    expect(still.ok).toBe(true);
    if (still.ok) {
      expect(still.layout).toEqual([]);
      expect(still.claim.checksum_count).toBe(0);
      expect(still.claim.file_count).toBe(0);
    }
  });
  it("lifecycle pins: source verified, point copies<=2, no future point, 30d recovery", () => {
    for (const k of ["immutable_purchased", "delete_source_after_checksum", "overwrite_existing"] as const) {
      const c = good(); c[k] = true;
      expect(validateDownloadChecksumClaim(c).ok).toBe(false);
    }
    for (const k of ["source_retained", "export_offered",
      "configurable", "encryption_required", "checksum_hash_required", "checksum_mismatch_blocks_required"] as const) {
      const c = good(); c[k] = false;
      expect(validateDownloadChecksumClaim(c).ok).toBe(false);
    }
    const excess = good(); excess.checksum_copy_count = 3;
    expect(validateDownloadChecksumClaim(excess).ok).toBe(false);
    const noChecksumed = good(); noChecksumed.checksum_copy_count = 1;
    expect(validateDownloadChecksumClaim(noChecksumed).defects)
      .toContain("checksum-copy-without-verified");
    const rec = good(); rec.recovery_window_days = 29;
    expect(validateDownloadChecksumClaim(rec).ok).toBe(false);
    const tg = good(); tg.storage_provider = "telegram";
    expect(validateDownloadChecksumClaim(tg).defects)
      .toContain("storage-provider-not-cloudflare-r2");
    const gh = good(); gh.storage_provider = "github";
    expect(validateDownloadChecksumClaim(gh).ok).toBe(false);
    const wh = good(); wh.warehouse_created = true;
    expect(validateDownloadChecksumClaim(wh).defects)
      .toContain("warehouse-claimed-created");
    const nod = good(); nod.real_creation_requires_james_nod = false;
    expect(validateDownloadChecksumClaim(nod).defects)
      .toContain("real-creation-nod-not-pinned");
    expect(planCockpitDownloadChecksum(
      { checksumCount: 2, verifiedCount: 2, fileCount: 2, checksumCopyCount: 2 }).ok).toBe(true);
    expect(planCockpitDownloadChecksum(
      { checksumCopyCount: 3 }).ok).toBe(false);
    const future = good(); future.future_point_allowed = true;
    expect(validateDownloadChecksumClaim(future).defects)
      .toContain("future-point-claimed-allowed");
    const noPoint = good(); noPoint.point_in_time_required = false;
    expect(validateDownloadChecksumClaim(noPoint).defects)
      .toContain("point-in-time-not-required");
    const old = good(); old.checksum_age_days = 366;
    expect(validateDownloadChecksumClaim(old).defects)
      .toContain("point-older-than-retention");
    const neg = good(); neg.checksum_age_days = -1;
    expect(validateDownloadChecksumClaim(neg).ok).toBe(false);
    expect(planCockpitDownloadChecksum({ checksumAgeDays: 30 }).ok).toBe(true);
    expect(planCockpitDownloadChecksum({ checksumAgeDays: 9999 }).ok).toBe(false);
  });

  it("checksum pct: null without records, exact percent otherwise", () => {
    expect(downloadChecksumPct(good())).toBeNull();
    const c = good();
    c.checksum_count = 4; c.verified_count = 1; c.pending_count = 3;
    c.file_count = 1;
    expect(validateDownloadChecksumClaim(c).ok).toBe(true);
    expect(downloadChecksumPct(c)).toBe(25);
    const bad = good(); bad.checksum_count = 2;
    expect(downloadChecksumPct(bad)).toBeNull();
    expect(downloadChecksumPct(null)).toBeNull();
  });
});
