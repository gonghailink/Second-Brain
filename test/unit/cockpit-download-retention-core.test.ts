import { describe, expect, it } from "vitest";
import {
  currentDownloadRetentionClaim,
  downloadRetentionLayout,
  downloadRetentionPct,
  downloadRetentionSummary,
  planCockpitDownloadRetention,
  validateDownloadRetentionClaim,
} from "../../src/lib/cockpit-download-retention-core";

const good = () => structuredClone(currentDownloadRetentionClaim());

describe("cockpit-download-retention-core strict validation", () => {
  it("current claim passes, layout and summary labelled not-opened", () => {
    expect(validateDownloadRetentionClaim(good()).ok).toBe(true);
    expect(downloadRetentionLayout(good())).toEqual(
      [["retention-overview"], ["retention-details"], ["retention-check"]]);
    expect(downloadRetentionSummary(good())).toContain("保留总览");
    expect(downloadRetentionSummary(good())).toContain("暂无保留记录");
    expect(downloadRetentionSummary(good())).toContain("下载保留未开通");
    expect(downloadRetentionSummary(good())).toContain("R2加密冷仓至多两份");
    expect(downloadRetentionSummary(good())).toContain("真建仓待点头");
    expect(downloadRetentionSummary(good())).toContain("判定待补");
  });

  it("boundary counts/formats/scopes/columns pass", () => {
    for (const format of ["manual", "scheduled", "point-in-time", "full"]) {
      const c = good(); c.retention_mode = format;
      expect(validateDownloadRetentionClaim(c).ok).toBe(true);
    }
    for (const scope of ["brain", "user-data", "team", "system"]) {
      const c = good(); c.retention_scope = scope;
      expect(validateDownloadRetentionClaim(c).ok).toBe(true);
    }
    const c = good();
    c.retention_count = 99999;
    c.retained_count = 99999;
    c.pending_count = 0;
    c.file_count = 99999;
    c.max_retention_mb = 1024;
    c.snapshot_retention_days = 3650;
    c.retention_copy_count = 2;
    c.columns = 2;
    c.sections[0].badge_count = 999;
    expect(validateDownloadRetentionClaim(c).ok).toBe(true);
    expect(downloadRetentionLayout(c)).toEqual(
      [["retention-overview", "retention-details"], ["retention-check"]]);
    expect(downloadRetentionSummary(c)).toContain("示例保留记录 99999");
    const lo = good();
    lo.max_retention_mb = 1;
    lo.snapshot_retention_days = 1;
    expect(validateDownloadRetentionClaim(lo).ok).toBe(true);
  });

  it("out-of-range / non-integer / non-finite numbers rejected", () => {
    for (const bad of [-1, 100000, 1.5, "10", true, null,
      Number.NaN, Number.POSITIVE_INFINITY]) {
      const c = good(); c.retention_count = bad as never;
      expect(validateDownloadRetentionClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 1025, 2.5, "100", false]) {
      const c = good(); c.max_retention_mb = bad as never;
      expect(validateDownloadRetentionClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 3651, 1.5, "365", false]) {
      const c = good(); c.snapshot_retention_days = bad as never;
      expect(validateDownloadRetentionClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 3, 1.5, "1", null]) {
      const c = good(); c.columns = bad as never;
      expect(validateDownloadRetentionClaim(c).ok).toBe(false);
    }
    const format = good(); format.retention_mode = "Markdown";
    expect(validateDownloadRetentionClaim(format).ok).toBe(false);
    const scope = good(); scope.retention_scope = "Knowledge";
    expect(validateDownloadRetentionClaim(scope).ok).toBe(false);
  });

  it("non-boolean switches, locked active and open retention rejected", () => {
    for (const k of ["enabled", "example_data", "show_example_label",
      "integrity_check_required", "encryption_required", "official_bite_required",
      "retention_opened", "retention_available"] as const) {
      const c = good(); c[k] = 1 as never;
      expect(validateDownloadRetentionClaim(c).ok).toBe(false);
    }
    const locked = good();
    locked.active_section = "retention-view";
    expect(validateDownloadRetentionClaim(locked).defects)
      .toContain("active-section-locked");
    const open = good();
    open.sections[3].locked = false;
    expect(validateDownloadRetentionClaim(open).defects)
      .toContain("retention-view-not-locked");
    const unknown = good();
    unknown.active_section = "Cold-Overview";
    expect(validateDownloadRetentionClaim(unknown).ok).toBe(false);
    const history = good();
    history.active_section = "retention-check";
    expect(validateDownloadRetentionClaim(history).ok).toBe(true);
  });

  it("example/labels/opened/judgment pinned, counts reconcile", () => {
    const real = good(); real.data_source = "real-brain";
    expect(validateDownloadRetentionClaim(real).defects)
      .toContain("data-source-not-example");
    const hidden = good(); hidden.show_example_label = false;
    expect(validateDownloadRetentionClaim(hidden).defects)
      .toContain("example-label-hidden");
    const noLabels = good(); noLabels.integrity_check_required = false;
    expect(validateDownloadRetentionClaim(noLabels).defects)
      .toContain("integrity-check-not-required");
    const noConfirm = good(); noConfirm.confirmation_required = false;
    expect(validateDownloadRetentionClaim(noConfirm).defects)
      .toContain("confirmation-not-required");
    const noEnc = good(); noEnc.encryption_required = false;
    const keyStored = good(); keyStored.retention_guardrail_required = false;
    expect(validateDownloadRetentionClaim(keyStored).defects).toContain("retention-guardrail-not-required");
    const plain = good(); plain.auto_delete_after_retention_opened = true;
    expect(validateDownloadRetentionClaim(plain).defects).toContain("auto-delete-after-retention-opened");
    expect(validateDownloadRetentionClaim(noEnc).defects)
      .toContain("encryption-not-required");
    const noBite = good(); noBite.official_bite_required = false;
    expect(validateDownloadRetentionClaim(noBite).defects)
      .toContain("official-bite-not-required");
    const judged = good(); judged.judgment = "pass";
    expect(validateDownloadRetentionClaim(judged).defects)
      .toContain("judgment-not-pending");
    const opened = good(); opened.retention_opened = true;
    expect(validateDownloadRetentionClaim(opened).defects)
      .toContain("retention-claimed-opened");
    const upload = good(); upload.retention_available = true;
    expect(validateDownloadRetentionClaim(upload).defects)
      .toContain("retention-claimed-available");
    const mismatch = good();
    mismatch.retention_count = 10;
    mismatch.retained_count = 3;
    mismatch.pending_count = 3;
    mismatch.file_count = 3;
    expect(validateDownloadRetentionClaim(mismatch).defects)
      .toContain("retained-plus-pending-mismatch");
    const excessFiles = good();
    excessFiles.retention_count = 1; excessFiles.pending_count = 1;
    excessFiles.file_count = 1;
    expect(validateDownloadRetentionClaim(excessFiles).defects)
      .toContain("files-exceed-retained");
    const noFiles = good();
    noFiles.retention_count = 2; noFiles.retained_count = 2;
    expect(validateDownloadRetentionClaim(noFiles).defects)
      .toContain("retained-without-files");
    const off = good();
    off.enabled = false;
    off.retention_count = 1; off.pending_count = 1;
    expect(validateDownloadRetentionClaim(off).ok).toBe(false);
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    for (const [k, v] of [["facade_ready", true], ["accepted", true],
      ["purchasable", true], ["price", 0], ["price", 9.9]] as const) {
      const c = good(); c[k] = v as never;
      expect(validateDownloadRetentionClaim(c).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys rejected", () => {
    const missing = good() as unknown as Record<string, unknown>;
    delete missing.retention_count;
    expect(validateDownloadRetentionClaim(missing).ok).toBe(false);
    const extra = { ...good(), extra_key: 1 };
    expect(validateDownloadRetentionClaim(extra).ok).toBe(false);
    const homo = { ...good(), ["аccepted"]: false };
    expect(validateDownloadRetentionClaim(homo).ok).toBe(false);
    const homoT = { ...good(), ["confіrm_count"]: 0 };
    expect(validateDownloadRetentionClaim(homoT).ok).toBe(false);
    const homoD = { ...good(), ["ԁownload_retention_opened"]: false };
    expect(validateDownloadRetentionClaim(homoD).ok).toBe(false);
    const zw = { ...good(), ["retention_count​"]: 0 };
    expect(validateDownloadRetentionClaim(zw).ok).toBe(false);
    const fw = { ...good(), ["ｓnapshot_count"]: 0 };
    expect(validateDownloadRetentionClaim(fw).ok).toBe(false);
    const sym = { ...good(), [Symbol("x")]: 1 };
    expect(validateDownloadRetentionClaim(sym).ok).toBe(false);
    const entryBad = good();
    (entryBad.sections[0] as unknown as Record<string, unknown>)["lоcked"] = false;
    expect(validateDownloadRetentionClaim(entryBad).ok).toBe(false);
  });

  it("section order/labels/count pinned", () => {
    const swapped = good();
    [swapped.sections[0], swapped.sections[1]] =
      [swapped.sections[1], swapped.sections[0]];
    expect(validateDownloadRetentionClaim(swapped).ok).toBe(false);
    const relabel = good();
    relabel.sections[2].label_zh = "记录";
    expect(validateDownloadRetentionClaim(relabel).ok).toBe(false);
    const short = good();
    short.sections = short.sections.slice(0, 3);
    expect(validateDownloadRetentionClaim(short).ok).toBe(false);
  });

  it("non-object fail-closed, disabled empty layout/summary", () => {
    for (const bad of [null, 42, "x", [], true]) {
      expect(validateDownloadRetentionClaim(bad).ok).toBe(false);
    }
    const off = good(); off.enabled = false;
    expect(validateDownloadRetentionClaim(off).ok).toBe(true);
    expect(downloadRetentionLayout(off)).toEqual([]);
    expect(downloadRetentionSummary(off)).toBe("");
    expect(downloadRetentionLayout(null)).toEqual([]);
    expect(downloadRetentionSummary("x")).toBe("");
  });

  it("plan strict opts, pending recomputed, reducedMotion", () => {
    const p = planCockpitDownloadRetention({
      retentionCount: 25, retainedCount: 10, fileCount: 10,
      retentionMode: "point-in-time", retentionScope: "user-data", snapshotRetentionDays: 900, columns: 2,
    });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.claim.pending_count).toBe(15);
      expect(p.summary_zh).toContain("待处理 15");
      expect(p.summary_zh).toContain("下载保留未开通");
      expect(p.price).toBeNull();
      expect(p.purchasable).toBe(false);
    }
    expect(planCockpitDownloadRetention(
      { retentionCount: 2, retainedCount: 5, fileCount: 5 }).ok)
      .toBe(false);
    expect(planCockpitDownloadRetention(
      { retentionCount: 5, retainedCount: 5 }).ok).toBe(false);
    expect(planCockpitDownloadRetention(
      { retentionCount: 5, fileCount: 1 }).ok).toBe(false);
    expect(planCockpitDownloadRetention(
      { bogus: 1 } as never).ok).toBe(false);
    expect(planCockpitDownloadRetention(
      { reducedMotion: 1 } as never).ok).toBe(false);
    const still = planCockpitDownloadRetention(
      { retentionCount: 10, retainedCount: 10, fileCount: 10,
        reducedMotion: true });
    expect(still.ok).toBe(true);
    if (still.ok) {
      expect(still.layout).toEqual([]);
      expect(still.claim.retention_count).toBe(0);
      expect(still.claim.file_count).toBe(0);
    }
  });
  it("lifecycle pins: source retained, point copies<=2, no future point, 30d recovery", () => {
    for (const k of ["immutable_purchased", "delete_source_after_retention", "overwrite_existing"] as const) {
      const c = good(); c[k] = true;
      expect(validateDownloadRetentionClaim(c).ok).toBe(false);
    }
    for (const k of ["source_retained", "export_offered",
      "configurable", "encryption_required", "retention_guardrail_required"] as const) {
      const c = good(); c[k] = false;
      expect(validateDownloadRetentionClaim(c).ok).toBe(false);
    }
    const excess = good(); excess.retention_copy_count = 3;
    expect(validateDownloadRetentionClaim(excess).ok).toBe(false);
    const noRetentioned = good(); noRetentioned.retention_copy_count = 1;
    expect(validateDownloadRetentionClaim(noRetentioned).defects)
      .toContain("retention-copy-without-retained");
    const rec = good(); rec.recovery_window_days = 29;
    expect(validateDownloadRetentionClaim(rec).ok).toBe(false);
    const tg = good(); tg.storage_provider = "telegram";
    expect(validateDownloadRetentionClaim(tg).defects)
      .toContain("storage-provider-not-cloudflare-r2");
    const gh = good(); gh.storage_provider = "github";
    expect(validateDownloadRetentionClaim(gh).ok).toBe(false);
    const wh = good(); wh.warehouse_created = true;
    expect(validateDownloadRetentionClaim(wh).defects)
      .toContain("warehouse-claimed-created");
    const nod = good(); nod.real_creation_requires_james_nod = false;
    expect(validateDownloadRetentionClaim(nod).defects)
      .toContain("real-creation-nod-not-pinned");
    expect(planCockpitDownloadRetention(
      { retentionCount: 2, retainedCount: 2, fileCount: 2, retentionCopyCount: 2 }).ok).toBe(true);
    expect(planCockpitDownloadRetention(
      { retentionCopyCount: 3 }).ok).toBe(false);
    const future = good(); future.future_point_allowed = true;
    expect(validateDownloadRetentionClaim(future).defects)
      .toContain("future-point-claimed-allowed");
    const noPoint = good(); noPoint.point_in_time_required = false;
    expect(validateDownloadRetentionClaim(noPoint).defects)
      .toContain("point-in-time-not-required");
    const old = good(); old.retention_age_days = 366;
    expect(validateDownloadRetentionClaim(old).defects)
      .toContain("point-older-than-retention");
    const neg = good(); neg.retention_age_days = -1;
    expect(validateDownloadRetentionClaim(neg).ok).toBe(false);
    expect(planCockpitDownloadRetention({ retentionAgeDays: 30 }).ok).toBe(true);
    expect(planCockpitDownloadRetention({ retentionAgeDays: 9999 }).ok).toBe(false);
  });

  it("retention pct: null without records, exact percent otherwise", () => {
    expect(downloadRetentionPct(good())).toBeNull();
    const c = good();
    c.retention_count = 4; c.retained_count = 1; c.pending_count = 3;
    c.file_count = 1;
    expect(validateDownloadRetentionClaim(c).ok).toBe(true);
    expect(downloadRetentionPct(c)).toBe(25);
    const bad = good(); bad.retention_count = 2;
    expect(downloadRetentionPct(bad)).toBeNull();
    expect(downloadRetentionPct(null)).toBeNull();
  });
});
