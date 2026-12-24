import { describe, expect, it } from "vitest";
import {
  currentDownloadConfirmClaim,
  downloadConfirmLayout,
  downloadConfirmSummary,
  planCockpitDownloadConfirm,
  validateDownloadConfirmClaim,
} from "../../src/lib/cockpit-download-confirm-core";

const good = () => structuredClone(currentDownloadConfirmClaim());

describe("cockpit-download-confirm-core strict validation", () => {
  it("current claim passes, layout and summary labelled not-opened", () => {
    expect(validateDownloadConfirmClaim(good()).ok).toBe(true);
    expect(downloadConfirmLayout(good())).toEqual(
      [["confirm-overview"], ["confirm-details"], ["confirm-check"]]);
    expect(downloadConfirmSummary(good())).toContain("确认总览");
    expect(downloadConfirmSummary(good())).toContain("暂无确认记录");
    expect(downloadConfirmSummary(good())).toContain("下载确认未开通");
    expect(downloadConfirmSummary(good())).toContain("R2加密冷仓至多两份");
    expect(downloadConfirmSummary(good())).toContain("真建仓待点头");
    expect(downloadConfirmSummary(good())).toContain("判定待补");
  });

  it("boundary counts/formats/scopes/columns pass", () => {
    for (const format of ["manual", "scheduled", "point-in-time", "full"]) {
      const c = good(); c.confirm_mode = format;
      expect(validateDownloadConfirmClaim(c).ok).toBe(true);
    }
    for (const scope of ["brain", "user-data", "team", "system"]) {
      const c = good(); c.confirm_scope = scope;
      expect(validateDownloadConfirmClaim(c).ok).toBe(true);
    }
    const c = good();
    c.confirm_count = 99999;
    c.completed_count = 99999;
    c.pending_count = 0;
    c.file_count = 99999;
    c.max_confirm_mb = 1024;
    c.snapshot_retention_days = 3650;
    c.confirm_copy_count = 2;
    c.columns = 2;
    c.sections[0].badge_count = 999;
    expect(validateDownloadConfirmClaim(c).ok).toBe(true);
    expect(downloadConfirmLayout(c)).toEqual(
      [["confirm-overview", "confirm-details"], ["confirm-check"]]);
    expect(downloadConfirmSummary(c)).toContain("示例确认记录 99999");
    const lo = good();
    lo.max_confirm_mb = 1;
    lo.snapshot_retention_days = 1;
    expect(validateDownloadConfirmClaim(lo).ok).toBe(true);
  });

  it("out-of-range / non-integer / non-finite numbers rejected", () => {
    for (const bad of [-1, 100000, 1.5, "10", true, null,
      Number.NaN, Number.POSITIVE_INFINITY]) {
      const c = good(); c.confirm_count = bad as never;
      expect(validateDownloadConfirmClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 1025, 2.5, "100", false]) {
      const c = good(); c.max_confirm_mb = bad as never;
      expect(validateDownloadConfirmClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 3651, 1.5, "365", false]) {
      const c = good(); c.snapshot_retention_days = bad as never;
      expect(validateDownloadConfirmClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 3, 1.5, "1", null]) {
      const c = good(); c.columns = bad as never;
      expect(validateDownloadConfirmClaim(c).ok).toBe(false);
    }
    const format = good(); format.confirm_mode = "Markdown";
    expect(validateDownloadConfirmClaim(format).ok).toBe(false);
    const scope = good(); scope.confirm_scope = "Knowledge";
    expect(validateDownloadConfirmClaim(scope).ok).toBe(false);
  });

  it("non-boolean switches, locked active and open start rejected", () => {
    for (const k of ["enabled", "example_data", "show_example_label",
      "integrity_check_required", "encryption_required", "official_bite_required",
      "confirm_opened", "confirm_available"] as const) {
      const c = good(); c[k] = 1 as never;
      expect(validateDownloadConfirmClaim(c).ok).toBe(false);
    }
    const locked = good();
    locked.active_section = "confirm-download";
    expect(validateDownloadConfirmClaim(locked).defects)
      .toContain("active-section-locked");
    const open = good();
    open.sections[3].locked = false;
    expect(validateDownloadConfirmClaim(open).defects)
      .toContain("confirm-download-not-locked");
    const unknown = good();
    unknown.active_section = "Cold-Overview";
    expect(validateDownloadConfirmClaim(unknown).ok).toBe(false);
    const history = good();
    history.active_section = "confirm-check";
    expect(validateDownloadConfirmClaim(history).ok).toBe(true);
  });

  it("example/labels/opened/judgment pinned, counts reconcile", () => {
    const real = good(); real.data_source = "real-brain";
    expect(validateDownloadConfirmClaim(real).defects)
      .toContain("data-source-not-example");
    const hidden = good(); hidden.show_example_label = false;
    expect(validateDownloadConfirmClaim(hidden).defects)
      .toContain("example-label-hidden");
    const noLabels = good(); noLabels.integrity_check_required = false;
    expect(validateDownloadConfirmClaim(noLabels).defects)
      .toContain("integrity-check-not-required");
    const noConfirm = good(); noConfirm.confirmation_required = false;
    expect(validateDownloadConfirmClaim(noConfirm).defects)
      .toContain("confirmation-not-required");
    const noEnc = good(); noEnc.encryption_required = false;
    expect(validateDownloadConfirmClaim(noEnc).defects)
      .toContain("encryption-not-required");
    const noBite = good(); noBite.official_bite_required = false;
    expect(validateDownloadConfirmClaim(noBite).defects)
      .toContain("official-bite-not-required");
    const judged = good(); judged.judgment = "pass";
    expect(validateDownloadConfirmClaim(judged).defects)
      .toContain("judgment-not-pending");
    const opened = good(); opened.confirm_opened = true;
    expect(validateDownloadConfirmClaim(opened).defects)
      .toContain("confirm-claimed-opened");
    const upload = good(); upload.confirm_available = true;
    expect(validateDownloadConfirmClaim(upload).defects)
      .toContain("confirm-claimed-available");
    const mismatch = good();
    mismatch.confirm_count = 10;
    mismatch.completed_count = 3;
    mismatch.pending_count = 3;
    mismatch.file_count = 3;
    expect(validateDownloadConfirmClaim(mismatch).defects)
      .toContain("completed-plus-pending-mismatch");
    const excessFiles = good();
    excessFiles.confirm_count = 1; excessFiles.pending_count = 1;
    excessFiles.file_count = 1;
    expect(validateDownloadConfirmClaim(excessFiles).defects)
      .toContain("files-exceed-completed");
    const noFiles = good();
    noFiles.confirm_count = 2; noFiles.completed_count = 2;
    expect(validateDownloadConfirmClaim(noFiles).defects)
      .toContain("completed-without-files");
    const off = good();
    off.enabled = false;
    off.confirm_count = 1; off.pending_count = 1;
    expect(validateDownloadConfirmClaim(off).ok).toBe(false);
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    for (const [k, v] of [["facade_ready", true], ["accepted", true],
      ["purchasable", true], ["price", 0], ["price", 9.9]] as const) {
      const c = good(); c[k] = v as never;
      expect(validateDownloadConfirmClaim(c).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys rejected", () => {
    const missing = good() as unknown as Record<string, unknown>;
    delete missing.confirm_count;
    expect(validateDownloadConfirmClaim(missing).ok).toBe(false);
    const extra = { ...good(), extra_key: 1 };
    expect(validateDownloadConfirmClaim(extra).ok).toBe(false);
    const homo = { ...good(), ["аccepted"]: false };
    expect(validateDownloadConfirmClaim(homo).ok).toBe(false);
    const homoT = { ...good(), ["confіrm_count"]: 0 };
    expect(validateDownloadConfirmClaim(homoT).ok).toBe(false);
    const homoD = { ...good(), ["ԁownload_confirm_opened"]: false };
    expect(validateDownloadConfirmClaim(homoD).ok).toBe(false);
    const zw = { ...good(), ["confirm_count​"]: 0 };
    expect(validateDownloadConfirmClaim(zw).ok).toBe(false);
    const fw = { ...good(), ["ｓnapshot_count"]: 0 };
    expect(validateDownloadConfirmClaim(fw).ok).toBe(false);
    const sym = { ...good(), [Symbol("x")]: 1 };
    expect(validateDownloadConfirmClaim(sym).ok).toBe(false);
    const entryBad = good();
    (entryBad.sections[0] as unknown as Record<string, unknown>)["lоcked"] = false;
    expect(validateDownloadConfirmClaim(entryBad).ok).toBe(false);
  });

  it("section order/labels/count pinned", () => {
    const swapped = good();
    [swapped.sections[0], swapped.sections[1]] =
      [swapped.sections[1], swapped.sections[0]];
    expect(validateDownloadConfirmClaim(swapped).ok).toBe(false);
    const relabel = good();
    relabel.sections[2].label_zh = "记录";
    expect(validateDownloadConfirmClaim(relabel).ok).toBe(false);
    const short = good();
    short.sections = short.sections.slice(0, 3);
    expect(validateDownloadConfirmClaim(short).ok).toBe(false);
  });

  it("non-object fail-closed, disabled empty layout/summary", () => {
    for (const bad of [null, 42, "x", [], true]) {
      expect(validateDownloadConfirmClaim(bad).ok).toBe(false);
    }
    const off = good(); off.enabled = false;
    expect(validateDownloadConfirmClaim(off).ok).toBe(true);
    expect(downloadConfirmLayout(off)).toEqual([]);
    expect(downloadConfirmSummary(off)).toBe("");
    expect(downloadConfirmLayout(null)).toEqual([]);
    expect(downloadConfirmSummary("x")).toBe("");
  });

  it("plan strict opts, pending recomputed, reducedMotion", () => {
    const p = planCockpitDownloadConfirm({
      confirmCount: 25, completedCount: 10, fileCount: 10,
      confirmMode: "point-in-time", confirmScope: "user-data", snapshotRetentionDays: 900, columns: 2,
    });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.claim.pending_count).toBe(15);
      expect(p.summary_zh).toContain("待处理 15");
      expect(p.summary_zh).toContain("下载确认未开通");
      expect(p.price).toBeNull();
      expect(p.purchasable).toBe(false);
    }
    expect(planCockpitDownloadConfirm(
      { confirmCount: 2, completedCount: 5, fileCount: 5 }).ok)
      .toBe(false);
    expect(planCockpitDownloadConfirm(
      { confirmCount: 5, completedCount: 5 }).ok).toBe(false);
    expect(planCockpitDownloadConfirm(
      { confirmCount: 5, fileCount: 1 }).ok).toBe(false);
    expect(planCockpitDownloadConfirm(
      { bogus: 1 } as never).ok).toBe(false);
    expect(planCockpitDownloadConfirm(
      { reducedMotion: 1 } as never).ok).toBe(false);
    const still = planCockpitDownloadConfirm(
      { confirmCount: 10, completedCount: 10, fileCount: 10,
        reducedMotion: true });
    expect(still.ok).toBe(true);
    if (still.ok) {
      expect(still.layout).toEqual([]);
      expect(still.claim.confirm_count).toBe(0);
      expect(still.claim.file_count).toBe(0);
    }
  });
  it("lifecycle pins: source retained, point copies<=2, no future point, 30d recovery", () => {
    for (const k of ["immutable_purchased", "delete_source_after_confirm", "overwrite_existing"] as const) {
      const c = good(); c[k] = true;
      expect(validateDownloadConfirmClaim(c).ok).toBe(false);
    }
    for (const k of ["source_retained", "export_offered",
      "configurable", "encryption_required"] as const) {
      const c = good(); c[k] = false;
      expect(validateDownloadConfirmClaim(c).ok).toBe(false);
    }
    const excess = good(); excess.confirm_copy_count = 3;
    expect(validateDownloadConfirmClaim(excess).ok).toBe(false);
    const noCompleted = good(); noCompleted.confirm_copy_count = 1;
    expect(validateDownloadConfirmClaim(noCompleted).defects)
      .toContain("confirm-copy-without-completed");
    const rec = good(); rec.recovery_window_days = 29;
    expect(validateDownloadConfirmClaim(rec).ok).toBe(false);
    const tg = good(); tg.storage_provider = "telegram";
    expect(validateDownloadConfirmClaim(tg).defects)
      .toContain("storage-provider-not-cloudflare-r2");
    const gh = good(); gh.storage_provider = "github";
    expect(validateDownloadConfirmClaim(gh).ok).toBe(false);
    const wh = good(); wh.warehouse_created = true;
    expect(validateDownloadConfirmClaim(wh).defects)
      .toContain("warehouse-claimed-created");
    const nod = good(); nod.real_creation_requires_james_nod = false;
    expect(validateDownloadConfirmClaim(nod).defects)
      .toContain("real-creation-nod-not-pinned");
    expect(planCockpitDownloadConfirm(
      { confirmCount: 2, completedCount: 2, fileCount: 2, confirmCopyCount: 2 }).ok).toBe(true);
    expect(planCockpitDownloadConfirm(
      { confirmCopyCount: 3 }).ok).toBe(false);
    const future = good(); future.future_point_allowed = true;
    expect(validateDownloadConfirmClaim(future).defects)
      .toContain("future-point-claimed-allowed");
    const noPoint = good(); noPoint.point_in_time_required = false;
    expect(validateDownloadConfirmClaim(noPoint).defects)
      .toContain("point-in-time-not-required");
    const old = good(); old.confirm_age_days = 366;
    expect(validateDownloadConfirmClaim(old).defects)
      .toContain("point-older-than-retention");
    const neg = good(); neg.confirm_age_days = -1;
    expect(validateDownloadConfirmClaim(neg).ok).toBe(false);
    expect(planCockpitDownloadConfirm({ confirmAgeDays: 30 }).ok).toBe(true);
    expect(planCockpitDownloadConfirm({ confirmAgeDays: 9999 }).ok).toBe(false);
  });
});
