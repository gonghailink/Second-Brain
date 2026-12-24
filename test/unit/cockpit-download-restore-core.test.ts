import { describe, expect, it } from "vitest";
import {
  currentDownloadRestoreClaim,
  downloadRestoreLayout,
  downloadRestorePct,
  downloadRestoreSummary,
  planCockpitDownloadRestore,
  validateDownloadRestoreClaim,
} from "../../src/lib/cockpit-download-restore-core";

const good = () => structuredClone(currentDownloadRestoreClaim());

describe("cockpit-download-restore-core strict validation", () => {
  it("current claim passes, layout and summary labelled not-opened", () => {
    expect(validateDownloadRestoreClaim(good()).ok).toBe(true);
    expect(downloadRestoreLayout(good())).toEqual(
      [["restore-overview"], ["restore-details"], ["restore-check"]]);
    expect(downloadRestoreSummary(good())).toContain("恢复总览");
    expect(downloadRestoreSummary(good())).toContain("暂无恢复记录");
    expect(downloadRestoreSummary(good())).toContain("下载恢复未开通");
    expect(downloadRestoreSummary(good())).toContain("R2加密冷仓至多两份");
    expect(downloadRestoreSummary(good())).toContain("真建仓待点头");
    expect(downloadRestoreSummary(good())).toContain("判定待补");
  });

  it("boundary counts/formats/scopes/columns pass", () => {
    for (const format of ["manual", "scheduled", "point-in-time", "full"]) {
      const c = good(); c.restore_mode = format;
      expect(validateDownloadRestoreClaim(c).ok).toBe(true);
    }
    for (const scope of ["brain", "user-data", "team", "system"]) {
      const c = good(); c.restore_scope = scope;
      expect(validateDownloadRestoreClaim(c).ok).toBe(true);
    }
    const c = good();
    c.restore_count = 99999;
    c.restored_count = 99999;
    c.pending_count = 0;
    c.file_count = 99999;
    c.max_restore_mb = 1024;
    c.snapshot_retention_days = 3650;
    c.restore_copy_count = 2;
    c.columns = 2;
    c.sections[0].badge_count = 999;
    expect(validateDownloadRestoreClaim(c).ok).toBe(true);
    expect(downloadRestoreLayout(c)).toEqual(
      [["restore-overview", "restore-details"], ["restore-check"]]);
    expect(downloadRestoreSummary(c)).toContain("示例恢复记录 99999");
    const lo = good();
    lo.max_restore_mb = 1;
    lo.snapshot_retention_days = 1;
    expect(validateDownloadRestoreClaim(lo).ok).toBe(true);
  });

  it("out-of-range / non-integer / non-finite numbers rejected", () => {
    for (const bad of [-1, 100000, 1.5, "10", true, null,
      Number.NaN, Number.POSITIVE_INFINITY]) {
      const c = good(); c.restore_count = bad as never;
      expect(validateDownloadRestoreClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 1025, 2.5, "100", false]) {
      const c = good(); c.max_restore_mb = bad as never;
      expect(validateDownloadRestoreClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 3651, 1.5, "365", false]) {
      const c = good(); c.snapshot_retention_days = bad as never;
      expect(validateDownloadRestoreClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 3, 1.5, "1", null]) {
      const c = good(); c.columns = bad as never;
      expect(validateDownloadRestoreClaim(c).ok).toBe(false);
    }
    const format = good(); format.restore_mode = "Markdown";
    expect(validateDownloadRestoreClaim(format).ok).toBe(false);
    const scope = good(); scope.restore_scope = "Knowledge";
    expect(validateDownloadRestoreClaim(scope).ok).toBe(false);
  });

  it("non-boolean switches, locked active and open restore rejected", () => {
    for (const k of ["enabled", "example_data", "show_example_label",
      "integrity_check_required", "encryption_required", "official_bite_required",
      "restore_opened", "restore_available"] as const) {
      const c = good(); c[k] = 1 as never;
      expect(validateDownloadRestoreClaim(c).ok).toBe(false);
    }
    const locked = good();
    locked.active_section = "restore-view";
    expect(validateDownloadRestoreClaim(locked).defects)
      .toContain("active-section-locked");
    const open = good();
    open.sections[3].locked = false;
    expect(validateDownloadRestoreClaim(open).defects)
      .toContain("restore-view-not-locked");
    const unknown = good();
    unknown.active_section = "Cold-Overview";
    expect(validateDownloadRestoreClaim(unknown).ok).toBe(false);
    const history = good();
    history.active_section = "restore-check";
    expect(validateDownloadRestoreClaim(history).ok).toBe(true);
  });

  it("example/labels/opened/judgment pinned, counts reconcile", () => {
    const real = good(); real.data_source = "real-brain";
    expect(validateDownloadRestoreClaim(real).defects)
      .toContain("data-source-not-example");
    const hidden = good(); hidden.show_example_label = false;
    expect(validateDownloadRestoreClaim(hidden).defects)
      .toContain("example-label-hidden");
    const noLabels = good(); noLabels.integrity_check_required = false;
    expect(validateDownloadRestoreClaim(noLabels).defects)
      .toContain("integrity-check-not-required");
    const noConfirm = good(); noConfirm.confirmation_required = false;
    expect(validateDownloadRestoreClaim(noConfirm).defects)
      .toContain("confirmation-not-required");
    const noEnc = good(); noEnc.encryption_required = false;
    const keyStored = good(); keyStored.pre_restore_snapshot_required = false;
    expect(validateDownloadRestoreClaim(keyStored).defects).toContain("pre-restore-snapshot-not-required");
    const plain = good(); plain.restore_in_place_opened = true;
    expect(validateDownloadRestoreClaim(plain).defects).toContain("restore-in-place-opened");
    expect(validateDownloadRestoreClaim(noEnc).defects)
      .toContain("encryption-not-required");
    const noBite = good(); noBite.official_bite_required = false;
    expect(validateDownloadRestoreClaim(noBite).defects)
      .toContain("official-bite-not-required");
    const judged = good(); judged.judgment = "pass";
    expect(validateDownloadRestoreClaim(judged).defects)
      .toContain("judgment-not-pending");
    const opened = good(); opened.restore_opened = true;
    expect(validateDownloadRestoreClaim(opened).defects)
      .toContain("restore-claimed-opened");
    const upload = good(); upload.restore_available = true;
    expect(validateDownloadRestoreClaim(upload).defects)
      .toContain("restore-claimed-available");
    const mismatch = good();
    mismatch.restore_count = 10;
    mismatch.restored_count = 3;
    mismatch.pending_count = 3;
    mismatch.file_count = 3;
    expect(validateDownloadRestoreClaim(mismatch).defects)
      .toContain("restored-plus-pending-mismatch");
    const excessFiles = good();
    excessFiles.restore_count = 1; excessFiles.pending_count = 1;
    excessFiles.file_count = 1;
    expect(validateDownloadRestoreClaim(excessFiles).defects)
      .toContain("files-exceed-restored");
    const noFiles = good();
    noFiles.restore_count = 2; noFiles.restored_count = 2;
    expect(validateDownloadRestoreClaim(noFiles).defects)
      .toContain("restored-without-files");
    const off = good();
    off.enabled = false;
    off.restore_count = 1; off.pending_count = 1;
    expect(validateDownloadRestoreClaim(off).ok).toBe(false);
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    for (const [k, v] of [["facade_ready", true], ["accepted", true],
      ["purchasable", true], ["price", 0], ["price", 9.9]] as const) {
      const c = good(); c[k] = v as never;
      expect(validateDownloadRestoreClaim(c).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys rejected", () => {
    const missing = good() as unknown as Record<string, unknown>;
    delete missing.restore_count;
    expect(validateDownloadRestoreClaim(missing).ok).toBe(false);
    const extra = { ...good(), extra_key: 1 };
    expect(validateDownloadRestoreClaim(extra).ok).toBe(false);
    const homo = { ...good(), ["аccepted"]: false };
    expect(validateDownloadRestoreClaim(homo).ok).toBe(false);
    const homoT = { ...good(), ["confіrm_count"]: 0 };
    expect(validateDownloadRestoreClaim(homoT).ok).toBe(false);
    const homoD = { ...good(), ["ԁownload_restore_opened"]: false };
    expect(validateDownloadRestoreClaim(homoD).ok).toBe(false);
    const zw = { ...good(), ["restore_count​"]: 0 };
    expect(validateDownloadRestoreClaim(zw).ok).toBe(false);
    const fw = { ...good(), ["ｓnapshot_count"]: 0 };
    expect(validateDownloadRestoreClaim(fw).ok).toBe(false);
    const sym = { ...good(), [Symbol("x")]: 1 };
    expect(validateDownloadRestoreClaim(sym).ok).toBe(false);
    const entryBad = good();
    (entryBad.sections[0] as unknown as Record<string, unknown>)["lоcked"] = false;
    expect(validateDownloadRestoreClaim(entryBad).ok).toBe(false);
  });

  it("section order/labels/count pinned", () => {
    const swapped = good();
    [swapped.sections[0], swapped.sections[1]] =
      [swapped.sections[1], swapped.sections[0]];
    expect(validateDownloadRestoreClaim(swapped).ok).toBe(false);
    const relabel = good();
    relabel.sections[2].label_zh = "记录";
    expect(validateDownloadRestoreClaim(relabel).ok).toBe(false);
    const short = good();
    short.sections = short.sections.slice(0, 3);
    expect(validateDownloadRestoreClaim(short).ok).toBe(false);
  });

  it("non-object fail-closed, disabled empty layout/summary", () => {
    for (const bad of [null, 42, "x", [], true]) {
      expect(validateDownloadRestoreClaim(bad).ok).toBe(false);
    }
    const off = good(); off.enabled = false;
    expect(validateDownloadRestoreClaim(off).ok).toBe(true);
    expect(downloadRestoreLayout(off)).toEqual([]);
    expect(downloadRestoreSummary(off)).toBe("");
    expect(downloadRestoreLayout(null)).toEqual([]);
    expect(downloadRestoreSummary("x")).toBe("");
  });

  it("plan strict opts, pending recomputed, reducedMotion", () => {
    const p = planCockpitDownloadRestore({
      restoreCount: 25, restoredCount: 10, fileCount: 10,
      restoreMode: "point-in-time", restoreScope: "user-data", snapshotRetentionDays: 900, columns: 2,
    });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.claim.pending_count).toBe(15);
      expect(p.summary_zh).toContain("待处理 15");
      expect(p.summary_zh).toContain("下载恢复未开通");
      expect(p.price).toBeNull();
      expect(p.purchasable).toBe(false);
    }
    expect(planCockpitDownloadRestore(
      { restoreCount: 2, restoredCount: 5, fileCount: 5 }).ok)
      .toBe(false);
    expect(planCockpitDownloadRestore(
      { restoreCount: 5, restoredCount: 5 }).ok).toBe(false);
    expect(planCockpitDownloadRestore(
      { restoreCount: 5, fileCount: 1 }).ok).toBe(false);
    expect(planCockpitDownloadRestore(
      { bogus: 1 } as never).ok).toBe(false);
    expect(planCockpitDownloadRestore(
      { reducedMotion: 1 } as never).ok).toBe(false);
    const still = planCockpitDownloadRestore(
      { restoreCount: 10, restoredCount: 10, fileCount: 10,
        reducedMotion: true });
    expect(still.ok).toBe(true);
    if (still.ok) {
      expect(still.layout).toEqual([]);
      expect(still.claim.restore_count).toBe(0);
      expect(still.claim.file_count).toBe(0);
    }
  });
  it("lifecycle pins: source retained, point copies<=2, no future point, 30d recovery", () => {
    for (const k of ["immutable_purchased", "delete_source_after_restore", "overwrite_existing"] as const) {
      const c = good(); c[k] = true;
      expect(validateDownloadRestoreClaim(c).ok).toBe(false);
    }
    for (const k of ["source_retained", "export_offered",
      "configurable", "encryption_required", "pre_restore_snapshot_required"] as const) {
      const c = good(); c[k] = false;
      expect(validateDownloadRestoreClaim(c).ok).toBe(false);
    }
    const excess = good(); excess.restore_copy_count = 3;
    expect(validateDownloadRestoreClaim(excess).ok).toBe(false);
    const noRestoreed = good(); noRestoreed.restore_copy_count = 1;
    expect(validateDownloadRestoreClaim(noRestoreed).defects)
      .toContain("restore-copy-without-restored");
    const rec = good(); rec.recovery_window_days = 29;
    expect(validateDownloadRestoreClaim(rec).ok).toBe(false);
    const tg = good(); tg.storage_provider = "telegram";
    expect(validateDownloadRestoreClaim(tg).defects)
      .toContain("storage-provider-not-cloudflare-r2");
    const gh = good(); gh.storage_provider = "github";
    expect(validateDownloadRestoreClaim(gh).ok).toBe(false);
    const wh = good(); wh.warehouse_created = true;
    expect(validateDownloadRestoreClaim(wh).defects)
      .toContain("warehouse-claimed-created");
    const nod = good(); nod.real_creation_requires_james_nod = false;
    expect(validateDownloadRestoreClaim(nod).defects)
      .toContain("real-creation-nod-not-pinned");
    expect(planCockpitDownloadRestore(
      { restoreCount: 2, restoredCount: 2, fileCount: 2, restoreCopyCount: 2 }).ok).toBe(true);
    expect(planCockpitDownloadRestore(
      { restoreCopyCount: 3 }).ok).toBe(false);
    const future = good(); future.future_point_allowed = true;
    expect(validateDownloadRestoreClaim(future).defects)
      .toContain("future-point-claimed-allowed");
    const noPoint = good(); noPoint.point_in_time_required = false;
    expect(validateDownloadRestoreClaim(noPoint).defects)
      .toContain("point-in-time-not-required");
    const old = good(); old.restore_age_days = 366;
    expect(validateDownloadRestoreClaim(old).defects)
      .toContain("point-older-than-retention");
    const neg = good(); neg.restore_age_days = -1;
    expect(validateDownloadRestoreClaim(neg).ok).toBe(false);
    expect(planCockpitDownloadRestore({ restoreAgeDays: 30 }).ok).toBe(true);
    expect(planCockpitDownloadRestore({ restoreAgeDays: 9999 }).ok).toBe(false);
  });

  it("restore pct: null without records, exact percent otherwise", () => {
    expect(downloadRestorePct(good())).toBeNull();
    const c = good();
    c.restore_count = 4; c.restored_count = 1; c.pending_count = 3;
    c.file_count = 1;
    expect(validateDownloadRestoreClaim(c).ok).toBe(true);
    expect(downloadRestorePct(c)).toBe(25);
    const bad = good(); bad.restore_count = 2;
    expect(downloadRestorePct(bad)).toBeNull();
    expect(downloadRestorePct(null)).toBeNull();
  });
});
