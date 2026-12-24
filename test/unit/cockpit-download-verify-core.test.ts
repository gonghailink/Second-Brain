import { describe, expect, it } from "vitest";
import {
  currentDownloadVerifyClaim,
  downloadVerifyLayout,
  downloadVerifyPct,
  downloadVerifySummary,
  planCockpitDownloadVerify,
  validateDownloadVerifyClaim,
} from "../../src/lib/cockpit-download-verify-core";

const good = () => structuredClone(currentDownloadVerifyClaim());

describe("cockpit-download-verify-core strict validation", () => {
  it("current claim passes, layout and summary labelled not-opened", () => {
    expect(validateDownloadVerifyClaim(good()).ok).toBe(true);
    expect(downloadVerifyLayout(good())).toEqual(
      [["verify-overview"], ["verify-details"], ["verify-check"]]);
    expect(downloadVerifySummary(good())).toContain("校验总览");
    expect(downloadVerifySummary(good())).toContain("暂无校验记录");
    expect(downloadVerifySummary(good())).toContain("下载校验未开通");
    expect(downloadVerifySummary(good())).toContain("R2加密冷仓至多两份");
    expect(downloadVerifySummary(good())).toContain("真建仓待点头");
    expect(downloadVerifySummary(good())).toContain("判定待补");
  });

  it("boundary counts/formats/scopes/columns pass", () => {
    for (const format of ["manual", "scheduled", "point-in-time", "full"]) {
      const c = good(); c.verify_mode = format;
      expect(validateDownloadVerifyClaim(c).ok).toBe(true);
    }
    for (const scope of ["brain", "user-data", "team", "system"]) {
      const c = good(); c.verify_scope = scope;
      expect(validateDownloadVerifyClaim(c).ok).toBe(true);
    }
    const c = good();
    c.verify_count = 99999;
    c.verified_count = 99999;
    c.pending_count = 0;
    c.file_count = 99999;
    c.max_verify_mb = 1024;
    c.snapshot_retention_days = 3650;
    c.verify_copy_count = 2;
    c.columns = 2;
    c.sections[0].badge_count = 999;
    expect(validateDownloadVerifyClaim(c).ok).toBe(true);
    expect(downloadVerifyLayout(c)).toEqual(
      [["verify-overview", "verify-details"], ["verify-check"]]);
    expect(downloadVerifySummary(c)).toContain("示例校验记录 99999");
    const lo = good();
    lo.max_verify_mb = 1;
    lo.snapshot_retention_days = 1;
    expect(validateDownloadVerifyClaim(lo).ok).toBe(true);
  });

  it("out-of-range / non-integer / non-finite numbers rejected", () => {
    for (const bad of [-1, 100000, 1.5, "10", true, null,
      Number.NaN, Number.POSITIVE_INFINITY]) {
      const c = good(); c.verify_count = bad as never;
      expect(validateDownloadVerifyClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 1025, 2.5, "100", false]) {
      const c = good(); c.max_verify_mb = bad as never;
      expect(validateDownloadVerifyClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 3651, 1.5, "365", false]) {
      const c = good(); c.snapshot_retention_days = bad as never;
      expect(validateDownloadVerifyClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 3, 1.5, "1", null]) {
      const c = good(); c.columns = bad as never;
      expect(validateDownloadVerifyClaim(c).ok).toBe(false);
    }
    const format = good(); format.verify_mode = "Markdown";
    expect(validateDownloadVerifyClaim(format).ok).toBe(false);
    const scope = good(); scope.verify_scope = "Knowledge";
    expect(validateDownloadVerifyClaim(scope).ok).toBe(false);
  });

  it("non-boolean switches, locked active and open verify rejected", () => {
    for (const k of ["enabled", "example_data", "show_example_label",
      "integrity_check_required", "encryption_required", "official_bite_required",
      "verify_opened", "verify_available"] as const) {
      const c = good(); c[k] = 1 as never;
      expect(validateDownloadVerifyClaim(c).ok).toBe(false);
    }
    const locked = good();
    locked.active_section = "verify-view";
    expect(validateDownloadVerifyClaim(locked).defects)
      .toContain("active-section-locked");
    const open = good();
    open.sections[3].locked = false;
    expect(validateDownloadVerifyClaim(open).defects)
      .toContain("verify-view-not-locked");
    const unknown = good();
    unknown.active_section = "Cold-Overview";
    expect(validateDownloadVerifyClaim(unknown).ok).toBe(false);
    const history = good();
    history.active_section = "verify-check";
    expect(validateDownloadVerifyClaim(history).ok).toBe(true);
  });

  it("example/labels/opened/judgment pinned, counts reconcile", () => {
    const real = good(); real.data_source = "real-brain";
    expect(validateDownloadVerifyClaim(real).defects)
      .toContain("data-source-not-example");
    const hidden = good(); hidden.show_example_label = false;
    expect(validateDownloadVerifyClaim(hidden).defects)
      .toContain("example-label-hidden");
    const noLabels = good(); noLabels.integrity_check_required = false;
    expect(validateDownloadVerifyClaim(noLabels).defects)
      .toContain("integrity-check-not-required");
    const noConfirm = good(); noConfirm.confirmation_required = false;
    expect(validateDownloadVerifyClaim(noConfirm).defects)
      .toContain("confirmation-not-required");
    const noEnc = good(); noEnc.encryption_required = false;
    expect(validateDownloadVerifyClaim(noEnc).defects)
      .toContain("encryption-not-required");
    const noBite = good(); noBite.official_bite_required = false;
    expect(validateDownloadVerifyClaim(noBite).defects)
      .toContain("official-bite-not-required");
    const judged = good(); judged.judgment = "pass";
    expect(validateDownloadVerifyClaim(judged).defects)
      .toContain("judgment-not-pending");
    const opened = good(); opened.verify_opened = true;
    expect(validateDownloadVerifyClaim(opened).defects)
      .toContain("verify-claimed-opened");
    const upload = good(); upload.verify_available = true;
    expect(validateDownloadVerifyClaim(upload).defects)
      .toContain("verify-claimed-available");
    const mismatch = good();
    mismatch.verify_count = 10;
    mismatch.verified_count = 3;
    mismatch.pending_count = 3;
    mismatch.file_count = 3;
    expect(validateDownloadVerifyClaim(mismatch).defects)
      .toContain("verified-plus-pending-mismatch");
    const excessFiles = good();
    excessFiles.verify_count = 1; excessFiles.pending_count = 1;
    excessFiles.file_count = 1;
    expect(validateDownloadVerifyClaim(excessFiles).defects)
      .toContain("files-exceed-verified");
    const noFiles = good();
    noFiles.verify_count = 2; noFiles.verified_count = 2;
    expect(validateDownloadVerifyClaim(noFiles).defects)
      .toContain("verified-without-files");
    const off = good();
    off.enabled = false;
    off.verify_count = 1; off.pending_count = 1;
    expect(validateDownloadVerifyClaim(off).ok).toBe(false);
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    for (const [k, v] of [["facade_ready", true], ["accepted", true],
      ["purchasable", true], ["price", 0], ["price", 9.9]] as const) {
      const c = good(); c[k] = v as never;
      expect(validateDownloadVerifyClaim(c).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys rejected", () => {
    const missing = good() as unknown as Record<string, unknown>;
    delete missing.verify_count;
    expect(validateDownloadVerifyClaim(missing).ok).toBe(false);
    const extra = { ...good(), extra_key: 1 };
    expect(validateDownloadVerifyClaim(extra).ok).toBe(false);
    const homo = { ...good(), ["аccepted"]: false };
    expect(validateDownloadVerifyClaim(homo).ok).toBe(false);
    const homoT = { ...good(), ["confіrm_count"]: 0 };
    expect(validateDownloadVerifyClaim(homoT).ok).toBe(false);
    const homoD = { ...good(), ["ԁownload_verify_opened"]: false };
    expect(validateDownloadVerifyClaim(homoD).ok).toBe(false);
    const zw = { ...good(), ["verify_count​"]: 0 };
    expect(validateDownloadVerifyClaim(zw).ok).toBe(false);
    const fw = { ...good(), ["ｓnapshot_count"]: 0 };
    expect(validateDownloadVerifyClaim(fw).ok).toBe(false);
    const sym = { ...good(), [Symbol("x")]: 1 };
    expect(validateDownloadVerifyClaim(sym).ok).toBe(false);
    const entryBad = good();
    (entryBad.sections[0] as unknown as Record<string, unknown>)["lоcked"] = false;
    expect(validateDownloadVerifyClaim(entryBad).ok).toBe(false);
  });

  it("section order/labels/count pinned", () => {
    const swapped = good();
    [swapped.sections[0], swapped.sections[1]] =
      [swapped.sections[1], swapped.sections[0]];
    expect(validateDownloadVerifyClaim(swapped).ok).toBe(false);
    const relabel = good();
    relabel.sections[2].label_zh = "记录";
    expect(validateDownloadVerifyClaim(relabel).ok).toBe(false);
    const short = good();
    short.sections = short.sections.slice(0, 3);
    expect(validateDownloadVerifyClaim(short).ok).toBe(false);
  });

  it("non-object fail-closed, disabled empty layout/summary", () => {
    for (const bad of [null, 42, "x", [], true]) {
      expect(validateDownloadVerifyClaim(bad).ok).toBe(false);
    }
    const off = good(); off.enabled = false;
    expect(validateDownloadVerifyClaim(off).ok).toBe(true);
    expect(downloadVerifyLayout(off)).toEqual([]);
    expect(downloadVerifySummary(off)).toBe("");
    expect(downloadVerifyLayout(null)).toEqual([]);
    expect(downloadVerifySummary("x")).toBe("");
  });

  it("plan strict opts, pending recomputed, reducedMotion", () => {
    const p = planCockpitDownloadVerify({
      verifyCount: 25, verifiedCount: 10, fileCount: 10,
      verifyMode: "point-in-time", verifyScope: "user-data", snapshotRetentionDays: 900, columns: 2,
    });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.claim.pending_count).toBe(15);
      expect(p.summary_zh).toContain("待处理 15");
      expect(p.summary_zh).toContain("下载校验未开通");
      expect(p.price).toBeNull();
      expect(p.purchasable).toBe(false);
    }
    expect(planCockpitDownloadVerify(
      { verifyCount: 2, verifiedCount: 5, fileCount: 5 }).ok)
      .toBe(false);
    expect(planCockpitDownloadVerify(
      { verifyCount: 5, verifiedCount: 5 }).ok).toBe(false);
    expect(planCockpitDownloadVerify(
      { verifyCount: 5, fileCount: 1 }).ok).toBe(false);
    expect(planCockpitDownloadVerify(
      { bogus: 1 } as never).ok).toBe(false);
    expect(planCockpitDownloadVerify(
      { reducedMotion: 1 } as never).ok).toBe(false);
    const still = planCockpitDownloadVerify(
      { verifyCount: 10, verifiedCount: 10, fileCount: 10,
        reducedMotion: true });
    expect(still.ok).toBe(true);
    if (still.ok) {
      expect(still.layout).toEqual([]);
      expect(still.claim.verify_count).toBe(0);
      expect(still.claim.file_count).toBe(0);
    }
  });
  it("lifecycle pins: source retained, point copies<=2, no future point, 30d recovery", () => {
    for (const k of ["immutable_purchased", "delete_source_after_verify", "overwrite_existing"] as const) {
      const c = good(); c[k] = true;
      expect(validateDownloadVerifyClaim(c).ok).toBe(false);
    }
    for (const k of ["source_retained", "export_offered",
      "configurable", "encryption_required"] as const) {
      const c = good(); c[k] = false;
      expect(validateDownloadVerifyClaim(c).ok).toBe(false);
    }
    const excess = good(); excess.verify_copy_count = 3;
    expect(validateDownloadVerifyClaim(excess).ok).toBe(false);
    const noVerified = good(); noVerified.verify_copy_count = 1;
    expect(validateDownloadVerifyClaim(noVerified).defects)
      .toContain("verify-copy-without-verified");
    const rec = good(); rec.recovery_window_days = 29;
    expect(validateDownloadVerifyClaim(rec).ok).toBe(false);
    const tg = good(); tg.storage_provider = "telegram";
    expect(validateDownloadVerifyClaim(tg).defects)
      .toContain("storage-provider-not-cloudflare-r2");
    const gh = good(); gh.storage_provider = "github";
    expect(validateDownloadVerifyClaim(gh).ok).toBe(false);
    const wh = good(); wh.warehouse_created = true;
    expect(validateDownloadVerifyClaim(wh).defects)
      .toContain("warehouse-claimed-created");
    const nod = good(); nod.real_creation_requires_james_nod = false;
    expect(validateDownloadVerifyClaim(nod).defects)
      .toContain("real-creation-nod-not-pinned");
    expect(planCockpitDownloadVerify(
      { verifyCount: 2, verifiedCount: 2, fileCount: 2, verifyCopyCount: 2 }).ok).toBe(true);
    expect(planCockpitDownloadVerify(
      { verifyCopyCount: 3 }).ok).toBe(false);
    const future = good(); future.future_point_allowed = true;
    expect(validateDownloadVerifyClaim(future).defects)
      .toContain("future-point-claimed-allowed");
    const noPoint = good(); noPoint.point_in_time_required = false;
    expect(validateDownloadVerifyClaim(noPoint).defects)
      .toContain("point-in-time-not-required");
    const old = good(); old.verify_age_days = 366;
    expect(validateDownloadVerifyClaim(old).defects)
      .toContain("point-older-than-retention");
    const neg = good(); neg.verify_age_days = -1;
    expect(validateDownloadVerifyClaim(neg).ok).toBe(false);
    expect(planCockpitDownloadVerify({ verifyAgeDays: 30 }).ok).toBe(true);
    expect(planCockpitDownloadVerify({ verifyAgeDays: 9999 }).ok).toBe(false);
  });

  it("verify pct: null without records, exact percent otherwise", () => {
    expect(downloadVerifyPct(good())).toBeNull();
    const c = good();
    c.verify_count = 4; c.verified_count = 1; c.pending_count = 3;
    c.file_count = 1;
    expect(validateDownloadVerifyClaim(c).ok).toBe(true);
    expect(downloadVerifyPct(c)).toBe(25);
    const bad = good(); bad.verify_count = 2;
    expect(downloadVerifyPct(bad)).toBeNull();
    expect(downloadVerifyPct(null)).toBeNull();
  });
});
