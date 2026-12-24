import { describe, expect, it } from "vitest";
import {
  currentColdTierClaim,
  coldTierLayout,
  coldTierSummary,
  planCockpitColdTier,
  validateColdTierClaim,
} from "../../src/lib/cockpit-cold-tier-core";

const good = () => structuredClone(currentColdTierClaim());

describe("cockpit-cold-tier-core strict validation", () => {
  it("current claim passes, layout and summary labelled not-opened", () => {
    expect(validateColdTierClaim(good()).ok).toBe(true);
    expect(coldTierLayout(good())).toEqual(
      [["cold-overview"], ["cold-copies"], ["cold-restore"]]);
    expect(coldTierSummary(good())).toContain("冷仓总览");
    expect(coldTierSummary(good())).toContain("暂无冷仓恢复");
    expect(coldTierSummary(good())).toContain("冷仓未开通");
    expect(coldTierSummary(good())).toContain("R2加密冷仓至多两份");
    expect(coldTierSummary(good())).toContain("真建仓待点头");
    expect(coldTierSummary(good())).toContain("判定待补");
  });

  it("boundary counts/formats/scopes/columns pass", () => {
    for (const format of ["manual", "scheduled", "archive-triggered", "full"]) {
      const c = good(); c.cold_mode = format;
      expect(validateColdTierClaim(c).ok).toBe(true);
    }
    for (const scope of ["brain", "user-data", "team", "system"]) {
      const c = good(); c.cold_scope = scope;
      expect(validateColdTierClaim(c).ok).toBe(true);
    }
    const c = good();
    c.copy_count = 99999;
    c.completed_count = 99999;
    c.pending_count = 0;
    c.file_count = 99999;
    c.max_cold_mb = 1024;
    c.cold_retention_days = 3650;
    c.cold_copy_count = 2;
    c.columns = 2;
    c.sections[0].badge_count = 999;
    expect(validateColdTierClaim(c).ok).toBe(true);
    expect(coldTierLayout(c)).toEqual(
      [["cold-overview", "cold-copies"], ["cold-restore"]]);
    expect(coldTierSummary(c)).toContain("示例冷仓恢复 99999");
    const lo = good();
    lo.max_cold_mb = 1;
    lo.cold_retention_days = 1;
    expect(validateColdTierClaim(lo).ok).toBe(true);
  });

  it("out-of-range / non-integer / non-finite numbers rejected", () => {
    for (const bad of [-1, 100000, 1.5, "10", true, null,
      Number.NaN, Number.POSITIVE_INFINITY]) {
      const c = good(); c.copy_count = bad as never;
      expect(validateColdTierClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 1025, 2.5, "100", false]) {
      const c = good(); c.max_cold_mb = bad as never;
      expect(validateColdTierClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 3651, 1.5, "365", false]) {
      const c = good(); c.cold_retention_days = bad as never;
      expect(validateColdTierClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 3, 1.5, "1", null]) {
      const c = good(); c.columns = bad as never;
      expect(validateColdTierClaim(c).ok).toBe(false);
    }
    const format = good(); format.cold_mode = "Markdown";
    expect(validateColdTierClaim(format).ok).toBe(false);
    const scope = good(); scope.cold_scope = "Knowledge";
    expect(validateColdTierClaim(scope).ok).toBe(false);
  });

  it("non-boolean switches, locked active and open start rejected", () => {
    for (const k of ["enabled", "example_data", "show_example_label",
      "integrity_check_required", "encryption_required", "official_bite_required",
      "cold_tier_opened", "activate_available"] as const) {
      const c = good(); c[k] = 1 as never;
      expect(validateColdTierClaim(c).ok).toBe(false);
    }
    const locked = good();
    locked.active_section = "start-cold-tier";
    expect(validateColdTierClaim(locked).defects)
      .toContain("active-section-locked");
    const open = good();
    open.sections[3].locked = false;
    expect(validateColdTierClaim(open).defects)
      .toContain("start-cold-tier-not-locked");
    const unknown = good();
    unknown.active_section = "Cold-Overview";
    expect(validateColdTierClaim(unknown).ok).toBe(false);
    const history = good();
    history.active_section = "cold-restore";
    expect(validateColdTierClaim(history).ok).toBe(true);
  });

  it("example/labels/opened/judgment pinned, counts reconcile", () => {
    const real = good(); real.data_source = "real-brain";
    expect(validateColdTierClaim(real).defects)
      .toContain("data-source-not-example");
    const hidden = good(); hidden.show_example_label = false;
    expect(validateColdTierClaim(hidden).defects)
      .toContain("example-label-hidden");
    const noLabels = good(); noLabels.integrity_check_required = false;
    expect(validateColdTierClaim(noLabels).defects)
      .toContain("integrity-check-not-required");
    const noConfirm = good(); noConfirm.confirmation_required = false;
    expect(validateColdTierClaim(noConfirm).defects)
      .toContain("confirmation-not-required");
    const noEnc = good(); noEnc.encryption_required = false;
    expect(validateColdTierClaim(noEnc).defects)
      .toContain("encryption-not-required");
    const noBite = good(); noBite.official_bite_required = false;
    expect(validateColdTierClaim(noBite).defects)
      .toContain("official-bite-not-required");
    const judged = good(); judged.judgment = "pass";
    expect(validateColdTierClaim(judged).defects)
      .toContain("judgment-not-pending");
    const opened = good(); opened.cold_tier_opened = true;
    expect(validateColdTierClaim(opened).defects)
      .toContain("cold-tier-claimed-opened");
    const upload = good(); upload.activate_available = true;
    expect(validateColdTierClaim(upload).defects)
      .toContain("activate-claimed-available");
    const mismatch = good();
    mismatch.copy_count = 10;
    mismatch.completed_count = 3;
    mismatch.pending_count = 3;
    mismatch.file_count = 3;
    expect(validateColdTierClaim(mismatch).defects)
      .toContain("completed-plus-pending-mismatch");
    const excessFiles = good();
    excessFiles.copy_count = 1; excessFiles.pending_count = 1;
    excessFiles.file_count = 1;
    expect(validateColdTierClaim(excessFiles).defects)
      .toContain("files-exceed-completed");
    const noFiles = good();
    noFiles.copy_count = 2; noFiles.completed_count = 2;
    expect(validateColdTierClaim(noFiles).defects)
      .toContain("completed-without-files");
    const off = good();
    off.enabled = false;
    off.copy_count = 1; off.pending_count = 1;
    expect(validateColdTierClaim(off).ok).toBe(false);
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    for (const [k, v] of [["facade_ready", true], ["accepted", true],
      ["purchasable", true], ["price", 0], ["price", 9.9]] as const) {
      const c = good(); c[k] = v as never;
      expect(validateColdTierClaim(c).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys rejected", () => {
    const missing = good() as unknown as Record<string, unknown>;
    delete missing.copy_count;
    expect(validateColdTierClaim(missing).ok).toBe(false);
    const extra = { ...good(), extra_key: 1 };
    expect(validateColdTierClaim(extra).ok).toBe(false);
    const homo = { ...good(), ["аccepted"]: false };
    expect(validateColdTierClaim(homo).ok).toBe(false);
    const homoT = { ...good(), ["snapshoт_count"]: 0 };
    expect(validateColdTierClaim(homoT).ok).toBe(false);
    const homoD = { ...good(), ["ԁownload_available"]: false };
    expect(validateColdTierClaim(homoD).ok).toBe(false);
    const zw = { ...good(), ["copy_count​"]: 0 };
    expect(validateColdTierClaim(zw).ok).toBe(false);
    const fw = { ...good(), ["ｓnapshot_count"]: 0 };
    expect(validateColdTierClaim(fw).ok).toBe(false);
    const sym = { ...good(), [Symbol("x")]: 1 };
    expect(validateColdTierClaim(sym).ok).toBe(false);
    const entryBad = good();
    (entryBad.sections[0] as unknown as Record<string, unknown>)["lоcked"] = false;
    expect(validateColdTierClaim(entryBad).ok).toBe(false);
  });

  it("section order/labels/count pinned", () => {
    const swapped = good();
    [swapped.sections[0], swapped.sections[1]] =
      [swapped.sections[1], swapped.sections[0]];
    expect(validateColdTierClaim(swapped).ok).toBe(false);
    const relabel = good();
    relabel.sections[2].label_zh = "记录";
    expect(validateColdTierClaim(relabel).ok).toBe(false);
    const short = good();
    short.sections = short.sections.slice(0, 3);
    expect(validateColdTierClaim(short).ok).toBe(false);
  });

  it("non-object fail-closed, disabled empty layout/summary", () => {
    for (const bad of [null, 42, "x", [], true]) {
      expect(validateColdTierClaim(bad).ok).toBe(false);
    }
    const off = good(); off.enabled = false;
    expect(validateColdTierClaim(off).ok).toBe(true);
    expect(coldTierLayout(off)).toEqual([]);
    expect(coldTierSummary(off)).toBe("");
    expect(coldTierLayout(null)).toEqual([]);
    expect(coldTierSummary("x")).toBe("");
  });

  it("plan strict opts, pending recomputed, reducedMotion", () => {
    const p = planCockpitColdTier({
      copyCount: 25, completedCount: 10, fileCount: 10,
      coldMode: "archive-triggered", coldScope: "user-data", coldRetentionDays: 900, columns: 2,
    });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.claim.pending_count).toBe(15);
      expect(p.summary_zh).toContain("待处理 15");
      expect(p.summary_zh).toContain("冷仓未开通");
      expect(p.price).toBeNull();
      expect(p.purchasable).toBe(false);
    }
    expect(planCockpitColdTier(
      { copyCount: 2, completedCount: 5, fileCount: 5 }).ok)
      .toBe(false);
    expect(planCockpitColdTier(
      { copyCount: 5, completedCount: 5 }).ok).toBe(false);
    expect(planCockpitColdTier(
      { copyCount: 5, fileCount: 1 }).ok).toBe(false);
    expect(planCockpitColdTier(
      { bogus: 1 } as never).ok).toBe(false);
    expect(planCockpitColdTier(
      { reducedMotion: 1 } as never).ok).toBe(false);
    const still = planCockpitColdTier(
      { copyCount: 10, completedCount: 10, fileCount: 10,
        reducedMotion: true });
    expect(still.ok).toBe(true);
    if (still.ok) {
      expect(still.layout).toEqual([]);
      expect(still.claim.copy_count).toBe(0);
      expect(still.claim.file_count).toBe(0);
    }
  });
  it("lifecycle pins: source retained, cold copies<=2, 30d recovery", () => {
    for (const k of ["immutable_purchased", "delete_source_after_archive"] as const) {
      const c = good(); c[k] = true;
      expect(validateColdTierClaim(c).ok).toBe(false);
    }
    for (const k of ["source_retained", "export_offered",
      "configurable", "encryption_required"] as const) {
      const c = good(); c[k] = false;
      expect(validateColdTierClaim(c).ok).toBe(false);
    }
    const excess = good(); excess.cold_copy_count = 3;
    expect(validateColdTierClaim(excess).ok).toBe(false);
    const noCompleted = good(); noCompleted.cold_copy_count = 1;
    expect(validateColdTierClaim(noCompleted).defects)
      .toContain("cold-copies-without-completed");
    const rec = good(); rec.recovery_window_days = 29;
    expect(validateColdTierClaim(rec).ok).toBe(false);
    const tg = good(); tg.storage_provider = "telegram";
    expect(validateColdTierClaim(tg).defects)
      .toContain("storage-provider-not-cloudflare-r2");
    const gh = good(); gh.storage_provider = "github";
    expect(validateColdTierClaim(gh).ok).toBe(false);
    const wh = good(); wh.warehouse_created = true;
    expect(validateColdTierClaim(wh).defects)
      .toContain("warehouse-claimed-created");
    const nod = good(); nod.real_creation_requires_james_nod = false;
    expect(validateColdTierClaim(nod).defects)
      .toContain("real-creation-nod-not-pinned");
    expect(planCockpitColdTier(
      { copyCount: 2, completedCount: 2, fileCount: 2, coldCopyCount: 2 }).ok).toBe(true);
    expect(planCockpitColdTier(
      { coldCopyCount: 1 }).ok).toBe(false);
  });
});
