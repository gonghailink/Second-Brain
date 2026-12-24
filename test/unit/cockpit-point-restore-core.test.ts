import { describe, expect, it } from "vitest";
import {
  currentPointRestoreClaim,
  pointRestoreLayout,
  pointRestoreSummary,
  planCockpitPointRestore,
  validatePointRestoreClaim,
} from "../../src/lib/cockpit-point-restore-core";

const good = () => structuredClone(currentPointRestoreClaim());

describe("cockpit-point-restore-core strict validation", () => {
  it("current claim passes, layout and summary labelled not-opened", () => {
    expect(validatePointRestoreClaim(good()).ok).toBe(true);
    expect(pointRestoreLayout(good())).toEqual(
      [["point-overview"], ["select-point"], ["point-confirm"]]);
    expect(pointRestoreSummary(good())).toContain("时点总览");
    expect(pointRestoreSummary(good())).toContain("暂无时点恢复记录");
    expect(pointRestoreSummary(good())).toContain("时点恢复未开通");
    expect(pointRestoreSummary(good())).toContain("R2加密冷仓至多两份");
    expect(pointRestoreSummary(good())).toContain("真建仓待点头");
    expect(pointRestoreSummary(good())).toContain("判定待补");
  });

  it("boundary counts/formats/scopes/columns pass", () => {
    for (const format of ["manual", "scheduled", "point-in-time", "full"]) {
      const c = good(); c.restore_mode = format;
      expect(validatePointRestoreClaim(c).ok).toBe(true);
    }
    for (const scope of ["brain", "user-data", "team", "system"]) {
      const c = good(); c.restore_scope = scope;
      expect(validatePointRestoreClaim(c).ok).toBe(true);
    }
    const c = good();
    c.restore_count = 99999;
    c.completed_count = 99999;
    c.pending_count = 0;
    c.file_count = 99999;
    c.max_restore_mb = 1024;
    c.snapshot_retention_days = 3650;
    c.point_copy_count = 2;
    c.columns = 2;
    c.sections[0].badge_count = 999;
    expect(validatePointRestoreClaim(c).ok).toBe(true);
    expect(pointRestoreLayout(c)).toEqual(
      [["point-overview", "select-point"], ["point-confirm"]]);
    expect(pointRestoreSummary(c)).toContain("示例时点恢复记录 99999");
    const lo = good();
    lo.max_restore_mb = 1;
    lo.snapshot_retention_days = 1;
    expect(validatePointRestoreClaim(lo).ok).toBe(true);
  });

  it("out-of-range / non-integer / non-finite numbers rejected", () => {
    for (const bad of [-1, 100000, 1.5, "10", true, null,
      Number.NaN, Number.POSITIVE_INFINITY]) {
      const c = good(); c.restore_count = bad as never;
      expect(validatePointRestoreClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 1025, 2.5, "100", false]) {
      const c = good(); c.max_restore_mb = bad as never;
      expect(validatePointRestoreClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 3651, 1.5, "365", false]) {
      const c = good(); c.snapshot_retention_days = bad as never;
      expect(validatePointRestoreClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 3, 1.5, "1", null]) {
      const c = good(); c.columns = bad as never;
      expect(validatePointRestoreClaim(c).ok).toBe(false);
    }
    const format = good(); format.restore_mode = "Markdown";
    expect(validatePointRestoreClaim(format).ok).toBe(false);
    const scope = good(); scope.restore_scope = "Knowledge";
    expect(validatePointRestoreClaim(scope).ok).toBe(false);
  });

  it("non-boolean switches, locked active and open start rejected", () => {
    for (const k of ["enabled", "example_data", "show_example_label",
      "integrity_check_required", "encryption_required", "official_bite_required",
      "restore_opened", "start_available"] as const) {
      const c = good(); c[k] = 1 as never;
      expect(validatePointRestoreClaim(c).ok).toBe(false);
    }
    const locked = good();
    locked.active_section = "start-restore";
    expect(validatePointRestoreClaim(locked).defects)
      .toContain("active-section-locked");
    const open = good();
    open.sections[3].locked = false;
    expect(validatePointRestoreClaim(open).defects)
      .toContain("start-restore-not-locked");
    const unknown = good();
    unknown.active_section = "Cold-Overview";
    expect(validatePointRestoreClaim(unknown).ok).toBe(false);
    const history = good();
    history.active_section = "point-confirm";
    expect(validatePointRestoreClaim(history).ok).toBe(true);
  });

  it("example/labels/opened/judgment pinned, counts reconcile", () => {
    const real = good(); real.data_source = "real-brain";
    expect(validatePointRestoreClaim(real).defects)
      .toContain("data-source-not-example");
    const hidden = good(); hidden.show_example_label = false;
    expect(validatePointRestoreClaim(hidden).defects)
      .toContain("example-label-hidden");
    const noLabels = good(); noLabels.integrity_check_required = false;
    expect(validatePointRestoreClaim(noLabels).defects)
      .toContain("integrity-check-not-required");
    const noConfirm = good(); noConfirm.confirmation_required = false;
    expect(validatePointRestoreClaim(noConfirm).defects)
      .toContain("confirmation-not-required");
    const noEnc = good(); noEnc.encryption_required = false;
    expect(validatePointRestoreClaim(noEnc).defects)
      .toContain("encryption-not-required");
    const noBite = good(); noBite.official_bite_required = false;
    expect(validatePointRestoreClaim(noBite).defects)
      .toContain("official-bite-not-required");
    const judged = good(); judged.judgment = "pass";
    expect(validatePointRestoreClaim(judged).defects)
      .toContain("judgment-not-pending");
    const opened = good(); opened.restore_opened = true;
    expect(validatePointRestoreClaim(opened).defects)
      .toContain("point-restore-claimed-opened");
    const upload = good(); upload.start_available = true;
    expect(validatePointRestoreClaim(upload).defects)
      .toContain("start-claimed-available");
    const mismatch = good();
    mismatch.restore_count = 10;
    mismatch.completed_count = 3;
    mismatch.pending_count = 3;
    mismatch.file_count = 3;
    expect(validatePointRestoreClaim(mismatch).defects)
      .toContain("completed-plus-pending-mismatch");
    const excessFiles = good();
    excessFiles.restore_count = 1; excessFiles.pending_count = 1;
    excessFiles.file_count = 1;
    expect(validatePointRestoreClaim(excessFiles).defects)
      .toContain("files-exceed-completed");
    const noFiles = good();
    noFiles.restore_count = 2; noFiles.completed_count = 2;
    expect(validatePointRestoreClaim(noFiles).defects)
      .toContain("completed-without-files");
    const off = good();
    off.enabled = false;
    off.restore_count = 1; off.pending_count = 1;
    expect(validatePointRestoreClaim(off).ok).toBe(false);
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    for (const [k, v] of [["facade_ready", true], ["accepted", true],
      ["purchasable", true], ["price", 0], ["price", 9.9]] as const) {
      const c = good(); c[k] = v as never;
      expect(validatePointRestoreClaim(c).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys rejected", () => {
    const missing = good() as unknown as Record<string, unknown>;
    delete missing.restore_count;
    expect(validatePointRestoreClaim(missing).ok).toBe(false);
    const extra = { ...good(), extra_key: 1 };
    expect(validatePointRestoreClaim(extra).ok).toBe(false);
    const homo = { ...good(), ["аccepted"]: false };
    expect(validatePointRestoreClaim(homo).ok).toBe(false);
    const homoT = { ...good(), ["restorе_count"]: 0 };
    expect(validatePointRestoreClaim(homoT).ok).toBe(false);
    const homoD = { ...good(), ["ԁownload_available"]: false };
    expect(validatePointRestoreClaim(homoD).ok).toBe(false);
    const zw = { ...good(), ["restore_count​"]: 0 };
    expect(validatePointRestoreClaim(zw).ok).toBe(false);
    const fw = { ...good(), ["ｓnapshot_count"]: 0 };
    expect(validatePointRestoreClaim(fw).ok).toBe(false);
    const sym = { ...good(), [Symbol("x")]: 1 };
    expect(validatePointRestoreClaim(sym).ok).toBe(false);
    const entryBad = good();
    (entryBad.sections[0] as unknown as Record<string, unknown>)["lоcked"] = false;
    expect(validatePointRestoreClaim(entryBad).ok).toBe(false);
  });

  it("section order/labels/count pinned", () => {
    const swapped = good();
    [swapped.sections[0], swapped.sections[1]] =
      [swapped.sections[1], swapped.sections[0]];
    expect(validatePointRestoreClaim(swapped).ok).toBe(false);
    const relabel = good();
    relabel.sections[2].label_zh = "记录";
    expect(validatePointRestoreClaim(relabel).ok).toBe(false);
    const short = good();
    short.sections = short.sections.slice(0, 3);
    expect(validatePointRestoreClaim(short).ok).toBe(false);
  });

  it("non-object fail-closed, disabled empty layout/summary", () => {
    for (const bad of [null, 42, "x", [], true]) {
      expect(validatePointRestoreClaim(bad).ok).toBe(false);
    }
    const off = good(); off.enabled = false;
    expect(validatePointRestoreClaim(off).ok).toBe(true);
    expect(pointRestoreLayout(off)).toEqual([]);
    expect(pointRestoreSummary(off)).toBe("");
    expect(pointRestoreLayout(null)).toEqual([]);
    expect(pointRestoreSummary("x")).toBe("");
  });

  it("plan strict opts, pending recomputed, reducedMotion", () => {
    const p = planCockpitPointRestore({
      restoreCount: 25, completedCount: 10, fileCount: 10,
      restoreMode: "point-in-time", restoreScope: "user-data", snapshotRetentionDays: 900, columns: 2,
    });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.claim.pending_count).toBe(15);
      expect(p.summary_zh).toContain("待处理 15");
      expect(p.summary_zh).toContain("时点恢复未开通");
      expect(p.price).toBeNull();
      expect(p.purchasable).toBe(false);
    }
    expect(planCockpitPointRestore(
      { restoreCount: 2, completedCount: 5, fileCount: 5 }).ok)
      .toBe(false);
    expect(planCockpitPointRestore(
      { restoreCount: 5, completedCount: 5 }).ok).toBe(false);
    expect(planCockpitPointRestore(
      { restoreCount: 5, fileCount: 1 }).ok).toBe(false);
    expect(planCockpitPointRestore(
      { bogus: 1 } as never).ok).toBe(false);
    expect(planCockpitPointRestore(
      { reducedMotion: 1 } as never).ok).toBe(false);
    const still = planCockpitPointRestore(
      { restoreCount: 10, completedCount: 10, fileCount: 10,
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
      expect(validatePointRestoreClaim(c).ok).toBe(false);
    }
    for (const k of ["source_retained", "export_offered",
      "configurable", "encryption_required"] as const) {
      const c = good(); c[k] = false;
      expect(validatePointRestoreClaim(c).ok).toBe(false);
    }
    const excess = good(); excess.point_copy_count = 3;
    expect(validatePointRestoreClaim(excess).ok).toBe(false);
    const noCompleted = good(); noCompleted.point_copy_count = 1;
    expect(validatePointRestoreClaim(noCompleted).defects)
      .toContain("select-point-without-completed");
    const rec = good(); rec.recovery_window_days = 29;
    expect(validatePointRestoreClaim(rec).ok).toBe(false);
    const tg = good(); tg.storage_provider = "telegram";
    expect(validatePointRestoreClaim(tg).defects)
      .toContain("storage-provider-not-cloudflare-r2");
    const gh = good(); gh.storage_provider = "github";
    expect(validatePointRestoreClaim(gh).ok).toBe(false);
    const wh = good(); wh.warehouse_created = true;
    expect(validatePointRestoreClaim(wh).defects)
      .toContain("warehouse-claimed-created");
    const nod = good(); nod.real_creation_requires_james_nod = false;
    expect(validatePointRestoreClaim(nod).defects)
      .toContain("real-creation-nod-not-pinned");
    expect(planCockpitPointRestore(
      { restoreCount: 2, completedCount: 2, fileCount: 2, pointCopyCount: 2 }).ok).toBe(true);
    expect(planCockpitPointRestore(
      { pointCopyCount: 3 }).ok).toBe(false);
    const future = good(); future.future_point_allowed = true;
    expect(validatePointRestoreClaim(future).defects)
      .toContain("future-point-claimed-allowed");
    const noPoint = good(); noPoint.point_in_time_required = false;
    expect(validatePointRestoreClaim(noPoint).defects)
      .toContain("point-in-time-not-required");
    const old = good(); old.point_age_days = 366;
    expect(validatePointRestoreClaim(old).defects)
      .toContain("point-older-than-retention");
    const neg = good(); neg.point_age_days = -1;
    expect(validatePointRestoreClaim(neg).ok).toBe(false);
    expect(planCockpitPointRestore({ pointAgeDays: 30 }).ok).toBe(true);
    expect(planCockpitPointRestore({ pointAgeDays: 9999 }).ok).toBe(false);
  });
});
