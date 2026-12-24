import { describe, expect, it } from "vitest";
import {
  currentRestoreEntryClaim,
  restoreEntryLayout,
  restoreEntrySummary,
  planCockpitRestoreEntry,
  validateRestoreEntryClaim,
} from "../../src/lib/cockpit-restore-entry-core";

const good = () => structuredClone(currentRestoreEntryClaim());

describe("cockpit-restore-entry-core strict validation", () => {
  it("current claim passes, layout and summary labelled not-opened", () => {
    expect(validateRestoreEntryClaim(good()).ok).toBe(true);
    expect(restoreEntryLayout(good())).toEqual(
      [["restore-scope"], ["restore-mode"], ["restore-history"]]);
    expect(restoreEntrySummary(good())).toContain("恢复范围");
    expect(restoreEntrySummary(good())).toContain("暂无恢复");
    expect(restoreEntrySummary(good())).toContain("恢复未开通");
    expect(restoreEntrySummary(good())).toContain("判定待补");
  });

  it("boundary counts/formats/scopes/columns pass", () => {
    for (const format of ["archive", "snapshot", "incremental", "full"]) {
      const c = good(); c.restore_mode = format;
      expect(validateRestoreEntryClaim(c).ok).toBe(true);
    }
    for (const scope of ["brain", "user-data", "team", "system"]) {
      const c = good(); c.restore_scope = scope;
      expect(validateRestoreEntryClaim(c).ok).toBe(true);
    }
    const c = good();
    c.restore_count = 99999;
    c.completed_count = 99999;
    c.pending_count = 0;
    c.file_count = 99999;
    c.max_file_mb = 1024;
    c.columns = 2;
    c.sections[0].badge_count = 999;
    expect(validateRestoreEntryClaim(c).ok).toBe(true);
    expect(restoreEntryLayout(c)).toEqual(
      [["restore-scope", "restore-mode"], ["restore-history"]]);
    expect(restoreEntrySummary(c)).toContain("示例恢复 99999");
    const lo = good();
    lo.max_file_mb = 1;
    expect(validateRestoreEntryClaim(lo).ok).toBe(true);
  });

  it("out-of-range / non-integer / non-finite numbers rejected", () => {
    for (const bad of [-1, 100000, 1.5, "10", true, null,
      Number.NaN, Number.POSITIVE_INFINITY]) {
      const c = good(); c.restore_count = bad as never;
      expect(validateRestoreEntryClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 1025, 2.5, "100", false]) {
      const c = good(); c.max_file_mb = bad as never;
      expect(validateRestoreEntryClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 3, 1.5, "1", null]) {
      const c = good(); c.columns = bad as never;
      expect(validateRestoreEntryClaim(c).ok).toBe(false);
    }
    const format = good(); format.restore_mode = "Markdown";
    expect(validateRestoreEntryClaim(format).ok).toBe(false);
    const scope = good(); scope.restore_scope = "Knowledge";
    expect(validateRestoreEntryClaim(scope).ok).toBe(false);
  });

  it("non-boolean switches, locked active and open start rejected", () => {
    for (const k of ["enabled", "example_data", "show_example_label",
      "integrity_check_required", "official_bite_required",
      "restore_opened", "overwrite_available"] as const) {
      const c = good(); c[k] = 1 as never;
      expect(validateRestoreEntryClaim(c).ok).toBe(false);
    }
    const locked = good();
    locked.active_section = "start-restore";
    expect(validateRestoreEntryClaim(locked).defects)
      .toContain("active-section-locked");
    const open = good();
    open.sections[3].locked = false;
    expect(validateRestoreEntryClaim(open).defects)
      .toContain("start-restore-not-locked");
    const unknown = good();
    unknown.active_section = "Restore-Scope";
    expect(validateRestoreEntryClaim(unknown).ok).toBe(false);
    const history = good();
    history.active_section = "restore-history";
    expect(validateRestoreEntryClaim(history).ok).toBe(true);
  });

  it("example/labels/opened/judgment pinned, counts reconcile", () => {
    const real = good(); real.data_source = "real-brain";
    expect(validateRestoreEntryClaim(real).defects)
      .toContain("data-source-not-example");
    const hidden = good(); hidden.show_example_label = false;
    expect(validateRestoreEntryClaim(hidden).defects)
      .toContain("example-label-hidden");
    const noLabels = good(); noLabels.integrity_check_required = false;
    expect(validateRestoreEntryClaim(noLabels).defects)
      .toContain("integrity-check-not-required");
    const noConfirm = good(); noConfirm.confirmation_required = false;
    expect(validateRestoreEntryClaim(noConfirm).defects)
      .toContain("confirmation-not-required");
    const noBite = good(); noBite.official_bite_required = false;
    expect(validateRestoreEntryClaim(noBite).defects)
      .toContain("official-bite-not-required");
    const judged = good(); judged.judgment = "pass";
    expect(validateRestoreEntryClaim(judged).defects)
      .toContain("judgment-not-pending");
    const opened = good(); opened.restore_opened = true;
    expect(validateRestoreEntryClaim(opened).defects)
      .toContain("restore-claimed-opened");
    const upload = good(); upload.overwrite_available = true;
    expect(validateRestoreEntryClaim(upload).defects)
      .toContain("overwrite-claimed-available");
    const mismatch = good();
    mismatch.restore_count = 10;
    mismatch.completed_count = 3;
    mismatch.pending_count = 3;
    mismatch.file_count = 3;
    expect(validateRestoreEntryClaim(mismatch).defects)
      .toContain("completed-plus-pending-mismatch");
    const excessFiles = good();
    excessFiles.restore_count = 1; excessFiles.pending_count = 1;
    excessFiles.file_count = 1;
    expect(validateRestoreEntryClaim(excessFiles).defects)
      .toContain("files-exceed-completed");
    const noFiles = good();
    noFiles.restore_count = 2; noFiles.completed_count = 2;
    expect(validateRestoreEntryClaim(noFiles).defects)
      .toContain("completed-without-files");
    const off = good();
    off.enabled = false;
    off.restore_count = 1; off.pending_count = 1;
    expect(validateRestoreEntryClaim(off).ok).toBe(false);
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    for (const [k, v] of [["facade_ready", true], ["accepted", true],
      ["purchasable", true], ["price", 0], ["price", 9.9]] as const) {
      const c = good(); c[k] = v as never;
      expect(validateRestoreEntryClaim(c).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys rejected", () => {
    const missing = good() as unknown as Record<string, unknown>;
    delete missing.restore_count;
    expect(validateRestoreEntryClaim(missing).ok).toBe(false);
    const extra = { ...good(), extra_key: 1 };
    expect(validateRestoreEntryClaim(extra).ok).toBe(false);
    const homo = { ...good(), ["аccepted"]: false };
    expect(validateRestoreEntryClaim(homo).ok).toBe(false);
    const homoT = { ...good(), ["exporт_count"]: 0 };
    expect(validateRestoreEntryClaim(homoT).ok).toBe(false);
    const homoD = { ...good(), ["ԁownload_available"]: false };
    expect(validateRestoreEntryClaim(homoD).ok).toBe(false);
    const zw = { ...good(), ["restore_count​"]: 0 };
    expect(validateRestoreEntryClaim(zw).ok).toBe(false);
    const fw = { ...good(), ["ｅｘport_count"]: 0 };
    expect(validateRestoreEntryClaim(fw).ok).toBe(false);
    const sym = { ...good(), [Symbol("x")]: 1 };
    expect(validateRestoreEntryClaim(sym).ok).toBe(false);
    const entryBad = good();
    (entryBad.sections[0] as unknown as Record<string, unknown>)["lоcked"] = false;
    expect(validateRestoreEntryClaim(entryBad).ok).toBe(false);
  });

  it("section order/labels/count pinned", () => {
    const swapped = good();
    [swapped.sections[0], swapped.sections[1]] =
      [swapped.sections[1], swapped.sections[0]];
    expect(validateRestoreEntryClaim(swapped).ok).toBe(false);
    const relabel = good();
    relabel.sections[2].label_zh = "记录";
    expect(validateRestoreEntryClaim(relabel).ok).toBe(false);
    const short = good();
    short.sections = short.sections.slice(0, 3);
    expect(validateRestoreEntryClaim(short).ok).toBe(false);
  });

  it("non-object fail-closed, disabled empty layout/summary", () => {
    for (const bad of [null, 42, "x", [], true]) {
      expect(validateRestoreEntryClaim(bad).ok).toBe(false);
    }
    const off = good(); off.enabled = false;
    expect(validateRestoreEntryClaim(off).ok).toBe(true);
    expect(restoreEntryLayout(off)).toEqual([]);
    expect(restoreEntrySummary(off)).toBe("");
    expect(restoreEntryLayout(null)).toEqual([]);
    expect(restoreEntrySummary("x")).toBe("");
  });

  it("plan strict opts, pending recomputed, reducedMotion", () => {
    const p = planCockpitRestoreEntry({
      restoreCount: 25, completedCount: 10, fileCount: 10,
      restoreMode: "snapshot", restoreScope: "user-data", columns: 2,
    });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.claim.pending_count).toBe(15);
      expect(p.summary_zh).toContain("待处理 15");
      expect(p.summary_zh).toContain("恢复未开通");
      expect(p.price).toBeNull();
      expect(p.purchasable).toBe(false);
    }
    expect(planCockpitRestoreEntry(
      { restoreCount: 2, completedCount: 5, fileCount: 5 }).ok)
      .toBe(false);
    expect(planCockpitRestoreEntry(
      { restoreCount: 5, completedCount: 5 }).ok).toBe(false);
    expect(planCockpitRestoreEntry(
      { restoreCount: 5, fileCount: 1 }).ok).toBe(false);
    expect(planCockpitRestoreEntry(
      { bogus: 1 } as never).ok).toBe(false);
    expect(planCockpitRestoreEntry(
      { reducedMotion: 1 } as never).ok).toBe(false);
    const still = planCockpitRestoreEntry(
      { restoreCount: 10, completedCount: 10, fileCount: 10,
        reducedMotion: true });
    expect(still.ok).toBe(true);
    if (still.ok) {
      expect(still.layout).toEqual([]);
      expect(still.claim.restore_count).toBe(0);
      expect(still.claim.file_count).toBe(0);
    }
  });
});
