import { describe, expect, it } from "vitest";
import {
  currentPointFilesClaim,
  pointFilesLayout,
  pointFilesSummary,
  planCockpitPointFiles,
  validatePointFilesClaim,
} from "../../src/lib/cockpit-point-files-core";

const good = () => structuredClone(currentPointFilesClaim());

describe("cockpit-point-files-core strict validation", () => {
  it("current claim passes, layout and summary labelled not-opened", () => {
    expect(validatePointFilesClaim(good()).ok).toBe(true);
    expect(pointFilesLayout(good())).toEqual(
      [["files-overview"], ["file-list"], ["file-detail"]]);
    expect(pointFilesSummary(good())).toContain("文件总览");
    expect(pointFilesSummary(good())).toContain("暂无时点文件记录");
    expect(pointFilesSummary(good())).toContain("时点文件未开通");
    expect(pointFilesSummary(good())).toContain("R2加密冷仓至多两份");
    expect(pointFilesSummary(good())).toContain("真建仓待点头");
    expect(pointFilesSummary(good())).toContain("判定待补");
  });

  it("boundary counts/formats/scopes/columns pass", () => {
    for (const format of ["manual", "scheduled", "point-in-time", "full"]) {
      const c = good(); c.files_mode = format;
      expect(validatePointFilesClaim(c).ok).toBe(true);
    }
    for (const scope of ["brain", "user-data", "team", "system"]) {
      const c = good(); c.files_scope = scope;
      expect(validatePointFilesClaim(c).ok).toBe(true);
    }
    const c = good();
    c.point_count = 99999;
    c.completed_count = 99999;
    c.pending_count = 0;
    c.file_count = 99999;
    c.max_files_mb = 1024;
    c.snapshot_retention_days = 3650;
    c.files_copy_count = 2;
    c.columns = 2;
    c.sections[0].badge_count = 999;
    expect(validatePointFilesClaim(c).ok).toBe(true);
    expect(pointFilesLayout(c)).toEqual(
      [["files-overview", "file-list"], ["file-detail"]]);
    expect(pointFilesSummary(c)).toContain("示例时点文件记录 99999");
    const lo = good();
    lo.max_files_mb = 1;
    lo.snapshot_retention_days = 1;
    expect(validatePointFilesClaim(lo).ok).toBe(true);
  });

  it("out-of-range / non-integer / non-finite numbers rejected", () => {
    for (const bad of [-1, 100000, 1.5, "10", true, null,
      Number.NaN, Number.POSITIVE_INFINITY]) {
      const c = good(); c.point_count = bad as never;
      expect(validatePointFilesClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 1025, 2.5, "100", false]) {
      const c = good(); c.max_files_mb = bad as never;
      expect(validatePointFilesClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 3651, 1.5, "365", false]) {
      const c = good(); c.snapshot_retention_days = bad as never;
      expect(validatePointFilesClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 3, 1.5, "1", null]) {
      const c = good(); c.columns = bad as never;
      expect(validatePointFilesClaim(c).ok).toBe(false);
    }
    const format = good(); format.files_mode = "Markdown";
    expect(validatePointFilesClaim(format).ok).toBe(false);
    const scope = good(); scope.files_scope = "Knowledge";
    expect(validatePointFilesClaim(scope).ok).toBe(false);
  });

  it("non-boolean switches, locked active and open start rejected", () => {
    for (const k of ["enabled", "example_data", "show_example_label",
      "integrity_check_required", "encryption_required", "official_bite_required",
      "point_files_opened", "download_available"] as const) {
      const c = good(); c[k] = 1 as never;
      expect(validatePointFilesClaim(c).ok).toBe(false);
    }
    const locked = good();
    locked.active_section = "download-files";
    expect(validatePointFilesClaim(locked).defects)
      .toContain("active-section-locked");
    const open = good();
    open.sections[3].locked = false;
    expect(validatePointFilesClaim(open).defects)
      .toContain("download-files-not-locked");
    const unknown = good();
    unknown.active_section = "Cold-Overview";
    expect(validatePointFilesClaim(unknown).ok).toBe(false);
    const history = good();
    history.active_section = "file-detail";
    expect(validatePointFilesClaim(history).ok).toBe(true);
  });

  it("example/labels/opened/judgment pinned, counts reconcile", () => {
    const real = good(); real.data_source = "real-brain";
    expect(validatePointFilesClaim(real).defects)
      .toContain("data-source-not-example");
    const hidden = good(); hidden.show_example_label = false;
    expect(validatePointFilesClaim(hidden).defects)
      .toContain("example-label-hidden");
    const noLabels = good(); noLabels.integrity_check_required = false;
    expect(validatePointFilesClaim(noLabels).defects)
      .toContain("integrity-check-not-required");
    const noConfirm = good(); noConfirm.confirmation_required = false;
    expect(validatePointFilesClaim(noConfirm).defects)
      .toContain("confirmation-not-required");
    const noEnc = good(); noEnc.encryption_required = false;
    expect(validatePointFilesClaim(noEnc).defects)
      .toContain("encryption-not-required");
    const noBite = good(); noBite.official_bite_required = false;
    expect(validatePointFilesClaim(noBite).defects)
      .toContain("official-bite-not-required");
    const judged = good(); judged.judgment = "pass";
    expect(validatePointFilesClaim(judged).defects)
      .toContain("judgment-not-pending");
    const opened = good(); opened.point_files_opened = true;
    expect(validatePointFilesClaim(opened).defects)
      .toContain("point-files-claimed-opened");
    const upload = good(); upload.download_available = true;
    expect(validatePointFilesClaim(upload).defects)
      .toContain("download-claimed-available");
    const mismatch = good();
    mismatch.point_count = 10;
    mismatch.completed_count = 3;
    mismatch.pending_count = 3;
    mismatch.file_count = 3;
    expect(validatePointFilesClaim(mismatch).defects)
      .toContain("completed-plus-pending-mismatch");
    const excessFiles = good();
    excessFiles.point_count = 1; excessFiles.pending_count = 1;
    excessFiles.file_count = 1;
    expect(validatePointFilesClaim(excessFiles).defects)
      .toContain("files-exceed-completed");
    const noFiles = good();
    noFiles.point_count = 2; noFiles.completed_count = 2;
    expect(validatePointFilesClaim(noFiles).defects)
      .toContain("completed-without-files");
    const off = good();
    off.enabled = false;
    off.point_count = 1; off.pending_count = 1;
    expect(validatePointFilesClaim(off).ok).toBe(false);
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    for (const [k, v] of [["facade_ready", true], ["accepted", true],
      ["purchasable", true], ["price", 0], ["price", 9.9]] as const) {
      const c = good(); c[k] = v as never;
      expect(validatePointFilesClaim(c).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys rejected", () => {
    const missing = good() as unknown as Record<string, unknown>;
    delete missing.point_count;
    expect(validatePointFilesClaim(missing).ok).toBe(false);
    const extra = { ...good(), extra_key: 1 };
    expect(validatePointFilesClaim(extra).ok).toBe(false);
    const homo = { ...good(), ["аccepted"]: false };
    expect(validatePointFilesClaim(homo).ok).toBe(false);
    const homoT = { ...good(), ["restorе_count"]: 0 };
    expect(validatePointFilesClaim(homoT).ok).toBe(false);
    const homoD = { ...good(), ["ԁownload_available"]: false };
    expect(validatePointFilesClaim(homoD).ok).toBe(false);
    const zw = { ...good(), ["point_count​"]: 0 };
    expect(validatePointFilesClaim(zw).ok).toBe(false);
    const fw = { ...good(), ["ｓnapshot_count"]: 0 };
    expect(validatePointFilesClaim(fw).ok).toBe(false);
    const sym = { ...good(), [Symbol("x")]: 1 };
    expect(validatePointFilesClaim(sym).ok).toBe(false);
    const entryBad = good();
    (entryBad.sections[0] as unknown as Record<string, unknown>)["lоcked"] = false;
    expect(validatePointFilesClaim(entryBad).ok).toBe(false);
  });

  it("section order/labels/count pinned", () => {
    const swapped = good();
    [swapped.sections[0], swapped.sections[1]] =
      [swapped.sections[1], swapped.sections[0]];
    expect(validatePointFilesClaim(swapped).ok).toBe(false);
    const relabel = good();
    relabel.sections[2].label_zh = "记录";
    expect(validatePointFilesClaim(relabel).ok).toBe(false);
    const short = good();
    short.sections = short.sections.slice(0, 3);
    expect(validatePointFilesClaim(short).ok).toBe(false);
  });

  it("non-object fail-closed, disabled empty layout/summary", () => {
    for (const bad of [null, 42, "x", [], true]) {
      expect(validatePointFilesClaim(bad).ok).toBe(false);
    }
    const off = good(); off.enabled = false;
    expect(validatePointFilesClaim(off).ok).toBe(true);
    expect(pointFilesLayout(off)).toEqual([]);
    expect(pointFilesSummary(off)).toBe("");
    expect(pointFilesLayout(null)).toEqual([]);
    expect(pointFilesSummary("x")).toBe("");
  });

  it("plan strict opts, pending recomputed, reducedMotion", () => {
    const p = planCockpitPointFiles({
      pointCount: 25, completedCount: 10, fileCount: 10,
      filesMode: "point-in-time", filesScope: "user-data", snapshotRetentionDays: 900, columns: 2,
    });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.claim.pending_count).toBe(15);
      expect(p.summary_zh).toContain("待处理 15");
      expect(p.summary_zh).toContain("时点文件未开通");
      expect(p.price).toBeNull();
      expect(p.purchasable).toBe(false);
    }
    expect(planCockpitPointFiles(
      { pointCount: 2, completedCount: 5, fileCount: 5 }).ok)
      .toBe(false);
    expect(planCockpitPointFiles(
      { pointCount: 5, completedCount: 5 }).ok).toBe(false);
    expect(planCockpitPointFiles(
      { pointCount: 5, fileCount: 1 }).ok).toBe(false);
    expect(planCockpitPointFiles(
      { bogus: 1 } as never).ok).toBe(false);
    expect(planCockpitPointFiles(
      { reducedMotion: 1 } as never).ok).toBe(false);
    const still = planCockpitPointFiles(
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
    for (const k of ["immutable_purchased", "delete_source_after_download", "overwrite_existing"] as const) {
      const c = good(); c[k] = true;
      expect(validatePointFilesClaim(c).ok).toBe(false);
    }
    for (const k of ["source_retained", "export_offered",
      "configurable", "encryption_required"] as const) {
      const c = good(); c[k] = false;
      expect(validatePointFilesClaim(c).ok).toBe(false);
    }
    const excess = good(); excess.files_copy_count = 3;
    expect(validatePointFilesClaim(excess).ok).toBe(false);
    const noCompleted = good(); noCompleted.files_copy_count = 1;
    expect(validatePointFilesClaim(noCompleted).defects)
      .toContain("download-files-without-completed");
    const rec = good(); rec.recovery_window_days = 29;
    expect(validatePointFilesClaim(rec).ok).toBe(false);
    const tg = good(); tg.storage_provider = "telegram";
    expect(validatePointFilesClaim(tg).defects)
      .toContain("storage-provider-not-cloudflare-r2");
    const gh = good(); gh.storage_provider = "github";
    expect(validatePointFilesClaim(gh).ok).toBe(false);
    const wh = good(); wh.warehouse_created = true;
    expect(validatePointFilesClaim(wh).defects)
      .toContain("warehouse-claimed-created");
    const nod = good(); nod.real_creation_requires_james_nod = false;
    expect(validatePointFilesClaim(nod).defects)
      .toContain("real-creation-nod-not-pinned");
    expect(planCockpitPointFiles(
      { pointCount: 2, completedCount: 2, fileCount: 2, filesCopyCount: 2 }).ok).toBe(true);
    expect(planCockpitPointFiles(
      { filesCopyCount: 3 }).ok).toBe(false);
    const future = good(); future.future_point_allowed = true;
    expect(validatePointFilesClaim(future).defects)
      .toContain("future-point-claimed-allowed");
    const noPoint = good(); noPoint.point_in_time_required = false;
    expect(validatePointFilesClaim(noPoint).defects)
      .toContain("point-in-time-not-required");
    const old = good(); old.files_age_days = 366;
    expect(validatePointFilesClaim(old).defects)
      .toContain("point-older-than-retention");
    const neg = good(); neg.files_age_days = -1;
    expect(validatePointFilesClaim(neg).ok).toBe(false);
    expect(planCockpitPointFiles({ filesAgeDays: 30 }).ok).toBe(true);
    expect(planCockpitPointFiles({ filesAgeDays: 9999 }).ok).toBe(false);
  });
});
