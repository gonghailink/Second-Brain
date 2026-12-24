import { describe, expect, it } from "vitest";
import {
  currentBackupEntryClaim,
  backupEntryLayout,
  backupEntrySummary,
  planCockpitBackupEntry,
  validateBackupEntryClaim,
} from "../../src/lib/cockpit-backup-entry-core";

const good = () => structuredClone(currentBackupEntryClaim());

describe("cockpit-backup-entry-core strict validation", () => {
  it("current claim passes, layout and summary labelled not-opened", () => {
    expect(validateBackupEntryClaim(good()).ok).toBe(true);
    expect(backupEntryLayout(good())).toEqual(
      [["backup-scope"], ["backup-format"], ["backup-history"]]);
    expect(backupEntrySummary(good())).toContain("备份范围");
    expect(backupEntrySummary(good())).toContain("暂无备份");
    expect(backupEntrySummary(good())).toContain("备份未开通");
    expect(backupEntrySummary(good())).toContain("判定待补");
  });

  it("boundary counts/formats/scopes/columns pass", () => {
    for (const format of ["archive", "snapshot", "incremental", "full"]) {
      const c = good(); c.backup_format = format;
      expect(validateBackupEntryClaim(c).ok).toBe(true);
    }
    for (const scope of ["brain", "user-data", "team", "system"]) {
      const c = good(); c.backup_scope = scope;
      expect(validateBackupEntryClaim(c).ok).toBe(true);
    }
    const c = good();
    c.backup_count = 99999;
    c.completed_count = 99999;
    c.pending_count = 0;
    c.file_count = 99999;
    c.max_file_mb = 1024;
    c.columns = 2;
    c.sections[0].badge_count = 999;
    expect(validateBackupEntryClaim(c).ok).toBe(true);
    expect(backupEntryLayout(c)).toEqual(
      [["backup-scope", "backup-format"], ["backup-history"]]);
    expect(backupEntrySummary(c)).toContain("示例备份 99999");
    const lo = good();
    lo.max_file_mb = 1;
    expect(validateBackupEntryClaim(lo).ok).toBe(true);
  });

  it("out-of-range / non-integer / non-finite numbers rejected", () => {
    for (const bad of [-1, 100000, 1.5, "10", true, null,
      Number.NaN, Number.POSITIVE_INFINITY]) {
      const c = good(); c.backup_count = bad as never;
      expect(validateBackupEntryClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 1025, 2.5, "100", false]) {
      const c = good(); c.max_file_mb = bad as never;
      expect(validateBackupEntryClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 3, 1.5, "1", null]) {
      const c = good(); c.columns = bad as never;
      expect(validateBackupEntryClaim(c).ok).toBe(false);
    }
    const format = good(); format.backup_format = "Markdown";
    expect(validateBackupEntryClaim(format).ok).toBe(false);
    const scope = good(); scope.backup_scope = "Knowledge";
    expect(validateBackupEntryClaim(scope).ok).toBe(false);
  });

  it("non-boolean switches, locked active and open start rejected", () => {
    for (const k of ["enabled", "example_data", "show_example_label",
      "encryption_required", "official_bite_required",
      "backup_opened", "restore_available"] as const) {
      const c = good(); c[k] = 1 as never;
      expect(validateBackupEntryClaim(c).ok).toBe(false);
    }
    const locked = good();
    locked.active_section = "start-backup";
    expect(validateBackupEntryClaim(locked).defects)
      .toContain("active-section-locked");
    const open = good();
    open.sections[3].locked = false;
    expect(validateBackupEntryClaim(open).defects)
      .toContain("start-backup-not-locked");
    const unknown = good();
    unknown.active_section = "Backup-Scope";
    expect(validateBackupEntryClaim(unknown).ok).toBe(false);
    const history = good();
    history.active_section = "backup-history";
    expect(validateBackupEntryClaim(history).ok).toBe(true);
  });

  it("example/labels/opened/judgment pinned, counts reconcile", () => {
    const real = good(); real.data_source = "real-brain";
    expect(validateBackupEntryClaim(real).defects)
      .toContain("data-source-not-example");
    const hidden = good(); hidden.show_example_label = false;
    expect(validateBackupEntryClaim(hidden).defects)
      .toContain("example-label-hidden");
    const noLabels = good(); noLabels.encryption_required = false;
    expect(validateBackupEntryClaim(noLabels).defects)
      .toContain("encryption-not-required");
    const noBite = good(); noBite.official_bite_required = false;
    expect(validateBackupEntryClaim(noBite).defects)
      .toContain("official-bite-not-required");
    const judged = good(); judged.judgment = "pass";
    expect(validateBackupEntryClaim(judged).defects)
      .toContain("judgment-not-pending");
    const opened = good(); opened.backup_opened = true;
    expect(validateBackupEntryClaim(opened).defects)
      .toContain("backup-claimed-opened");
    const upload = good(); upload.restore_available = true;
    expect(validateBackupEntryClaim(upload).defects)
      .toContain("restore-claimed-available");
    const mismatch = good();
    mismatch.backup_count = 10;
    mismatch.completed_count = 3;
    mismatch.pending_count = 3;
    mismatch.file_count = 3;
    expect(validateBackupEntryClaim(mismatch).defects)
      .toContain("completed-plus-pending-mismatch");
    const excessFiles = good();
    excessFiles.backup_count = 1; excessFiles.pending_count = 1;
    excessFiles.file_count = 1;
    expect(validateBackupEntryClaim(excessFiles).defects)
      .toContain("files-exceed-completed");
    const noFiles = good();
    noFiles.backup_count = 2; noFiles.completed_count = 2;
    expect(validateBackupEntryClaim(noFiles).defects)
      .toContain("completed-without-files");
    const off = good();
    off.enabled = false;
    off.backup_count = 1; off.pending_count = 1;
    expect(validateBackupEntryClaim(off).ok).toBe(false);
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    for (const [k, v] of [["facade_ready", true], ["accepted", true],
      ["purchasable", true], ["price", 0], ["price", 9.9]] as const) {
      const c = good(); c[k] = v as never;
      expect(validateBackupEntryClaim(c).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys rejected", () => {
    const missing = good() as unknown as Record<string, unknown>;
    delete missing.backup_count;
    expect(validateBackupEntryClaim(missing).ok).toBe(false);
    const extra = { ...good(), extra_key: 1 };
    expect(validateBackupEntryClaim(extra).ok).toBe(false);
    const homo = { ...good(), ["аccepted"]: false };
    expect(validateBackupEntryClaim(homo).ok).toBe(false);
    const homoT = { ...good(), ["exporт_count"]: 0 };
    expect(validateBackupEntryClaim(homoT).ok).toBe(false);
    const homoD = { ...good(), ["ԁownload_available"]: false };
    expect(validateBackupEntryClaim(homoD).ok).toBe(false);
    const zw = { ...good(), ["backup_count​"]: 0 };
    expect(validateBackupEntryClaim(zw).ok).toBe(false);
    const fw = { ...good(), ["ｅｘport_count"]: 0 };
    expect(validateBackupEntryClaim(fw).ok).toBe(false);
    const sym = { ...good(), [Symbol("x")]: 1 };
    expect(validateBackupEntryClaim(sym).ok).toBe(false);
    const entryBad = good();
    (entryBad.sections[0] as unknown as Record<string, unknown>)["lоcked"] = false;
    expect(validateBackupEntryClaim(entryBad).ok).toBe(false);
  });

  it("section order/labels/count pinned", () => {
    const swapped = good();
    [swapped.sections[0], swapped.sections[1]] =
      [swapped.sections[1], swapped.sections[0]];
    expect(validateBackupEntryClaim(swapped).ok).toBe(false);
    const relabel = good();
    relabel.sections[2].label_zh = "记录";
    expect(validateBackupEntryClaim(relabel).ok).toBe(false);
    const short = good();
    short.sections = short.sections.slice(0, 3);
    expect(validateBackupEntryClaim(short).ok).toBe(false);
  });

  it("non-object fail-closed, disabled empty layout/summary", () => {
    for (const bad of [null, 42, "x", [], true]) {
      expect(validateBackupEntryClaim(bad).ok).toBe(false);
    }
    const off = good(); off.enabled = false;
    expect(validateBackupEntryClaim(off).ok).toBe(true);
    expect(backupEntryLayout(off)).toEqual([]);
    expect(backupEntrySummary(off)).toBe("");
    expect(backupEntryLayout(null)).toEqual([]);
    expect(backupEntrySummary("x")).toBe("");
  });

  it("plan strict opts, pending recomputed, reducedMotion", () => {
    const p = planCockpitBackupEntry({
      backupCount: 25, completedCount: 10, fileCount: 10,
      backupFormat: "snapshot", backupScope: "user-data", columns: 2,
    });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.claim.pending_count).toBe(15);
      expect(p.summary_zh).toContain("待处理 15");
      expect(p.summary_zh).toContain("备份未开通");
      expect(p.price).toBeNull();
      expect(p.purchasable).toBe(false);
    }
    expect(planCockpitBackupEntry(
      { backupCount: 2, completedCount: 5, fileCount: 5 }).ok)
      .toBe(false);
    expect(planCockpitBackupEntry(
      { backupCount: 5, completedCount: 5 }).ok).toBe(false);
    expect(planCockpitBackupEntry(
      { backupCount: 5, fileCount: 1 }).ok).toBe(false);
    expect(planCockpitBackupEntry(
      { bogus: 1 } as never).ok).toBe(false);
    expect(planCockpitBackupEntry(
      { reducedMotion: 1 } as never).ok).toBe(false);
    const still = planCockpitBackupEntry(
      { backupCount: 10, completedCount: 10, fileCount: 10,
        reducedMotion: true });
    expect(still.ok).toBe(true);
    if (still.ok) {
      expect(still.layout).toEqual([]);
      expect(still.claim.backup_count).toBe(0);
      expect(still.claim.file_count).toBe(0);
    }
  });
});
