import { describe, expect, it } from "vitest";
import {
  currentColdRestoreClaim,
  coldRestoreLayout,
  coldRestoreSummary,
  planCockpitColdRestore,
  validateColdRestoreClaim,
} from "../../src/lib/cockpit-cold-restore-core";

const good = () => structuredClone(currentColdRestoreClaim());

describe("cockpit-cold-restore-core strict validation", () => {
  it("current claim passes, layout and summary labelled not-opened", () => {
    expect(validateColdRestoreClaim(good()).ok).toBe(true);
    expect(coldRestoreLayout(good())).toEqual(
      [["restore-overview"], ["select-copy"], ["restore-confirm"]]);
    expect(coldRestoreSummary(good())).toContain("恢复总览");
    expect(coldRestoreSummary(good())).toContain("暂无恢复记录");
    expect(coldRestoreSummary(good())).toContain("冷仓恢复未开通");
    expect(coldRestoreSummary(good())).toContain("R2加密冷仓至多两份");
    expect(coldRestoreSummary(good())).toContain("真建仓待点头");
    expect(coldRestoreSummary(good())).toContain("判定待补");
  });

  it("boundary counts/formats/scopes/columns pass", () => {
    for (const format of ["manual", "scheduled", "point-in-time", "full"]) {
      const c = good(); c.restore_mode = format;
      expect(validateColdRestoreClaim(c).ok).toBe(true);
    }
    for (const scope of ["brain", "user-data", "team", "system"]) {
      const c = good(); c.restore_scope = scope;
      expect(validateColdRestoreClaim(c).ok).toBe(true);
    }
    const c = good();
    c.restore_count = 99999;
    c.completed_count = 99999;
    c.pending_count = 0;
    c.file_count = 99999;
    c.max_restore_mb = 1024;
    c.snapshot_retention_days = 3650;
    c.cold_restore_count = 2;
    c.columns = 2;
    c.sections[0].badge_count = 999;
    expect(validateColdRestoreClaim(c).ok).toBe(true);
    expect(coldRestoreLayout(c)).toEqual(
      [["restore-overview", "select-copy"], ["restore-confirm"]]);
    expect(coldRestoreSummary(c)).toContain("示例恢复记录 99999");
    const lo = good();
    lo.max_restore_mb = 1;
    lo.snapshot_retention_days = 1;
    expect(validateColdRestoreClaim(lo).ok).toBe(true);
  });

  it("out-of-range / non-integer / non-finite numbers rejected", () => {
    for (const bad of [-1, 100000, 1.5, "10", true, null,
      Number.NaN, Number.POSITIVE_INFINITY]) {
      const c = good(); c.restore_count = bad as never;
      expect(validateColdRestoreClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 1025, 2.5, "100", false]) {
      const c = good(); c.max_restore_mb = bad as never;
      expect(validateColdRestoreClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 3651, 1.5, "365", false]) {
      const c = good(); c.snapshot_retention_days = bad as never;
      expect(validateColdRestoreClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 3, 1.5, "1", null]) {
      const c = good(); c.columns = bad as never;
      expect(validateColdRestoreClaim(c).ok).toBe(false);
    }
    const format = good(); format.restore_mode = "Markdown";
    expect(validateColdRestoreClaim(format).ok).toBe(false);
    const scope = good(); scope.restore_scope = "Knowledge";
    expect(validateColdRestoreClaim(scope).ok).toBe(false);
  });

  it("non-boolean switches, locked active and open start rejected", () => {
    for (const k of ["enabled", "example_data", "show_example_label",
      "integrity_check_required", "encryption_required", "official_bite_required",
      "restore_opened", "start_available"] as const) {
      const c = good(); c[k] = 1 as never;
      expect(validateColdRestoreClaim(c).ok).toBe(false);
    }
    const locked = good();
    locked.active_section = "start-restore";
    expect(validateColdRestoreClaim(locked).defects)
      .toContain("active-section-locked");
    const open = good();
    open.sections[3].locked = false;
    expect(validateColdRestoreClaim(open).defects)
      .toContain("start-restore-not-locked");
    const unknown = good();
    unknown.active_section = "Cold-Overview";
    expect(validateColdRestoreClaim(unknown).ok).toBe(false);
    const history = good();
    history.active_section = "restore-confirm";
    expect(validateColdRestoreClaim(history).ok).toBe(true);
  });

  it("example/labels/opened/judgment pinned, counts reconcile", () => {
    const real = good(); real.data_source = "real-brain";
    expect(validateColdRestoreClaim(real).defects)
      .toContain("data-source-not-example");
    const hidden = good(); hidden.show_example_label = false;
    expect(validateColdRestoreClaim(hidden).defects)
      .toContain("example-label-hidden");
    const noLabels = good(); noLabels.integrity_check_required = false;
    expect(validateColdRestoreClaim(noLabels).defects)
      .toContain("integrity-check-not-required");
    const noConfirm = good(); noConfirm.confirmation_required = false;
    expect(validateColdRestoreClaim(noConfirm).defects)
      .toContain("confirmation-not-required");
    const noEnc = good(); noEnc.encryption_required = false;
    expect(validateColdRestoreClaim(noEnc).defects)
      .toContain("encryption-not-required");
    const noBite = good(); noBite.official_bite_required = false;
    expect(validateColdRestoreClaim(noBite).defects)
      .toContain("official-bite-not-required");
    const judged = good(); judged.judgment = "pass";
    expect(validateColdRestoreClaim(judged).defects)
      .toContain("judgment-not-pending");
    const opened = good(); opened.restore_opened = true;
    expect(validateColdRestoreClaim(opened).defects)
      .toContain("cold-restore-claimed-opened");
    const upload = good(); upload.start_available = true;
    expect(validateColdRestoreClaim(upload).defects)
      .toContain("start-claimed-available");
    const mismatch = good();
    mismatch.restore_count = 10;
    mismatch.completed_count = 3;
    mismatch.pending_count = 3;
    mismatch.file_count = 3;
    expect(validateColdRestoreClaim(mismatch).defects)
      .toContain("completed-plus-pending-mismatch");
    const excessFiles = good();
    excessFiles.restore_count = 1; excessFiles.pending_count = 1;
    excessFiles.file_count = 1;
    expect(validateColdRestoreClaim(excessFiles).defects)
      .toContain("files-exceed-completed");
    const noFiles = good();
    noFiles.restore_count = 2; noFiles.completed_count = 2;
    expect(validateColdRestoreClaim(noFiles).defects)
      .toContain("completed-without-files");
    const off = good();
    off.enabled = false;
    off.restore_count = 1; off.pending_count = 1;
    expect(validateColdRestoreClaim(off).ok).toBe(false);
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    for (const [k, v] of [["facade_ready", true], ["accepted", true],
      ["purchasable", true], ["price", 0], ["price", 9.9]] as const) {
      const c = good(); c[k] = v as never;
      expect(validateColdRestoreClaim(c).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys rejected", () => {
    const missing = good() as unknown as Record<string, unknown>;
    delete missing.restore_count;
    expect(validateColdRestoreClaim(missing).ok).toBe(false);
    const extra = { ...good(), extra_key: 1 };
    expect(validateColdRestoreClaim(extra).ok).toBe(false);
    const homo = { ...good(), ["аccepted"]: false };
    expect(validateColdRestoreClaim(homo).ok).toBe(false);
    const homoT = { ...good(), ["restorе_count"]: 0 };
    expect(validateColdRestoreClaim(homoT).ok).toBe(false);
    const homoD = { ...good(), ["ԁownload_available"]: false };
    expect(validateColdRestoreClaim(homoD).ok).toBe(false);
    const zw = { ...good(), ["restore_count​"]: 0 };
    expect(validateColdRestoreClaim(zw).ok).toBe(false);
    const fw = { ...good(), ["ｓnapshot_count"]: 0 };
    expect(validateColdRestoreClaim(fw).ok).toBe(false);
    const sym = { ...good(), [Symbol("x")]: 1 };
    expect(validateColdRestoreClaim(sym).ok).toBe(false);
    const entryBad = good();
    (entryBad.sections[0] as unknown as Record<string, unknown>)["lоcked"] = false;
    expect(validateColdRestoreClaim(entryBad).ok).toBe(false);
  });

  it("section order/labels/count pinned", () => {
    const swapped = good();
    [swapped.sections[0], swapped.sections[1]] =
      [swapped.sections[1], swapped.sections[0]];
    expect(validateColdRestoreClaim(swapped).ok).toBe(false);
    const relabel = good();
    relabel.sections[2].label_zh = "记录";
    expect(validateColdRestoreClaim(relabel).ok).toBe(false);
    const short = good();
    short.sections = short.sections.slice(0, 3);
    expect(validateColdRestoreClaim(short).ok).toBe(false);
  });

  it("non-object fail-closed, disabled empty layout/summary", () => {
    for (const bad of [null, 42, "x", [], true]) {
      expect(validateColdRestoreClaim(bad).ok).toBe(false);
    }
    const off = good(); off.enabled = false;
    expect(validateColdRestoreClaim(off).ok).toBe(true);
    expect(coldRestoreLayout(off)).toEqual([]);
    expect(coldRestoreSummary(off)).toBe("");
    expect(coldRestoreLayout(null)).toEqual([]);
    expect(coldRestoreSummary("x")).toBe("");
  });

  it("plan strict opts, pending recomputed, reducedMotion", () => {
    const p = planCockpitColdRestore({
      restoreCount: 25, completedCount: 10, fileCount: 10,
      restoreMode: "point-in-time", restoreScope: "user-data", snapshotRetentionDays: 900, columns: 2,
    });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.claim.pending_count).toBe(15);
      expect(p.summary_zh).toContain("待处理 15");
      expect(p.summary_zh).toContain("冷仓恢复未开通");
      expect(p.price).toBeNull();
      expect(p.purchasable).toBe(false);
    }
    expect(planCockpitColdRestore(
      { restoreCount: 2, completedCount: 5, fileCount: 5 }).ok)
      .toBe(false);
    expect(planCockpitColdRestore(
      { restoreCount: 5, completedCount: 5 }).ok).toBe(false);
    expect(planCockpitColdRestore(
      { restoreCount: 5, fileCount: 1 }).ok).toBe(false);
    expect(planCockpitColdRestore(
      { bogus: 1 } as never).ok).toBe(false);
    expect(planCockpitColdRestore(
      { reducedMotion: 1 } as never).ok).toBe(false);
    const still = planCockpitColdRestore(
      { restoreCount: 10, completedCount: 10, fileCount: 10,
        reducedMotion: true });
    expect(still.ok).toBe(true);
    if (still.ok) {
      expect(still.layout).toEqual([]);
      expect(still.claim.restore_count).toBe(0);
      expect(still.claim.file_count).toBe(0);
    }
  });
  it("lifecycle pins: source retained, cold copies<=2, 30d recovery", () => {
    for (const k of ["immutable_purchased", "delete_source_after_restore", "overwrite_existing"] as const) {
      const c = good(); c[k] = true;
      expect(validateColdRestoreClaim(c).ok).toBe(false);
    }
    for (const k of ["source_retained", "export_offered",
      "configurable", "encryption_required"] as const) {
      const c = good(); c[k] = false;
      expect(validateColdRestoreClaim(c).ok).toBe(false);
    }
    const excess = good(); excess.cold_restore_count = 3;
    expect(validateColdRestoreClaim(excess).ok).toBe(false);
    const noCompleted = good(); noCompleted.cold_restore_count = 1;
    expect(validateColdRestoreClaim(noCompleted).defects)
      .toContain("select-copy-without-completed");
    const rec = good(); rec.recovery_window_days = 29;
    expect(validateColdRestoreClaim(rec).ok).toBe(false);
    const tg = good(); tg.storage_provider = "telegram";
    expect(validateColdRestoreClaim(tg).defects)
      .toContain("storage-provider-not-cloudflare-r2");
    const gh = good(); gh.storage_provider = "github";
    expect(validateColdRestoreClaim(gh).ok).toBe(false);
    const wh = good(); wh.warehouse_created = true;
    expect(validateColdRestoreClaim(wh).defects)
      .toContain("warehouse-claimed-created");
    const nod = good(); nod.real_creation_requires_james_nod = false;
    expect(validateColdRestoreClaim(nod).defects)
      .toContain("real-creation-nod-not-pinned");
    expect(planCockpitColdRestore(
      { restoreCount: 2, completedCount: 2, fileCount: 2, coldCopyCount: 2 }).ok).toBe(true);
    expect(planCockpitColdRestore(
      { coldCopyCount: 3 }).ok).toBe(false);
  });
});
