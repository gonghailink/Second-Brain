import { describe, expect, it } from "vitest";
import {
  currentSnapshotEntryClaim,
  snapshotEntryLayout,
  snapshotEntrySummary,
  planCockpitSnapshotEntry,
  validateSnapshotEntryClaim,
} from "../../src/lib/cockpit-snapshot-entry-core";

const good = () => structuredClone(currentSnapshotEntryClaim());

describe("cockpit-snapshot-entry-core strict validation", () => {
  it("current claim passes, layout and summary labelled not-opened", () => {
    expect(validateSnapshotEntryClaim(good()).ok).toBe(true);
    expect(snapshotEntryLayout(good())).toEqual(
      [["snapshot-scope"], ["snapshot-retention"], ["snapshot-history"]]);
    expect(snapshotEntrySummary(good())).toContain("快照范围");
    expect(snapshotEntrySummary(good())).toContain("暂无快照");
    expect(snapshotEntrySummary(good())).toContain("快照未开通");
    expect(snapshotEntrySummary(good())).toContain("判定待补");
  });

  it("boundary counts/formats/scopes/columns pass", () => {
    for (const format of ["manual", "scheduled", "pre-restore", "pre-upgrade"]) {
      const c = good(); c.snapshot_kind = format;
      expect(validateSnapshotEntryClaim(c).ok).toBe(true);
    }
    for (const scope of ["brain", "user-data", "team", "system"]) {
      const c = good(); c.snapshot_scope = scope;
      expect(validateSnapshotEntryClaim(c).ok).toBe(true);
    }
    const c = good();
    c.snapshot_count = 99999;
    c.completed_count = 99999;
    c.pending_count = 0;
    c.file_count = 99999;
    c.max_file_mb = 1024;
    c.retention_days = 365;
    c.columns = 2;
    c.sections[0].badge_count = 999;
    expect(validateSnapshotEntryClaim(c).ok).toBe(true);
    expect(snapshotEntryLayout(c)).toEqual(
      [["snapshot-scope", "snapshot-retention"], ["snapshot-history"]]);
    expect(snapshotEntrySummary(c)).toContain("示例快照 99999");
    const lo = good();
    lo.max_file_mb = 1;
    lo.retention_days = 1;
    expect(validateSnapshotEntryClaim(lo).ok).toBe(true);
  });

  it("out-of-range / non-integer / non-finite numbers rejected", () => {
    for (const bad of [-1, 100000, 1.5, "10", true, null,
      Number.NaN, Number.POSITIVE_INFINITY]) {
      const c = good(); c.snapshot_count = bad as never;
      expect(validateSnapshotEntryClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 1025, 2.5, "100", false]) {
      const c = good(); c.max_file_mb = bad as never;
      expect(validateSnapshotEntryClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 366, 1.5, "30", false]) {
      const c = good(); c.retention_days = bad as never;
      expect(validateSnapshotEntryClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 3, 1.5, "1", null]) {
      const c = good(); c.columns = bad as never;
      expect(validateSnapshotEntryClaim(c).ok).toBe(false);
    }
    const format = good(); format.snapshot_kind = "Markdown";
    expect(validateSnapshotEntryClaim(format).ok).toBe(false);
    const scope = good(); scope.snapshot_scope = "Knowledge";
    expect(validateSnapshotEntryClaim(scope).ok).toBe(false);
  });

  it("non-boolean switches, locked active and open start rejected", () => {
    for (const k of ["enabled", "example_data", "show_example_label",
      "integrity_check_required", "encryption_required", "official_bite_required",
      "snapshot_opened", "create_available"] as const) {
      const c = good(); c[k] = 1 as never;
      expect(validateSnapshotEntryClaim(c).ok).toBe(false);
    }
    const locked = good();
    locked.active_section = "create-snapshot";
    expect(validateSnapshotEntryClaim(locked).defects)
      .toContain("active-section-locked");
    const open = good();
    open.sections[3].locked = false;
    expect(validateSnapshotEntryClaim(open).defects)
      .toContain("create-snapshot-not-locked");
    const unknown = good();
    unknown.active_section = "Snapshot-Scope";
    expect(validateSnapshotEntryClaim(unknown).ok).toBe(false);
    const history = good();
    history.active_section = "snapshot-history";
    expect(validateSnapshotEntryClaim(history).ok).toBe(true);
  });

  it("example/labels/opened/judgment pinned, counts reconcile", () => {
    const real = good(); real.data_source = "real-brain";
    expect(validateSnapshotEntryClaim(real).defects)
      .toContain("data-source-not-example");
    const hidden = good(); hidden.show_example_label = false;
    expect(validateSnapshotEntryClaim(hidden).defects)
      .toContain("example-label-hidden");
    const noLabels = good(); noLabels.integrity_check_required = false;
    expect(validateSnapshotEntryClaim(noLabels).defects)
      .toContain("integrity-check-not-required");
    const noConfirm = good(); noConfirm.confirmation_required = false;
    expect(validateSnapshotEntryClaim(noConfirm).defects)
      .toContain("confirmation-not-required");
    const noEnc = good(); noEnc.encryption_required = false;
    expect(validateSnapshotEntryClaim(noEnc).defects)
      .toContain("encryption-not-required");
    const noBite = good(); noBite.official_bite_required = false;
    expect(validateSnapshotEntryClaim(noBite).defects)
      .toContain("official-bite-not-required");
    const judged = good(); judged.judgment = "pass";
    expect(validateSnapshotEntryClaim(judged).defects)
      .toContain("judgment-not-pending");
    const opened = good(); opened.snapshot_opened = true;
    expect(validateSnapshotEntryClaim(opened).defects)
      .toContain("snapshot-claimed-opened");
    const upload = good(); upload.create_available = true;
    expect(validateSnapshotEntryClaim(upload).defects)
      .toContain("create-claimed-available");
    const mismatch = good();
    mismatch.snapshot_count = 10;
    mismatch.completed_count = 3;
    mismatch.pending_count = 3;
    mismatch.file_count = 3;
    expect(validateSnapshotEntryClaim(mismatch).defects)
      .toContain("completed-plus-pending-mismatch");
    const excessFiles = good();
    excessFiles.snapshot_count = 1; excessFiles.pending_count = 1;
    excessFiles.file_count = 1;
    expect(validateSnapshotEntryClaim(excessFiles).defects)
      .toContain("files-exceed-completed");
    const noFiles = good();
    noFiles.snapshot_count = 2; noFiles.completed_count = 2;
    expect(validateSnapshotEntryClaim(noFiles).defects)
      .toContain("completed-without-files");
    const off = good();
    off.enabled = false;
    off.snapshot_count = 1; off.pending_count = 1;
    expect(validateSnapshotEntryClaim(off).ok).toBe(false);
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    for (const [k, v] of [["facade_ready", true], ["accepted", true],
      ["purchasable", true], ["price", 0], ["price", 9.9]] as const) {
      const c = good(); c[k] = v as never;
      expect(validateSnapshotEntryClaim(c).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys rejected", () => {
    const missing = good() as unknown as Record<string, unknown>;
    delete missing.snapshot_count;
    expect(validateSnapshotEntryClaim(missing).ok).toBe(false);
    const extra = { ...good(), extra_key: 1 };
    expect(validateSnapshotEntryClaim(extra).ok).toBe(false);
    const homo = { ...good(), ["аccepted"]: false };
    expect(validateSnapshotEntryClaim(homo).ok).toBe(false);
    const homoT = { ...good(), ["snapshoт_count"]: 0 };
    expect(validateSnapshotEntryClaim(homoT).ok).toBe(false);
    const homoD = { ...good(), ["ԁownload_available"]: false };
    expect(validateSnapshotEntryClaim(homoD).ok).toBe(false);
    const zw = { ...good(), ["snapshot_count​"]: 0 };
    expect(validateSnapshotEntryClaim(zw).ok).toBe(false);
    const fw = { ...good(), ["ｓnapshot_count"]: 0 };
    expect(validateSnapshotEntryClaim(fw).ok).toBe(false);
    const sym = { ...good(), [Symbol("x")]: 1 };
    expect(validateSnapshotEntryClaim(sym).ok).toBe(false);
    const entryBad = good();
    (entryBad.sections[0] as unknown as Record<string, unknown>)["lоcked"] = false;
    expect(validateSnapshotEntryClaim(entryBad).ok).toBe(false);
  });

  it("section order/labels/count pinned", () => {
    const swapped = good();
    [swapped.sections[0], swapped.sections[1]] =
      [swapped.sections[1], swapped.sections[0]];
    expect(validateSnapshotEntryClaim(swapped).ok).toBe(false);
    const relabel = good();
    relabel.sections[2].label_zh = "记录";
    expect(validateSnapshotEntryClaim(relabel).ok).toBe(false);
    const short = good();
    short.sections = short.sections.slice(0, 3);
    expect(validateSnapshotEntryClaim(short).ok).toBe(false);
  });

  it("non-object fail-closed, disabled empty layout/summary", () => {
    for (const bad of [null, 42, "x", [], true]) {
      expect(validateSnapshotEntryClaim(bad).ok).toBe(false);
    }
    const off = good(); off.enabled = false;
    expect(validateSnapshotEntryClaim(off).ok).toBe(true);
    expect(snapshotEntryLayout(off)).toEqual([]);
    expect(snapshotEntrySummary(off)).toBe("");
    expect(snapshotEntryLayout(null)).toEqual([]);
    expect(snapshotEntrySummary("x")).toBe("");
  });

  it("plan strict opts, pending recomputed, reducedMotion", () => {
    const p = planCockpitSnapshotEntry({
      snapshotCount: 25, completedCount: 10, fileCount: 10,
      snapshotKind: "pre-restore", snapshotScope: "user-data", retentionDays: 90, columns: 2,
    });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.claim.pending_count).toBe(15);
      expect(p.summary_zh).toContain("待处理 15");
      expect(p.summary_zh).toContain("快照未开通");
      expect(p.price).toBeNull();
      expect(p.purchasable).toBe(false);
    }
    expect(planCockpitSnapshotEntry(
      { snapshotCount: 2, completedCount: 5, fileCount: 5 }).ok)
      .toBe(false);
    expect(planCockpitSnapshotEntry(
      { snapshotCount: 5, completedCount: 5 }).ok).toBe(false);
    expect(planCockpitSnapshotEntry(
      { snapshotCount: 5, fileCount: 1 }).ok).toBe(false);
    expect(planCockpitSnapshotEntry(
      { bogus: 1 } as never).ok).toBe(false);
    expect(planCockpitSnapshotEntry(
      { reducedMotion: 1 } as never).ok).toBe(false);
    const still = planCockpitSnapshotEntry(
      { snapshotCount: 10, completedCount: 10, fileCount: 10,
        reducedMotion: true });
    expect(still.ok).toBe(true);
    if (still.ok) {
      expect(still.layout).toEqual([]);
      expect(still.claim.snapshot_count).toBe(0);
      expect(still.claim.file_count).toBe(0);
    }
  });
});
