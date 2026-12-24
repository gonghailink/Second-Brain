import { describe, expect, it } from "vitest";
import {
  currentDownloadStartClaim,
  downloadStartLayout,
  downloadStartSummary,
  planCockpitDownloadStart,
  validateDownloadStartClaim,
} from "../../src/lib/cockpit-download-start-core";

const good = () => structuredClone(currentDownloadStartClaim());

describe("cockpit-download-start-core strict validation", () => {
  it("current claim passes, layout and summary labelled not-opened", () => {
    expect(validateDownloadStartClaim(good()).ok).toBe(true);
    expect(downloadStartLayout(good())).toEqual(
      [["start-overview"], ["start-details"], ["start-check"]]);
    expect(downloadStartSummary(good())).toContain("开始总览");
    expect(downloadStartSummary(good())).toContain("暂无开始记录");
    expect(downloadStartSummary(good())).toContain("下载开始未开通");
    expect(downloadStartSummary(good())).toContain("R2加密冷仓至多两份");
    expect(downloadStartSummary(good())).toContain("真建仓待点头");
    expect(downloadStartSummary(good())).toContain("判定待补");
  });

  it("boundary counts/formats/scopes/columns pass", () => {
    for (const format of ["manual", "scheduled", "point-in-time", "full"]) {
      const c = good(); c.start_mode = format;
      expect(validateDownloadStartClaim(c).ok).toBe(true);
    }
    for (const scope of ["brain", "user-data", "team", "system"]) {
      const c = good(); c.start_scope = scope;
      expect(validateDownloadStartClaim(c).ok).toBe(true);
    }
    const c = good();
    c.start_count = 99999;
    c.completed_count = 99999;
    c.pending_count = 0;
    c.file_count = 99999;
    c.max_start_mb = 1024;
    c.snapshot_retention_days = 3650;
    c.start_copy_count = 2;
    c.columns = 2;
    c.sections[0].badge_count = 999;
    expect(validateDownloadStartClaim(c).ok).toBe(true);
    expect(downloadStartLayout(c)).toEqual(
      [["start-overview", "start-details"], ["start-check"]]);
    expect(downloadStartSummary(c)).toContain("示例开始记录 99999");
    const lo = good();
    lo.max_start_mb = 1;
    lo.snapshot_retention_days = 1;
    expect(validateDownloadStartClaim(lo).ok).toBe(true);
  });

  it("out-of-range / non-integer / non-finite numbers rejected", () => {
    for (const bad of [-1, 100000, 1.5, "10", true, null,
      Number.NaN, Number.POSITIVE_INFINITY]) {
      const c = good(); c.start_count = bad as never;
      expect(validateDownloadStartClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 1025, 2.5, "100", false]) {
      const c = good(); c.max_start_mb = bad as never;
      expect(validateDownloadStartClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 3651, 1.5, "365", false]) {
      const c = good(); c.snapshot_retention_days = bad as never;
      expect(validateDownloadStartClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 3, 1.5, "1", null]) {
      const c = good(); c.columns = bad as never;
      expect(validateDownloadStartClaim(c).ok).toBe(false);
    }
    const format = good(); format.start_mode = "Markdown";
    expect(validateDownloadStartClaim(format).ok).toBe(false);
    const scope = good(); scope.start_scope = "Knowledge";
    expect(validateDownloadStartClaim(scope).ok).toBe(false);
  });

  it("non-boolean switches, locked active and open start rejected", () => {
    for (const k of ["enabled", "example_data", "show_example_label",
      "integrity_check_required", "encryption_required", "official_bite_required",
      "start_opened", "start_available"] as const) {
      const c = good(); c[k] = 1 as never;
      expect(validateDownloadStartClaim(c).ok).toBe(false);
    }
    const locked = good();
    locked.active_section = "start-download";
    expect(validateDownloadStartClaim(locked).defects)
      .toContain("active-section-locked");
    const open = good();
    open.sections[3].locked = false;
    expect(validateDownloadStartClaim(open).defects)
      .toContain("start-download-not-locked");
    const unknown = good();
    unknown.active_section = "Cold-Overview";
    expect(validateDownloadStartClaim(unknown).ok).toBe(false);
    const history = good();
    history.active_section = "start-check";
    expect(validateDownloadStartClaim(history).ok).toBe(true);
  });

  it("example/labels/opened/judgment pinned, counts reconcile", () => {
    const real = good(); real.data_source = "real-brain";
    expect(validateDownloadStartClaim(real).defects)
      .toContain("data-source-not-example");
    const hidden = good(); hidden.show_example_label = false;
    expect(validateDownloadStartClaim(hidden).defects)
      .toContain("example-label-hidden");
    const noLabels = good(); noLabels.integrity_check_required = false;
    expect(validateDownloadStartClaim(noLabels).defects)
      .toContain("integrity-check-not-required");
    const noConfirm = good(); noConfirm.confirmation_required = false;
    expect(validateDownloadStartClaim(noConfirm).defects)
      .toContain("confirmation-not-required");
    const noEnc = good(); noEnc.encryption_required = false;
    expect(validateDownloadStartClaim(noEnc).defects)
      .toContain("encryption-not-required");
    const noBite = good(); noBite.official_bite_required = false;
    expect(validateDownloadStartClaim(noBite).defects)
      .toContain("official-bite-not-required");
    const judged = good(); judged.judgment = "pass";
    expect(validateDownloadStartClaim(judged).defects)
      .toContain("judgment-not-pending");
    const opened = good(); opened.start_opened = true;
    expect(validateDownloadStartClaim(opened).defects)
      .toContain("start-claimed-opened");
    const upload = good(); upload.start_available = true;
    expect(validateDownloadStartClaim(upload).defects)
      .toContain("start-claimed-available");
    const mismatch = good();
    mismatch.start_count = 10;
    mismatch.completed_count = 3;
    mismatch.pending_count = 3;
    mismatch.file_count = 3;
    expect(validateDownloadStartClaim(mismatch).defects)
      .toContain("completed-plus-pending-mismatch");
    const excessFiles = good();
    excessFiles.start_count = 1; excessFiles.pending_count = 1;
    excessFiles.file_count = 1;
    expect(validateDownloadStartClaim(excessFiles).defects)
      .toContain("files-exceed-completed");
    const noFiles = good();
    noFiles.start_count = 2; noFiles.completed_count = 2;
    expect(validateDownloadStartClaim(noFiles).defects)
      .toContain("completed-without-files");
    const off = good();
    off.enabled = false;
    off.start_count = 1; off.pending_count = 1;
    expect(validateDownloadStartClaim(off).ok).toBe(false);
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    for (const [k, v] of [["facade_ready", true], ["accepted", true],
      ["purchasable", true], ["price", 0], ["price", 9.9]] as const) {
      const c = good(); c[k] = v as never;
      expect(validateDownloadStartClaim(c).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys rejected", () => {
    const missing = good() as unknown as Record<string, unknown>;
    delete missing.start_count;
    expect(validateDownloadStartClaim(missing).ok).toBe(false);
    const extra = { ...good(), extra_key: 1 };
    expect(validateDownloadStartClaim(extra).ok).toBe(false);
    const homo = { ...good(), ["аccepted"]: false };
    expect(validateDownloadStartClaim(homo).ok).toBe(false);
    const homoT = { ...good(), ["confіrm_count"]: 0 };
    expect(validateDownloadStartClaim(homoT).ok).toBe(false);
    const homoD = { ...good(), ["ԁownload_start_opened"]: false };
    expect(validateDownloadStartClaim(homoD).ok).toBe(false);
    const zw = { ...good(), ["start_count​"]: 0 };
    expect(validateDownloadStartClaim(zw).ok).toBe(false);
    const fw = { ...good(), ["ｓnapshot_count"]: 0 };
    expect(validateDownloadStartClaim(fw).ok).toBe(false);
    const sym = { ...good(), [Symbol("x")]: 1 };
    expect(validateDownloadStartClaim(sym).ok).toBe(false);
    const entryBad = good();
    (entryBad.sections[0] as unknown as Record<string, unknown>)["lоcked"] = false;
    expect(validateDownloadStartClaim(entryBad).ok).toBe(false);
  });

  it("section order/labels/count pinned", () => {
    const swapped = good();
    [swapped.sections[0], swapped.sections[1]] =
      [swapped.sections[1], swapped.sections[0]];
    expect(validateDownloadStartClaim(swapped).ok).toBe(false);
    const relabel = good();
    relabel.sections[2].label_zh = "记录";
    expect(validateDownloadStartClaim(relabel).ok).toBe(false);
    const short = good();
    short.sections = short.sections.slice(0, 3);
    expect(validateDownloadStartClaim(short).ok).toBe(false);
  });

  it("non-object fail-closed, disabled empty layout/summary", () => {
    for (const bad of [null, 42, "x", [], true]) {
      expect(validateDownloadStartClaim(bad).ok).toBe(false);
    }
    const off = good(); off.enabled = false;
    expect(validateDownloadStartClaim(off).ok).toBe(true);
    expect(downloadStartLayout(off)).toEqual([]);
    expect(downloadStartSummary(off)).toBe("");
    expect(downloadStartLayout(null)).toEqual([]);
    expect(downloadStartSummary("x")).toBe("");
  });

  it("plan strict opts, pending recomputed, reducedMotion", () => {
    const p = planCockpitDownloadStart({
      startCount: 25, completedCount: 10, fileCount: 10,
      startMode: "point-in-time", startScope: "user-data", snapshotRetentionDays: 900, columns: 2,
    });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.claim.pending_count).toBe(15);
      expect(p.summary_zh).toContain("待处理 15");
      expect(p.summary_zh).toContain("下载开始未开通");
      expect(p.price).toBeNull();
      expect(p.purchasable).toBe(false);
    }
    expect(planCockpitDownloadStart(
      { startCount: 2, completedCount: 5, fileCount: 5 }).ok)
      .toBe(false);
    expect(planCockpitDownloadStart(
      { startCount: 5, completedCount: 5 }).ok).toBe(false);
    expect(planCockpitDownloadStart(
      { startCount: 5, fileCount: 1 }).ok).toBe(false);
    expect(planCockpitDownloadStart(
      { bogus: 1 } as never).ok).toBe(false);
    expect(planCockpitDownloadStart(
      { reducedMotion: 1 } as never).ok).toBe(false);
    const still = planCockpitDownloadStart(
      { startCount: 10, completedCount: 10, fileCount: 10,
        reducedMotion: true });
    expect(still.ok).toBe(true);
    if (still.ok) {
      expect(still.layout).toEqual([]);
      expect(still.claim.start_count).toBe(0);
      expect(still.claim.file_count).toBe(0);
    }
  });
  it("lifecycle pins: source retained, point copies<=2, no future point, 30d recovery", () => {
    for (const k of ["immutable_purchased", "delete_source_after_start", "overwrite_existing"] as const) {
      const c = good(); c[k] = true;
      expect(validateDownloadStartClaim(c).ok).toBe(false);
    }
    for (const k of ["source_retained", "export_offered",
      "configurable", "encryption_required"] as const) {
      const c = good(); c[k] = false;
      expect(validateDownloadStartClaim(c).ok).toBe(false);
    }
    const excess = good(); excess.start_copy_count = 3;
    expect(validateDownloadStartClaim(excess).ok).toBe(false);
    const noCompleted = good(); noCompleted.start_copy_count = 1;
    expect(validateDownloadStartClaim(noCompleted).defects)
      .toContain("start-copy-without-completed");
    const rec = good(); rec.recovery_window_days = 29;
    expect(validateDownloadStartClaim(rec).ok).toBe(false);
    const tg = good(); tg.storage_provider = "telegram";
    expect(validateDownloadStartClaim(tg).defects)
      .toContain("storage-provider-not-cloudflare-r2");
    const gh = good(); gh.storage_provider = "github";
    expect(validateDownloadStartClaim(gh).ok).toBe(false);
    const wh = good(); wh.warehouse_created = true;
    expect(validateDownloadStartClaim(wh).defects)
      .toContain("warehouse-claimed-created");
    const nod = good(); nod.real_creation_requires_james_nod = false;
    expect(validateDownloadStartClaim(nod).defects)
      .toContain("real-creation-nod-not-pinned");
    expect(planCockpitDownloadStart(
      { startCount: 2, completedCount: 2, fileCount: 2, startCopyCount: 2 }).ok).toBe(true);
    expect(planCockpitDownloadStart(
      { startCopyCount: 3 }).ok).toBe(false);
    const future = good(); future.future_point_allowed = true;
    expect(validateDownloadStartClaim(future).defects)
      .toContain("future-point-claimed-allowed");
    const noPoint = good(); noPoint.point_in_time_required = false;
    expect(validateDownloadStartClaim(noPoint).defects)
      .toContain("point-in-time-not-required");
    const old = good(); old.start_age_days = 366;
    expect(validateDownloadStartClaim(old).defects)
      .toContain("point-older-than-retention");
    const neg = good(); neg.start_age_days = -1;
    expect(validateDownloadStartClaim(neg).ok).toBe(false);
    expect(planCockpitDownloadStart({ startAgeDays: 30 }).ok).toBe(true);
    expect(planCockpitDownloadStart({ startAgeDays: 9999 }).ok).toBe(false);
  });
});
