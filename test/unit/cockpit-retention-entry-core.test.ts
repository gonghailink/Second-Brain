import { describe, expect, it } from "vitest";
import {
  currentRetentionEntryClaim,
  retentionEntryLayout,
  retentionEntrySummary,
  planCockpitRetentionEntry,
  validateRetentionEntryClaim,
} from "../../src/lib/cockpit-retention-entry-core";

const good = () => structuredClone(currentRetentionEntryClaim());

describe("cockpit-retention-entry-core strict validation", () => {
  it("current claim passes, layout and summary labelled not-opened", () => {
    expect(validateRetentionEntryClaim(good()).ok).toBe(true);
    expect(retentionEntryLayout(good())).toEqual(
      [["retention-policy"], ["retention-period"], ["expiry-handling"]]);
    expect(retentionEntrySummary(good())).toContain("保留策略");
    expect(retentionEntrySummary(good())).toContain("暂无保留记录");
    expect(retentionEntrySummary(good())).toContain("保留未开通");
    expect(retentionEntrySummary(good())).toContain("判定待补");
  });

  it("boundary counts/formats/scopes/columns pass", () => {
    for (const format of ["manual", "scheduled", "downgrade-only", "archive-only"]) {
      const c = good(); c.retention_mode = format;
      expect(validateRetentionEntryClaim(c).ok).toBe(true);
    }
    for (const scope of ["brain", "user-data", "team", "system"]) {
      const c = good(); c.retention_scope = scope;
      expect(validateRetentionEntryClaim(c).ok).toBe(true);
    }
    const c = good();
    c.record_count = 99999;
    c.completed_count = 99999;
    c.pending_count = 0;
    c.file_count = 99999;
    c.max_archive_mb = 1024;
    c.retention_days = 365;
    c.columns = 2;
    c.sections[0].badge_count = 999;
    expect(validateRetentionEntryClaim(c).ok).toBe(true);
    expect(retentionEntryLayout(c)).toEqual(
      [["retention-policy", "retention-period"], ["expiry-handling"]]);
    expect(retentionEntrySummary(c)).toContain("示例保留记录 99999");
    const lo = good();
    lo.max_archive_mb = 1;
    lo.retention_days = 7;
    expect(validateRetentionEntryClaim(lo).ok).toBe(true);
  });

  it("out-of-range / non-integer / non-finite numbers rejected", () => {
    for (const bad of [-1, 100000, 1.5, "10", true, null,
      Number.NaN, Number.POSITIVE_INFINITY]) {
      const c = good(); c.record_count = bad as never;
      expect(validateRetentionEntryClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 1025, 2.5, "100", false]) {
      const c = good(); c.max_archive_mb = bad as never;
      expect(validateRetentionEntryClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 366, 1.5, "30", false]) {
      const c = good(); c.retention_days = bad as never;
      expect(validateRetentionEntryClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 3, 1.5, "1", null]) {
      const c = good(); c.columns = bad as never;
      expect(validateRetentionEntryClaim(c).ok).toBe(false);
    }
    const format = good(); format.retention_mode = "Markdown";
    expect(validateRetentionEntryClaim(format).ok).toBe(false);
    const scope = good(); scope.retention_scope = "Knowledge";
    expect(validateRetentionEntryClaim(scope).ok).toBe(false);
  });

  it("non-boolean switches, locked active and open start rejected", () => {
    for (const k of ["enabled", "example_data", "show_example_label",
      "integrity_check_required", "guardrail_required", "official_bite_required",
      "retention_opened", "apply_available"] as const) {
      const c = good(); c[k] = 1 as never;
      expect(validateRetentionEntryClaim(c).ok).toBe(false);
    }
    const locked = good();
    locked.active_section = "apply-retention";
    expect(validateRetentionEntryClaim(locked).defects)
      .toContain("active-section-locked");
    const open = good();
    open.sections[3].locked = false;
    expect(validateRetentionEntryClaim(open).defects)
      .toContain("apply-retention-not-locked");
    const unknown = good();
    unknown.active_section = "Retention-Scope";
    expect(validateRetentionEntryClaim(unknown).ok).toBe(false);
    const history = good();
    history.active_section = "expiry-handling";
    expect(validateRetentionEntryClaim(history).ok).toBe(true);
  });

  it("example/labels/opened/judgment pinned, counts reconcile", () => {
    const real = good(); real.data_source = "real-brain";
    expect(validateRetentionEntryClaim(real).defects)
      .toContain("data-source-not-example");
    const hidden = good(); hidden.show_example_label = false;
    expect(validateRetentionEntryClaim(hidden).defects)
      .toContain("example-label-hidden");
    const noLabels = good(); noLabels.integrity_check_required = false;
    expect(validateRetentionEntryClaim(noLabels).defects)
      .toContain("integrity-check-not-required");
    const noConfirm = good(); noConfirm.confirmation_required = false;
    expect(validateRetentionEntryClaim(noConfirm).defects)
      .toContain("confirmation-not-required");
    const noEnc = good(); noEnc.guardrail_required = false;
    expect(validateRetentionEntryClaim(noEnc).defects)
      .toContain("guardrail-not-required");
    const noBite = good(); noBite.official_bite_required = false;
    expect(validateRetentionEntryClaim(noBite).defects)
      .toContain("official-bite-not-required");
    const judged = good(); judged.judgment = "pass";
    expect(validateRetentionEntryClaim(judged).defects)
      .toContain("judgment-not-pending");
    const opened = good(); opened.retention_opened = true;
    expect(validateRetentionEntryClaim(opened).defects)
      .toContain("retention-claimed-opened");
    const upload = good(); upload.apply_available = true;
    expect(validateRetentionEntryClaim(upload).defects)
      .toContain("apply-claimed-available");
    const mismatch = good();
    mismatch.record_count = 10;
    mismatch.completed_count = 3;
    mismatch.pending_count = 3;
    mismatch.file_count = 3;
    expect(validateRetentionEntryClaim(mismatch).defects)
      .toContain("completed-plus-pending-mismatch");
    const excessFiles = good();
    excessFiles.record_count = 1; excessFiles.pending_count = 1;
    excessFiles.file_count = 1;
    expect(validateRetentionEntryClaim(excessFiles).defects)
      .toContain("files-exceed-completed");
    const noFiles = good();
    noFiles.record_count = 2; noFiles.completed_count = 2;
    expect(validateRetentionEntryClaim(noFiles).defects)
      .toContain("completed-without-files");
    const off = good();
    off.enabled = false;
    off.record_count = 1; off.pending_count = 1;
    expect(validateRetentionEntryClaim(off).ok).toBe(false);
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    for (const [k, v] of [["facade_ready", true], ["accepted", true],
      ["purchasable", true], ["price", 0], ["price", 9.9]] as const) {
      const c = good(); c[k] = v as never;
      expect(validateRetentionEntryClaim(c).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys rejected", () => {
    const missing = good() as unknown as Record<string, unknown>;
    delete missing.record_count;
    expect(validateRetentionEntryClaim(missing).ok).toBe(false);
    const extra = { ...good(), extra_key: 1 };
    expect(validateRetentionEntryClaim(extra).ok).toBe(false);
    const homo = { ...good(), ["аccepted"]: false };
    expect(validateRetentionEntryClaim(homo).ok).toBe(false);
    const homoT = { ...good(), ["snapshoт_count"]: 0 };
    expect(validateRetentionEntryClaim(homoT).ok).toBe(false);
    const homoD = { ...good(), ["ԁownload_available"]: false };
    expect(validateRetentionEntryClaim(homoD).ok).toBe(false);
    const zw = { ...good(), ["record_count​"]: 0 };
    expect(validateRetentionEntryClaim(zw).ok).toBe(false);
    const fw = { ...good(), ["ｓnapshot_count"]: 0 };
    expect(validateRetentionEntryClaim(fw).ok).toBe(false);
    const sym = { ...good(), [Symbol("x")]: 1 };
    expect(validateRetentionEntryClaim(sym).ok).toBe(false);
    const entryBad = good();
    (entryBad.sections[0] as unknown as Record<string, unknown>)["lоcked"] = false;
    expect(validateRetentionEntryClaim(entryBad).ok).toBe(false);
  });

  it("section order/labels/count pinned", () => {
    const swapped = good();
    [swapped.sections[0], swapped.sections[1]] =
      [swapped.sections[1], swapped.sections[0]];
    expect(validateRetentionEntryClaim(swapped).ok).toBe(false);
    const relabel = good();
    relabel.sections[2].label_zh = "记录";
    expect(validateRetentionEntryClaim(relabel).ok).toBe(false);
    const short = good();
    short.sections = short.sections.slice(0, 3);
    expect(validateRetentionEntryClaim(short).ok).toBe(false);
  });

  it("non-object fail-closed, disabled empty layout/summary", () => {
    for (const bad of [null, 42, "x", [], true]) {
      expect(validateRetentionEntryClaim(bad).ok).toBe(false);
    }
    const off = good(); off.enabled = false;
    expect(validateRetentionEntryClaim(off).ok).toBe(true);
    expect(retentionEntryLayout(off)).toEqual([]);
    expect(retentionEntrySummary(off)).toBe("");
    expect(retentionEntryLayout(null)).toEqual([]);
    expect(retentionEntrySummary("x")).toBe("");
  });

  it("plan strict opts, pending recomputed, reducedMotion", () => {
    const p = planCockpitRetentionEntry({
      recordCount: 25, completedCount: 10, fileCount: 10,
      retentionMode: "downgrade-only", retentionScope: "user-data", retentionDays: 90, columns: 2,
    });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.claim.pending_count).toBe(15);
      expect(p.summary_zh).toContain("待处理 15");
      expect(p.summary_zh).toContain("保留未开通");
      expect(p.price).toBeNull();
      expect(p.purchasable).toBe(false);
    }
    expect(planCockpitRetentionEntry(
      { recordCount: 2, completedCount: 5, fileCount: 5 }).ok)
      .toBe(false);
    expect(planCockpitRetentionEntry(
      { recordCount: 5, completedCount: 5 }).ok).toBe(false);
    expect(planCockpitRetentionEntry(
      { recordCount: 5, fileCount: 1 }).ok).toBe(false);
    expect(planCockpitRetentionEntry(
      { bogus: 1 } as never).ok).toBe(false);
    expect(planCockpitRetentionEntry(
      { reducedMotion: 1 } as never).ok).toBe(false);
    const still = planCockpitRetentionEntry(
      { recordCount: 10, completedCount: 10, fileCount: 10,
        reducedMotion: true });
    expect(still.ok).toBe(true);
    if (still.ok) {
      expect(still.layout).toEqual([]);
      expect(still.claim.record_count).toBe(0);
      expect(still.claim.file_count).toBe(0);
    }
  });
  it("lifecycle pins: downgrade not delete, guardrail, 30d recovery", () => {
    for (const k of ["auto_delete", "delete_on_expiry"] as const) {
      const c = good(); c[k] = true as never;
      expect(validateRetentionEntryClaim(c).ok).toBe(false);
    }
    for (const k of ["downgrade_on_expiry", "export_offered",
      "configurable", "guardrail_required"] as const) {
      const c = good(); c[k] = false as never;
      expect(validateRetentionEntryClaim(c).ok).toBe(false);
    }
    const below = good(); below.retention_days = 3;
    expect(validateRetentionEntryClaim(below).ok).toBe(false);
    const rec = good(); rec.recovery_window_days = 7;
    expect(validateRetentionEntryClaim(rec).ok).toBe(false);
    const g = good(); g.guardrail_min_days = 31;
    expect(validateRetentionEntryClaim(g).ok).toBe(false);
    expect(planCockpitRetentionEntry(
      { retentionDays: 90, guardrailMinDays: 14 }).ok).toBe(true);
    expect(planCockpitRetentionEntry(
      { retentionDays: 3, guardrailMinDays: 14 }).ok).toBe(false);
  });

});
