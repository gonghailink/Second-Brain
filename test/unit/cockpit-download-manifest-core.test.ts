import { describe, expect, it } from "vitest";
import {
  currentDownloadManifestClaim,
  downloadManifestLayout,
  downloadManifestPct,
  downloadManifestSummary,
  planCockpitDownloadManifest,
  validateDownloadManifestClaim,
} from "../../src/lib/cockpit-download-manifest-core";

const good = () => structuredClone(currentDownloadManifestClaim());

describe("cockpit-download-manifest-core strict validation", () => {
  it("current claim passes, layout and summary labelled not-opened", () => {
    expect(validateDownloadManifestClaim(good()).ok).toBe(true);
    expect(downloadManifestLayout(good())).toEqual(
      [["manifest-overview"], ["manifest-details"], ["manifest-check"]]);
    expect(downloadManifestSummary(good())).toContain("清单总览");
    expect(downloadManifestSummary(good())).toContain("暂无清单记录");
    expect(downloadManifestSummary(good())).toContain("下载清单未开通");
    expect(downloadManifestSummary(good())).toContain("R2加密冷仓至多两份");
    expect(downloadManifestSummary(good())).toContain("真建仓待点头");
    expect(downloadManifestSummary(good())).toContain("判定待补");
    expect(downloadManifestSummary(good())).toContain("清单须带哈希核对");
    expect(downloadManifestSummary(good())).toContain("不自动生成清单不永久删除");
  });

  it("boundary counts/formats/scopes/columns pass", () => {
    for (const format of ["manual", "scheduled", "point-in-time", "full"]) {
      const c = good(); c.manifest_mode = format;
      expect(validateDownloadManifestClaim(c).ok).toBe(true);
    }
    for (const scope of ["brain", "user-data", "team", "system"]) {
      const c = good(); c.manifest_scope = scope;
      expect(validateDownloadManifestClaim(c).ok).toBe(true);
    }
    const c = good();
    c.manifest_count = 99999;
    c.listed_count = 99999;
    c.pending_count = 0;
    c.file_count = 99999;
    c.max_manifest_mb = 1024;
    c.snapshot_retention_days = 3650;
    c.manifest_copy_count = 2;
    c.columns = 2;
    c.sections[0].badge_count = 999;
    expect(validateDownloadManifestClaim(c).ok).toBe(true);
    expect(downloadManifestLayout(c)).toEqual(
      [["manifest-overview", "manifest-details"], ["manifest-check"]]);
    expect(downloadManifestSummary(c)).toContain("示例清单记录 99999");
    const lo = good();
    lo.max_manifest_mb = 1;
    lo.snapshot_retention_days = 1;
    expect(validateDownloadManifestClaim(lo).ok).toBe(true);
  });

  it("out-of-range / non-integer / non-finite numbers rejected", () => {
    for (const bad of [-1, 100000, 1.5, "10", true, null,
      Number.NaN, Number.POSITIVE_INFINITY]) {
      const c = good(); c.manifest_count = bad as never;
      expect(validateDownloadManifestClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 1025, 2.5, "100", false]) {
      const c = good(); c.max_manifest_mb = bad as never;
      expect(validateDownloadManifestClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 3651, 1.5, "365", false]) {
      const c = good(); c.snapshot_retention_days = bad as never;
      expect(validateDownloadManifestClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 3, 1.5, "1", null]) {
      const c = good(); c.columns = bad as never;
      expect(validateDownloadManifestClaim(c).ok).toBe(false);
    }
    const format = good(); format.manifest_mode = "Markdown";
    expect(validateDownloadManifestClaim(format).ok).toBe(false);
    const scope = good(); scope.manifest_scope = "Knowledge";
    expect(validateDownloadManifestClaim(scope).ok).toBe(false);
  });

  it("non-boolean switches, locked active and open manifest rejected", () => {
    for (const k of ["enabled", "example_data", "show_example_label",
      "integrity_check_required", "encryption_required", "official_bite_required",
      "manifest_opened", "manifest_available"] as const) {
      const c = good(); c[k] = 1 as never;
      expect(validateDownloadManifestClaim(c).ok).toBe(false);
    }
    const locked = good();
    locked.active_section = "manifest-view";
    expect(validateDownloadManifestClaim(locked).defects)
      .toContain("active-section-locked");
    const open = good();
    open.sections[3].locked = false;
    expect(validateDownloadManifestClaim(open).defects)
      .toContain("manifest-view-not-locked");
    const unknown = good();
    unknown.active_section = "Cold-Overview";
    expect(validateDownloadManifestClaim(unknown).ok).toBe(false);
    const history = good();
    history.active_section = "manifest-check";
    expect(validateDownloadManifestClaim(history).ok).toBe(true);
  });

  it("example/labels/opened/judgment pinned, counts reconcile", () => {
    const real = good(); real.data_source = "real-brain";
    expect(validateDownloadManifestClaim(real).defects)
      .toContain("data-source-not-example");
    const hidden = good(); hidden.show_example_label = false;
    expect(validateDownloadManifestClaim(hidden).defects)
      .toContain("example-label-hidden");
    const noLabels = good(); noLabels.integrity_check_required = false;
    expect(validateDownloadManifestClaim(noLabels).defects)
      .toContain("integrity-check-not-required");
    const noConfirm = good(); noConfirm.confirmation_required = false;
    expect(validateDownloadManifestClaim(noConfirm).defects)
      .toContain("confirmation-not-required");
    const noEnc = good(); noEnc.encryption_required = false;
    const keyStored = good(); keyStored.manifest_hash_required = false;
    expect(validateDownloadManifestClaim(keyStored).defects).toContain("manifest-hash-not-required");
    const plain = good(); plain.auto_manifest_opened = true;
    expect(validateDownloadManifestClaim(plain).defects).toContain("auto-manifest-opened");
    expect(validateDownloadManifestClaim(noEnc).defects)
      .toContain("encryption-not-required");
    const noBite = good(); noBite.official_bite_required = false;
    expect(validateDownloadManifestClaim(noBite).defects)
      .toContain("official-bite-not-required");
    const judged = good(); judged.judgment = "pass";
    expect(validateDownloadManifestClaim(judged).defects)
      .toContain("judgment-not-pending");
    const opened = good(); opened.manifest_opened = true;
    expect(validateDownloadManifestClaim(opened).defects)
      .toContain("manifest-claimed-opened");
    const upload = good(); upload.manifest_available = true;
    expect(validateDownloadManifestClaim(upload).defects)
      .toContain("manifest-claimed-available");
    const mismatch = good();
    mismatch.manifest_count = 10;
    mismatch.listed_count = 3;
    mismatch.pending_count = 3;
    mismatch.file_count = 3;
    expect(validateDownloadManifestClaim(mismatch).defects)
      .toContain("listed-plus-pending-mismatch");
    const excessFiles = good();
    excessFiles.manifest_count = 1; excessFiles.pending_count = 1;
    excessFiles.file_count = 1;
    expect(validateDownloadManifestClaim(excessFiles).defects)
      .toContain("files-exceed-listed");
    const noFiles = good();
    noFiles.manifest_count = 2; noFiles.listed_count = 2;
    expect(validateDownloadManifestClaim(noFiles).defects)
      .toContain("listed-without-files");
    const off = good();
    off.enabled = false;
    off.manifest_count = 1; off.pending_count = 1;
    expect(validateDownloadManifestClaim(off).ok).toBe(false);
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    for (const [k, v] of [["facade_ready", true], ["accepted", true],
      ["purchasable", true], ["price", 0], ["price", 9.9]] as const) {
      const c = good(); c[k] = v as never;
      expect(validateDownloadManifestClaim(c).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys rejected", () => {
    const missing = good() as unknown as Record<string, unknown>;
    delete missing.manifest_count;
    expect(validateDownloadManifestClaim(missing).ok).toBe(false);
    const extra = { ...good(), extra_key: 1 };
    expect(validateDownloadManifestClaim(extra).ok).toBe(false);
    const homo = { ...good(), ["аccepted"]: false };
    expect(validateDownloadManifestClaim(homo).ok).toBe(false);
    const homoT = { ...good(), ["confіrm_count"]: 0 };
    expect(validateDownloadManifestClaim(homoT).ok).toBe(false);
    const homoD = { ...good(), ["ԁownload_manifest_opened"]: false };
    expect(validateDownloadManifestClaim(homoD).ok).toBe(false);
    const zw = { ...good(), ["manifest_count​"]: 0 };
    expect(validateDownloadManifestClaim(zw).ok).toBe(false);
    const fw = { ...good(), ["ｓnapshot_count"]: 0 };
    expect(validateDownloadManifestClaim(fw).ok).toBe(false);
    const sym = { ...good(), [Symbol("x")]: 1 };
    expect(validateDownloadManifestClaim(sym).ok).toBe(false);
    const entryBad = good();
    (entryBad.sections[0] as unknown as Record<string, unknown>)["lоcked"] = false;
    expect(validateDownloadManifestClaim(entryBad).ok).toBe(false);
  });

  it("section order/labels/count pinned", () => {
    const swapped = good();
    [swapped.sections[0], swapped.sections[1]] =
      [swapped.sections[1], swapped.sections[0]];
    expect(validateDownloadManifestClaim(swapped).ok).toBe(false);
    const relabel = good();
    relabel.sections[2].label_zh = "记录";
    expect(validateDownloadManifestClaim(relabel).ok).toBe(false);
    const short = good();
    short.sections = short.sections.slice(0, 3);
    expect(validateDownloadManifestClaim(short).ok).toBe(false);
  });

  it("non-object fail-closed, disabled empty layout/summary", () => {
    for (const bad of [null, 42, "x", [], true]) {
      expect(validateDownloadManifestClaim(bad).ok).toBe(false);
    }
    const off = good(); off.enabled = false;
    expect(validateDownloadManifestClaim(off).ok).toBe(true);
    expect(downloadManifestLayout(off)).toEqual([]);
    expect(downloadManifestSummary(off)).toBe("");
    expect(downloadManifestLayout(null)).toEqual([]);
    expect(downloadManifestSummary("x")).toBe("");
  });

  it("plan strict opts, pending recomputed, reducedMotion", () => {
    const p = planCockpitDownloadManifest({
      manifestCount: 25, listedCount: 10, fileCount: 10,
      manifestMode: "point-in-time", manifestScope: "user-data", snapshotRetentionDays: 900, columns: 2,
    });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.claim.pending_count).toBe(15);
      expect(p.summary_zh).toContain("待处理 15");
      expect(p.summary_zh).toContain("下载清单未开通");
      expect(p.price).toBeNull();
      expect(p.purchasable).toBe(false);
    }
    expect(planCockpitDownloadManifest(
      { manifestCount: 2, listedCount: 5, fileCount: 5 }).ok)
      .toBe(false);
    expect(planCockpitDownloadManifest(
      { manifestCount: 5, listedCount: 5 }).ok).toBe(false);
    expect(planCockpitDownloadManifest(
      { manifestCount: 5, fileCount: 1 }).ok).toBe(false);
    expect(planCockpitDownloadManifest(
      { bogus: 1 } as never).ok).toBe(false);
    expect(planCockpitDownloadManifest(
      { reducedMotion: 1 } as never).ok).toBe(false);
    const still = planCockpitDownloadManifest(
      { manifestCount: 10, listedCount: 10, fileCount: 10,
        reducedMotion: true });
    expect(still.ok).toBe(true);
    if (still.ok) {
      expect(still.layout).toEqual([]);
      expect(still.claim.manifest_count).toBe(0);
      expect(still.claim.file_count).toBe(0);
    }
  });
  it("lifecycle pins: source listed, point copies<=2, no future point, 30d recovery", () => {
    for (const k of ["immutable_purchased", "delete_source_after_manifest", "overwrite_existing"] as const) {
      const c = good(); c[k] = true;
      expect(validateDownloadManifestClaim(c).ok).toBe(false);
    }
    for (const k of ["source_retained", "export_offered",
      "configurable", "encryption_required", "manifest_hash_required"] as const) {
      const c = good(); c[k] = false;
      expect(validateDownloadManifestClaim(c).ok).toBe(false);
    }
    const excess = good(); excess.manifest_copy_count = 3;
    expect(validateDownloadManifestClaim(excess).ok).toBe(false);
    const noManifested = good(); noManifested.manifest_copy_count = 1;
    expect(validateDownloadManifestClaim(noManifested).defects)
      .toContain("manifest-copy-without-listed");
    const rec = good(); rec.recovery_window_days = 29;
    expect(validateDownloadManifestClaim(rec).ok).toBe(false);
    const tg = good(); tg.storage_provider = "telegram";
    expect(validateDownloadManifestClaim(tg).defects)
      .toContain("storage-provider-not-cloudflare-r2");
    const gh = good(); gh.storage_provider = "github";
    expect(validateDownloadManifestClaim(gh).ok).toBe(false);
    const wh = good(); wh.warehouse_created = true;
    expect(validateDownloadManifestClaim(wh).defects)
      .toContain("warehouse-claimed-created");
    const nod = good(); nod.real_creation_requires_james_nod = false;
    expect(validateDownloadManifestClaim(nod).defects)
      .toContain("real-creation-nod-not-pinned");
    expect(planCockpitDownloadManifest(
      { manifestCount: 2, listedCount: 2, fileCount: 2, manifestCopyCount: 2 }).ok).toBe(true);
    expect(planCockpitDownloadManifest(
      { manifestCopyCount: 3 }).ok).toBe(false);
    const future = good(); future.future_point_allowed = true;
    expect(validateDownloadManifestClaim(future).defects)
      .toContain("future-point-claimed-allowed");
    const noPoint = good(); noPoint.point_in_time_required = false;
    expect(validateDownloadManifestClaim(noPoint).defects)
      .toContain("point-in-time-not-required");
    const old = good(); old.manifest_age_days = 366;
    expect(validateDownloadManifestClaim(old).defects)
      .toContain("point-older-than-retention");
    const neg = good(); neg.manifest_age_days = -1;
    expect(validateDownloadManifestClaim(neg).ok).toBe(false);
    expect(planCockpitDownloadManifest({ manifestAgeDays: 30 }).ok).toBe(true);
    expect(planCockpitDownloadManifest({ manifestAgeDays: 9999 }).ok).toBe(false);
  });

  it("manifest pct: null without records, exact percent otherwise", () => {
    expect(downloadManifestPct(good())).toBeNull();
    const c = good();
    c.manifest_count = 4; c.listed_count = 1; c.pending_count = 3;
    c.file_count = 1;
    expect(validateDownloadManifestClaim(c).ok).toBe(true);
    expect(downloadManifestPct(c)).toBe(25);
    const bad = good(); bad.manifest_count = 2;
    expect(downloadManifestPct(bad)).toBeNull();
    expect(downloadManifestPct(null)).toBeNull();
  });
});
