import { describe, expect, it } from "vitest";
import {
  currentSnapshotPointClaim,
  snapshotPointLayout,
  snapshotPointSummary,
  planCockpitSnapshotPoint,
  validateSnapshotPointClaim,
} from "../../src/lib/cockpit-snapshot-point-core";

const good = () => structuredClone(currentSnapshotPointClaim());

describe("cockpit-snapshot-point-core strict validation", () => {
  it("current claim passes, layout and summary labelled not-opened", () => {
    expect(validateSnapshotPointClaim(good()).ok).toBe(true);
    expect(snapshotPointLayout(good())).toEqual(
      [["point-overview"], ["snapshot-points"], ["point-detail"]]);
    expect(snapshotPointSummary(good())).toContain("时点总览");
    expect(snapshotPointSummary(good())).toContain("暂无快照时点记录");
    expect(snapshotPointSummary(good())).toContain("快照时点未开通");
    expect(snapshotPointSummary(good())).toContain("R2加密冷仓至多两份");
    expect(snapshotPointSummary(good())).toContain("真建仓待点头");
    expect(snapshotPointSummary(good())).toContain("判定待补");
  });

  it("boundary counts/formats/scopes/columns pass", () => {
    for (const format of ["manual", "scheduled", "point-in-time", "full"]) {
      const c = good(); c.point_mode = format;
      expect(validateSnapshotPointClaim(c).ok).toBe(true);
    }
    for (const scope of ["brain", "user-data", "team", "system"]) {
      const c = good(); c.point_scope = scope;
      expect(validateSnapshotPointClaim(c).ok).toBe(true);
    }
    const c = good();
    c.point_count = 99999;
    c.completed_count = 99999;
    c.pending_count = 0;
    c.file_count = 99999;
    c.max_point_mb = 1024;
    c.snapshot_retention_days = 3650;
    c.point_copy_count = 2;
    c.columns = 2;
    c.sections[0].badge_count = 999;
    expect(validateSnapshotPointClaim(c).ok).toBe(true);
    expect(snapshotPointLayout(c)).toEqual(
      [["point-overview", "snapshot-points"], ["point-detail"]]);
    expect(snapshotPointSummary(c)).toContain("示例快照时点记录 99999");
    const lo = good();
    lo.max_point_mb = 1;
    lo.snapshot_retention_days = 1;
    expect(validateSnapshotPointClaim(lo).ok).toBe(true);
  });

  it("out-of-range / non-integer / non-finite numbers rejected", () => {
    for (const bad of [-1, 100000, 1.5, "10", true, null,
      Number.NaN, Number.POSITIVE_INFINITY]) {
      const c = good(); c.point_count = bad as never;
      expect(validateSnapshotPointClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 1025, 2.5, "100", false]) {
      const c = good(); c.max_point_mb = bad as never;
      expect(validateSnapshotPointClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 3651, 1.5, "365", false]) {
      const c = good(); c.snapshot_retention_days = bad as never;
      expect(validateSnapshotPointClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 3, 1.5, "1", null]) {
      const c = good(); c.columns = bad as never;
      expect(validateSnapshotPointClaim(c).ok).toBe(false);
    }
    const format = good(); format.point_mode = "Markdown";
    expect(validateSnapshotPointClaim(format).ok).toBe(false);
    const scope = good(); scope.point_scope = "Knowledge";
    expect(validateSnapshotPointClaim(scope).ok).toBe(false);
  });

  it("non-boolean switches, locked active and open start rejected", () => {
    for (const k of ["enabled", "example_data", "show_example_label",
      "integrity_check_required", "encryption_required", "official_bite_required",
      "snapshot_point_opened", "select_available"] as const) {
      const c = good(); c[k] = 1 as never;
      expect(validateSnapshotPointClaim(c).ok).toBe(false);
    }
    const locked = good();
    locked.active_section = "select-point";
    expect(validateSnapshotPointClaim(locked).defects)
      .toContain("active-section-locked");
    const open = good();
    open.sections[3].locked = false;
    expect(validateSnapshotPointClaim(open).defects)
      .toContain("select-point-not-locked");
    const unknown = good();
    unknown.active_section = "Cold-Overview";
    expect(validateSnapshotPointClaim(unknown).ok).toBe(false);
    const history = good();
    history.active_section = "point-detail";
    expect(validateSnapshotPointClaim(history).ok).toBe(true);
  });

  it("example/labels/opened/judgment pinned, counts reconcile", () => {
    const real = good(); real.data_source = "real-brain";
    expect(validateSnapshotPointClaim(real).defects)
      .toContain("data-source-not-example");
    const hidden = good(); hidden.show_example_label = false;
    expect(validateSnapshotPointClaim(hidden).defects)
      .toContain("example-label-hidden");
    const noLabels = good(); noLabels.integrity_check_required = false;
    expect(validateSnapshotPointClaim(noLabels).defects)
      .toContain("integrity-check-not-required");
    const noConfirm = good(); noConfirm.confirmation_required = false;
    expect(validateSnapshotPointClaim(noConfirm).defects)
      .toContain("confirmation-not-required");
    const noEnc = good(); noEnc.encryption_required = false;
    expect(validateSnapshotPointClaim(noEnc).defects)
      .toContain("encryption-not-required");
    const noBite = good(); noBite.official_bite_required = false;
    expect(validateSnapshotPointClaim(noBite).defects)
      .toContain("official-bite-not-required");
    const judged = good(); judged.judgment = "pass";
    expect(validateSnapshotPointClaim(judged).defects)
      .toContain("judgment-not-pending");
    const opened = good(); opened.snapshot_point_opened = true;
    expect(validateSnapshotPointClaim(opened).defects)
      .toContain("snapshot-point-claimed-opened");
    const upload = good(); upload.select_available = true;
    expect(validateSnapshotPointClaim(upload).defects)
      .toContain("select-claimed-available");
    const mismatch = good();
    mismatch.point_count = 10;
    mismatch.completed_count = 3;
    mismatch.pending_count = 3;
    mismatch.file_count = 3;
    expect(validateSnapshotPointClaim(mismatch).defects)
      .toContain("completed-plus-pending-mismatch");
    const excessFiles = good();
    excessFiles.point_count = 1; excessFiles.pending_count = 1;
    excessFiles.file_count = 1;
    expect(validateSnapshotPointClaim(excessFiles).defects)
      .toContain("files-exceed-completed");
    const noFiles = good();
    noFiles.point_count = 2; noFiles.completed_count = 2;
    expect(validateSnapshotPointClaim(noFiles).defects)
      .toContain("completed-without-files");
    const off = good();
    off.enabled = false;
    off.point_count = 1; off.pending_count = 1;
    expect(validateSnapshotPointClaim(off).ok).toBe(false);
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    for (const [k, v] of [["facade_ready", true], ["accepted", true],
      ["purchasable", true], ["price", 0], ["price", 9.9]] as const) {
      const c = good(); c[k] = v as never;
      expect(validateSnapshotPointClaim(c).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys rejected", () => {
    const missing = good() as unknown as Record<string, unknown>;
    delete missing.point_count;
    expect(validateSnapshotPointClaim(missing).ok).toBe(false);
    const extra = { ...good(), extra_key: 1 };
    expect(validateSnapshotPointClaim(extra).ok).toBe(false);
    const homo = { ...good(), ["аccepted"]: false };
    expect(validateSnapshotPointClaim(homo).ok).toBe(false);
    const homoT = { ...good(), ["restorе_count"]: 0 };
    expect(validateSnapshotPointClaim(homoT).ok).toBe(false);
    const homoD = { ...good(), ["ԁownload_available"]: false };
    expect(validateSnapshotPointClaim(homoD).ok).toBe(false);
    const zw = { ...good(), ["point_count​"]: 0 };
    expect(validateSnapshotPointClaim(zw).ok).toBe(false);
    const fw = { ...good(), ["ｓnapshot_count"]: 0 };
    expect(validateSnapshotPointClaim(fw).ok).toBe(false);
    const sym = { ...good(), [Symbol("x")]: 1 };
    expect(validateSnapshotPointClaim(sym).ok).toBe(false);
    const entryBad = good();
    (entryBad.sections[0] as unknown as Record<string, unknown>)["lоcked"] = false;
    expect(validateSnapshotPointClaim(entryBad).ok).toBe(false);
  });

  it("section order/labels/count pinned", () => {
    const swapped = good();
    [swapped.sections[0], swapped.sections[1]] =
      [swapped.sections[1], swapped.sections[0]];
    expect(validateSnapshotPointClaim(swapped).ok).toBe(false);
    const relabel = good();
    relabel.sections[2].label_zh = "记录";
    expect(validateSnapshotPointClaim(relabel).ok).toBe(false);
    const short = good();
    short.sections = short.sections.slice(0, 3);
    expect(validateSnapshotPointClaim(short).ok).toBe(false);
  });

  it("non-object fail-closed, disabled empty layout/summary", () => {
    for (const bad of [null, 42, "x", [], true]) {
      expect(validateSnapshotPointClaim(bad).ok).toBe(false);
    }
    const off = good(); off.enabled = false;
    expect(validateSnapshotPointClaim(off).ok).toBe(true);
    expect(snapshotPointLayout(off)).toEqual([]);
    expect(snapshotPointSummary(off)).toBe("");
    expect(snapshotPointLayout(null)).toEqual([]);
    expect(snapshotPointSummary("x")).toBe("");
  });

  it("plan strict opts, pending recomputed, reducedMotion", () => {
    const p = planCockpitSnapshotPoint({
      pointCount: 25, completedCount: 10, fileCount: 10,
      pointMode: "point-in-time", pointScope: "user-data", snapshotRetentionDays: 900, columns: 2,
    });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.claim.pending_count).toBe(15);
      expect(p.summary_zh).toContain("待处理 15");
      expect(p.summary_zh).toContain("快照时点未开通");
      expect(p.price).toBeNull();
      expect(p.purchasable).toBe(false);
    }
    expect(planCockpitSnapshotPoint(
      { pointCount: 2, completedCount: 5, fileCount: 5 }).ok)
      .toBe(false);
    expect(planCockpitSnapshotPoint(
      { pointCount: 5, completedCount: 5 }).ok).toBe(false);
    expect(planCockpitSnapshotPoint(
      { pointCount: 5, fileCount: 1 }).ok).toBe(false);
    expect(planCockpitSnapshotPoint(
      { bogus: 1 } as never).ok).toBe(false);
    expect(planCockpitSnapshotPoint(
      { reducedMotion: 1 } as never).ok).toBe(false);
    const still = planCockpitSnapshotPoint(
      { pointCount: 10, completedCount: 10, fileCount: 10,
        reducedMotion: true });
    expect(still.ok).toBe(true);
    if (still.ok) {
      expect(still.layout).toEqual([]);
      expect(still.claim.point_count).toBe(0);
      expect(still.claim.file_count).toBe(0);
    }
  });
  it("lifecycle pins: source retained, point copies<=2, no future point, 30d recovery", () => {
    for (const k of ["immutable_purchased", "delete_source_after_select", "overwrite_existing"] as const) {
      const c = good(); c[k] = true;
      expect(validateSnapshotPointClaim(c).ok).toBe(false);
    }
    for (const k of ["source_retained", "export_offered",
      "configurable", "encryption_required"] as const) {
      const c = good(); c[k] = false;
      expect(validateSnapshotPointClaim(c).ok).toBe(false);
    }
    const excess = good(); excess.point_copy_count = 3;
    expect(validateSnapshotPointClaim(excess).ok).toBe(false);
    const noCompleted = good(); noCompleted.point_copy_count = 1;
    expect(validateSnapshotPointClaim(noCompleted).defects)
      .toContain("select-point-without-completed");
    const rec = good(); rec.recovery_window_days = 29;
    expect(validateSnapshotPointClaim(rec).ok).toBe(false);
    const tg = good(); tg.storage_provider = "telegram";
    expect(validateSnapshotPointClaim(tg).defects)
      .toContain("storage-provider-not-cloudflare-r2");
    const gh = good(); gh.storage_provider = "github";
    expect(validateSnapshotPointClaim(gh).ok).toBe(false);
    const wh = good(); wh.warehouse_created = true;
    expect(validateSnapshotPointClaim(wh).defects)
      .toContain("warehouse-claimed-created");
    const nod = good(); nod.real_creation_requires_james_nod = false;
    expect(validateSnapshotPointClaim(nod).defects)
      .toContain("real-creation-nod-not-pinned");
    expect(planCockpitSnapshotPoint(
      { pointCount: 2, completedCount: 2, fileCount: 2, pointCopyCount: 2 }).ok).toBe(true);
    expect(planCockpitSnapshotPoint(
      { pointCopyCount: 3 }).ok).toBe(false);
    const future = good(); future.future_point_allowed = true;
    expect(validateSnapshotPointClaim(future).defects)
      .toContain("future-point-claimed-allowed");
    const noPoint = good(); noPoint.point_in_time_required = false;
    expect(validateSnapshotPointClaim(noPoint).defects)
      .toContain("point-in-time-not-required");
    const old = good(); old.point_age_days = 366;
    expect(validateSnapshotPointClaim(old).defects)
      .toContain("point-older-than-retention");
    const neg = good(); neg.point_age_days = -1;
    expect(validateSnapshotPointClaim(neg).ok).toBe(false);
    expect(planCockpitSnapshotPoint({ pointAgeDays: 30 }).ok).toBe(true);
    expect(planCockpitSnapshotPoint({ pointAgeDays: 9999 }).ok).toBe(false);
  });
});
