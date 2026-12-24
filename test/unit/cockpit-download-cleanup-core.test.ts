import { describe, expect, it } from "vitest";
import {
  currentDownloadCleanupClaim,
  downloadCleanupLayout,
  downloadCleanupPct,
  downloadCleanupSummary,
  planCockpitDownloadCleanup,
  validateDownloadCleanupClaim,
} from "../../src/lib/cockpit-download-cleanup-core";

const good = () => structuredClone(currentDownloadCleanupClaim());

describe("cockpit-download-cleanup-core strict validation", () => {
  it("current claim passes, layout and summary labelled not-opened", () => {
    expect(validateDownloadCleanupClaim(good()).ok).toBe(true);
    expect(downloadCleanupLayout(good())).toEqual(
      [["cleanup-overview"], ["cleanup-details"], ["cleanup-check"]]);
    expect(downloadCleanupSummary(good())).toContain("清理总览");
    expect(downloadCleanupSummary(good())).toContain("暂无清理记录");
    expect(downloadCleanupSummary(good())).toContain("下载清理未开通");
    expect(downloadCleanupSummary(good())).toContain("R2加密冷仓至多两份");
    expect(downloadCleanupSummary(good())).toContain("真建仓待点头");
    expect(downloadCleanupSummary(good())).toContain("判定待补");
  });

  it("boundary counts/formats/scopes/columns pass", () => {
    for (const format of ["manual", "scheduled", "point-in-time", "full"]) {
      const c = good(); c.cleanup_mode = format;
      expect(validateDownloadCleanupClaim(c).ok).toBe(true);
    }
    for (const scope of ["brain", "user-data", "team", "system"]) {
      const c = good(); c.cleanup_scope = scope;
      expect(validateDownloadCleanupClaim(c).ok).toBe(true);
    }
    const c = good();
    c.cleanup_count = 99999;
    c.cleaned_count = 99999;
    c.pending_count = 0;
    c.file_count = 99999;
    c.max_cleanup_mb = 1024;
    c.snapshot_retention_days = 3650;
    c.cleanup_copy_count = 2;
    c.columns = 2;
    c.sections[0].badge_count = 999;
    expect(validateDownloadCleanupClaim(c).ok).toBe(true);
    expect(downloadCleanupLayout(c)).toEqual(
      [["cleanup-overview", "cleanup-details"], ["cleanup-check"]]);
    expect(downloadCleanupSummary(c)).toContain("示例清理记录 99999");
    const lo = good();
    lo.max_cleanup_mb = 1;
    lo.snapshot_retention_days = 1;
    expect(validateDownloadCleanupClaim(lo).ok).toBe(true);
  });

  it("out-of-range / non-integer / non-finite numbers rejected", () => {
    for (const bad of [-1, 100000, 1.5, "10", true, null,
      Number.NaN, Number.POSITIVE_INFINITY]) {
      const c = good(); c.cleanup_count = bad as never;
      expect(validateDownloadCleanupClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 1025, 2.5, "100", false]) {
      const c = good(); c.max_cleanup_mb = bad as never;
      expect(validateDownloadCleanupClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 3651, 1.5, "365", false]) {
      const c = good(); c.snapshot_retention_days = bad as never;
      expect(validateDownloadCleanupClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 3, 1.5, "1", null]) {
      const c = good(); c.columns = bad as never;
      expect(validateDownloadCleanupClaim(c).ok).toBe(false);
    }
    const format = good(); format.cleanup_mode = "Markdown";
    expect(validateDownloadCleanupClaim(format).ok).toBe(false);
    const scope = good(); scope.cleanup_scope = "Knowledge";
    expect(validateDownloadCleanupClaim(scope).ok).toBe(false);
  });

  it("non-boolean switches, locked active and open cleanup rejected", () => {
    for (const k of ["enabled", "example_data", "show_example_label",
      "integrity_check_required", "encryption_required", "official_bite_required",
      "cleanup_opened", "cleanup_available"] as const) {
      const c = good(); c[k] = 1 as never;
      expect(validateDownloadCleanupClaim(c).ok).toBe(false);
    }
    const locked = good();
    locked.active_section = "cleanup-view";
    expect(validateDownloadCleanupClaim(locked).defects)
      .toContain("active-section-locked");
    const open = good();
    open.sections[3].locked = false;
    expect(validateDownloadCleanupClaim(open).defects)
      .toContain("cleanup-view-not-locked");
    const unknown = good();
    unknown.active_section = "Cold-Overview";
    expect(validateDownloadCleanupClaim(unknown).ok).toBe(false);
    const history = good();
    history.active_section = "cleanup-check";
    expect(validateDownloadCleanupClaim(history).ok).toBe(true);
  });

  it("example/labels/opened/judgment pinned, counts reconcile", () => {
    const real = good(); real.data_source = "real-brain";
    expect(validateDownloadCleanupClaim(real).defects)
      .toContain("data-source-not-example");
    const hidden = good(); hidden.show_example_label = false;
    expect(validateDownloadCleanupClaim(hidden).defects)
      .toContain("example-label-hidden");
    const noLabels = good(); noLabels.integrity_check_required = false;
    expect(validateDownloadCleanupClaim(noLabels).defects)
      .toContain("integrity-check-not-required");
    const noConfirm = good(); noConfirm.confirmation_required = false;
    expect(validateDownloadCleanupClaim(noConfirm).defects)
      .toContain("confirmation-not-required");
    const noEnc = good(); noEnc.encryption_required = false;
    const keyStored = good(); keyStored.pre_cleanup_retention_check_required = false;
    expect(validateDownloadCleanupClaim(keyStored).defects).toContain("pre-cleanup-retention-check-not-required");
    const plain = good(); plain.auto_cleanup_opened = true;
    expect(validateDownloadCleanupClaim(plain).defects).toContain("auto-cleanup-opened");
    expect(validateDownloadCleanupClaim(noEnc).defects)
      .toContain("encryption-not-required");
    const noBite = good(); noBite.official_bite_required = false;
    expect(validateDownloadCleanupClaim(noBite).defects)
      .toContain("official-bite-not-required");
    const judged = good(); judged.judgment = "pass";
    expect(validateDownloadCleanupClaim(judged).defects)
      .toContain("judgment-not-pending");
    const opened = good(); opened.cleanup_opened = true;
    expect(validateDownloadCleanupClaim(opened).defects)
      .toContain("cleanup-claimed-opened");
    const upload = good(); upload.cleanup_available = true;
    expect(validateDownloadCleanupClaim(upload).defects)
      .toContain("cleanup-claimed-available");
    const mismatch = good();
    mismatch.cleanup_count = 10;
    mismatch.cleaned_count = 3;
    mismatch.pending_count = 3;
    mismatch.file_count = 3;
    expect(validateDownloadCleanupClaim(mismatch).defects)
      .toContain("cleaned-plus-pending-mismatch");
    const excessFiles = good();
    excessFiles.cleanup_count = 1; excessFiles.pending_count = 1;
    excessFiles.file_count = 1;
    expect(validateDownloadCleanupClaim(excessFiles).defects)
      .toContain("files-exceed-cleaned");
    const noFiles = good();
    noFiles.cleanup_count = 2; noFiles.cleaned_count = 2;
    expect(validateDownloadCleanupClaim(noFiles).defects)
      .toContain("cleaned-without-files");
    const off = good();
    off.enabled = false;
    off.cleanup_count = 1; off.pending_count = 1;
    expect(validateDownloadCleanupClaim(off).ok).toBe(false);
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    for (const [k, v] of [["facade_ready", true], ["accepted", true],
      ["purchasable", true], ["price", 0], ["price", 9.9]] as const) {
      const c = good(); c[k] = v as never;
      expect(validateDownloadCleanupClaim(c).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys rejected", () => {
    const missing = good() as unknown as Record<string, unknown>;
    delete missing.cleanup_count;
    expect(validateDownloadCleanupClaim(missing).ok).toBe(false);
    const extra = { ...good(), extra_key: 1 };
    expect(validateDownloadCleanupClaim(extra).ok).toBe(false);
    const homo = { ...good(), ["аccepted"]: false };
    expect(validateDownloadCleanupClaim(homo).ok).toBe(false);
    const homoT = { ...good(), ["confіrm_count"]: 0 };
    expect(validateDownloadCleanupClaim(homoT).ok).toBe(false);
    const homoD = { ...good(), ["ԁownload_cleanup_opened"]: false };
    expect(validateDownloadCleanupClaim(homoD).ok).toBe(false);
    const zw = { ...good(), ["cleanup_count​"]: 0 };
    expect(validateDownloadCleanupClaim(zw).ok).toBe(false);
    const fw = { ...good(), ["ｓnapshot_count"]: 0 };
    expect(validateDownloadCleanupClaim(fw).ok).toBe(false);
    const sym = { ...good(), [Symbol("x")]: 1 };
    expect(validateDownloadCleanupClaim(sym).ok).toBe(false);
    const entryBad = good();
    (entryBad.sections[0] as unknown as Record<string, unknown>)["lоcked"] = false;
    expect(validateDownloadCleanupClaim(entryBad).ok).toBe(false);
  });

  it("section order/labels/count pinned", () => {
    const swapped = good();
    [swapped.sections[0], swapped.sections[1]] =
      [swapped.sections[1], swapped.sections[0]];
    expect(validateDownloadCleanupClaim(swapped).ok).toBe(false);
    const relabel = good();
    relabel.sections[2].label_zh = "记录";
    expect(validateDownloadCleanupClaim(relabel).ok).toBe(false);
    const short = good();
    short.sections = short.sections.slice(0, 3);
    expect(validateDownloadCleanupClaim(short).ok).toBe(false);
  });

  it("non-object fail-closed, disabled empty layout/summary", () => {
    for (const bad of [null, 42, "x", [], true]) {
      expect(validateDownloadCleanupClaim(bad).ok).toBe(false);
    }
    const off = good(); off.enabled = false;
    expect(validateDownloadCleanupClaim(off).ok).toBe(true);
    expect(downloadCleanupLayout(off)).toEqual([]);
    expect(downloadCleanupSummary(off)).toBe("");
    expect(downloadCleanupLayout(null)).toEqual([]);
    expect(downloadCleanupSummary("x")).toBe("");
  });

  it("plan strict opts, pending recomputed, reducedMotion", () => {
    const p = planCockpitDownloadCleanup({
      cleanupCount: 25, cleanedCount: 10, fileCount: 10,
      cleanupMode: "point-in-time", cleanupScope: "user-data", snapshotRetentionDays: 900, columns: 2,
    });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.claim.pending_count).toBe(15);
      expect(p.summary_zh).toContain("待处理 15");
      expect(p.summary_zh).toContain("下载清理未开通");
      expect(p.price).toBeNull();
      expect(p.purchasable).toBe(false);
    }
    expect(planCockpitDownloadCleanup(
      { cleanupCount: 2, cleanedCount: 5, fileCount: 5 }).ok)
      .toBe(false);
    expect(planCockpitDownloadCleanup(
      { cleanupCount: 5, cleanedCount: 5 }).ok).toBe(false);
    expect(planCockpitDownloadCleanup(
      { cleanupCount: 5, fileCount: 1 }).ok).toBe(false);
    expect(planCockpitDownloadCleanup(
      { bogus: 1 } as never).ok).toBe(false);
    expect(planCockpitDownloadCleanup(
      { reducedMotion: 1 } as never).ok).toBe(false);
    const still = planCockpitDownloadCleanup(
      { cleanupCount: 10, cleanedCount: 10, fileCount: 10,
        reducedMotion: true });
    expect(still.ok).toBe(true);
    if (still.ok) {
      expect(still.layout).toEqual([]);
      expect(still.claim.cleanup_count).toBe(0);
      expect(still.claim.file_count).toBe(0);
    }
  });
  it("lifecycle pins: source retained, point copies<=2, no future point, 30d recovery", () => {
    for (const k of ["immutable_purchased", "delete_source_after_cleanup", "overwrite_existing"] as const) {
      const c = good(); c[k] = true;
      expect(validateDownloadCleanupClaim(c).ok).toBe(false);
    }
    for (const k of ["source_retained", "export_offered",
      "configurable", "encryption_required", "pre_cleanup_retention_check_required"] as const) {
      const c = good(); c[k] = false;
      expect(validateDownloadCleanupClaim(c).ok).toBe(false);
    }
    const excess = good(); excess.cleanup_copy_count = 3;
    expect(validateDownloadCleanupClaim(excess).ok).toBe(false);
    const noCleanuped = good(); noCleanuped.cleanup_copy_count = 1;
    expect(validateDownloadCleanupClaim(noCleanuped).defects)
      .toContain("cleanup-copy-without-cleaned");
    const rec = good(); rec.recovery_window_days = 29;
    expect(validateDownloadCleanupClaim(rec).ok).toBe(false);
    const tg = good(); tg.storage_provider = "telegram";
    expect(validateDownloadCleanupClaim(tg).defects)
      .toContain("storage-provider-not-cloudflare-r2");
    const gh = good(); gh.storage_provider = "github";
    expect(validateDownloadCleanupClaim(gh).ok).toBe(false);
    const wh = good(); wh.warehouse_created = true;
    expect(validateDownloadCleanupClaim(wh).defects)
      .toContain("warehouse-claimed-created");
    const nod = good(); nod.real_creation_requires_james_nod = false;
    expect(validateDownloadCleanupClaim(nod).defects)
      .toContain("real-creation-nod-not-pinned");
    expect(planCockpitDownloadCleanup(
      { cleanupCount: 2, cleanedCount: 2, fileCount: 2, cleanupCopyCount: 2 }).ok).toBe(true);
    expect(planCockpitDownloadCleanup(
      { cleanupCopyCount: 3 }).ok).toBe(false);
    const future = good(); future.future_point_allowed = true;
    expect(validateDownloadCleanupClaim(future).defects)
      .toContain("future-point-claimed-allowed");
    const noPoint = good(); noPoint.point_in_time_required = false;
    expect(validateDownloadCleanupClaim(noPoint).defects)
      .toContain("point-in-time-not-required");
    const old = good(); old.cleanup_age_days = 366;
    expect(validateDownloadCleanupClaim(old).defects)
      .toContain("point-older-than-retention");
    const neg = good(); neg.cleanup_age_days = -1;
    expect(validateDownloadCleanupClaim(neg).ok).toBe(false);
    expect(planCockpitDownloadCleanup({ cleanupAgeDays: 30 }).ok).toBe(true);
    expect(planCockpitDownloadCleanup({ cleanupAgeDays: 9999 }).ok).toBe(false);
  });

  it("cleanup pct: null without records, exact percent otherwise", () => {
    expect(downloadCleanupPct(good())).toBeNull();
    const c = good();
    c.cleanup_count = 4; c.cleaned_count = 1; c.pending_count = 3;
    c.file_count = 1;
    expect(validateDownloadCleanupClaim(c).ok).toBe(true);
    expect(downloadCleanupPct(c)).toBe(25);
    const bad = good(); bad.cleanup_count = 2;
    expect(downloadCleanupPct(bad)).toBeNull();
    expect(downloadCleanupPct(null)).toBeNull();
  });
});
