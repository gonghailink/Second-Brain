import { describe, expect, it } from "vitest";
import {
  currentDownloadAnchorClaim,
  downloadAnchorLayout,
  downloadAnchorPct,
  downloadAnchorSummary,
  planCockpitDownloadAnchor,
  validateDownloadAnchorClaim,
} from "../../src/lib/cockpit-download-anchor-core";

const good = () => structuredClone(currentDownloadAnchorClaim());

describe("cockpit-download-anchor-core strict validation", () => {
  it("current claim passes, layout and summary labelled not-opened", () => {
    expect(validateDownloadAnchorClaim(good()).ok).toBe(true);
    expect(downloadAnchorLayout(good())).toEqual(
      [["anchor-overview"], ["anchor-details"], ["anchor-check"]]);
    expect(downloadAnchorSummary(good())).toContain("锚点总览");
    expect(downloadAnchorSummary(good())).toContain("暂无锚点记录");
    expect(downloadAnchorSummary(good())).toContain("下载锚点未开通");
    expect(downloadAnchorSummary(good())).toContain("R2加密冷仓至多两份");
    expect(downloadAnchorSummary(good())).toContain("真建仓待点头");
    expect(downloadAnchorSummary(good())).toContain("判定待补");
    expect(downloadAnchorSummary(good())).toContain("锚点须钉死不可移不许移锚忽略放行");
    expect(downloadAnchorSummary(good())).toContain("不自动建锚不永久删除");
    expect(downloadAnchorSummary(good())).toContain("锚点不匹配须阻断");
    expect(downloadAnchorSummary(good())).toContain("锚点须带哈希核对");
    expect(downloadAnchorSummary(good())).toContain("锚点不可篡改");
    expect(downloadAnchorSummary(good())).toContain("锚点须钉死");
    expect(downloadAnchorSummary(good())).toContain("锚点须重算比对");
  });

  it("boundary counts/formats/scopes/columns pass", () => {
    for (const format of ["manual", "scheduled", "point-in-time", "full"]) {
      const c = good(); c.anchor_mode = format;
      expect(validateDownloadAnchorClaim(c).ok).toBe(true);
    }
    for (const scope of ["brain", "user-data", "team", "system"]) {
      const c = good(); c.anchor_scope = scope;
      expect(validateDownloadAnchorClaim(c).ok).toBe(true);
    }
    const c = good();
    c.anchor_count = 99999;
    c.anchored_count = 99999;
    c.pending_count = 0;
    c.file_count = 99999;
    c.max_anchor_mb = 1024;
    c.snapshot_retention_days = 3650;
    c.anchor_copy_count = 2;
    c.columns = 2;
    c.sections[0].badge_count = 999;
    expect(validateDownloadAnchorClaim(c).ok).toBe(true);
    expect(downloadAnchorLayout(c)).toEqual(
      [["anchor-overview", "anchor-details"], ["anchor-check"]]);
    expect(downloadAnchorSummary(c)).toContain("示例锚点记录 99999");
    const lo = good();
    lo.max_anchor_mb = 1;
    lo.snapshot_retention_days = 1;
    expect(validateDownloadAnchorClaim(lo).ok).toBe(true);
  });

  it("out-of-range / non-integer / non-finite numbers rejected", () => {
    for (const bad of [-1, 100000, 1.5, "10", true, null,
      Number.NaN, Number.POSITIVE_INFINITY]) {
      const c = good(); c.anchor_count = bad as never;
      expect(validateDownloadAnchorClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 1025, 2.5, "100", false]) {
      const c = good(); c.max_anchor_mb = bad as never;
      expect(validateDownloadAnchorClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 3651, 1.5, "365", false]) {
      const c = good(); c.snapshot_retention_days = bad as never;
      expect(validateDownloadAnchorClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 3, 1.5, "1", null]) {
      const c = good(); c.columns = bad as never;
      expect(validateDownloadAnchorClaim(c).ok).toBe(false);
    }
    const format = good(); format.anchor_mode = "Markdown";
    expect(validateDownloadAnchorClaim(format).ok).toBe(false);
    const scope = good(); scope.anchor_scope = "Knowledge";
    expect(validateDownloadAnchorClaim(scope).ok).toBe(false);
  });

  it("non-boolean switches, locked active and open anchor rejected", () => {
    for (const k of ["enabled", "example_data", "show_example_label",
      "integrity_check_required", "encryption_required", "official_bite_required",
      "anchor_opened", "anchor_available"] as const) {
      const c = good(); c[k] = 1 as never;
      expect(validateDownloadAnchorClaim(c).ok).toBe(false);
    }
    const locked = good();
    locked.active_section = "anchor-view";
    expect(validateDownloadAnchorClaim(locked).defects)
      .toContain("active-section-locked");
    const open = good();
    open.sections[3].locked = false;
    expect(validateDownloadAnchorClaim(open).defects)
      .toContain("anchor-view-not-locked");
    const unknown = good();
    unknown.active_section = "Cold-Overview";
    expect(validateDownloadAnchorClaim(unknown).ok).toBe(false);
    const history = good();
    history.active_section = "anchor-check";
    expect(validateDownloadAnchorClaim(history).ok).toBe(true);
  });

  it("example/labels/opened/judgment pinned, counts reconcile", () => {
    const real = good(); real.data_source = "real-brain";
    expect(validateDownloadAnchorClaim(real).defects)
      .toContain("data-source-not-example");
    const hidden = good(); hidden.show_example_label = false;
    expect(validateDownloadAnchorClaim(hidden).defects)
      .toContain("example-label-hidden");
    const noLabels = good(); noLabels.integrity_check_required = false;
    expect(validateDownloadAnchorClaim(noLabels).defects)
      .toContain("anchor-check-not-required");
    const noConfirm = good(); noConfirm.confirmation_required = false;
    expect(validateDownloadAnchorClaim(noConfirm).defects)
      .toContain("confirmation-not-required");
    const noEnc = good(); noEnc.encryption_required = false;
    const keyStored = good(); keyStored.anchor_pinned_required = false;
    expect(validateDownloadAnchorClaim(keyStored).defects).toContain("anchor-not-pinned");
    const mismatchBlocks = good(); mismatchBlocks.anchor_mismatch_blocks_required = false;
    expect(validateDownloadAnchorClaim(mismatchBlocks).defects).toContain("anchor-mismatch-not-blocking");
    const plain = good(); plain.auto_anchor_opened = true;
    expect(validateDownloadAnchorClaim(plain).defects).toContain("auto-anchor-opened");
    const sampling = good(); sampling.anchor_move_ignored_opened = true;
    expect(validateDownloadAnchorClaim(sampling).defects).toContain("anchor-move-ignored-opened");
    const noAnchor = good(); noAnchor.anchor_hash_required = false;
    expect(validateDownloadAnchorClaim(noAnchor).defects).toContain("anchor-hash-not-required");
    const noPrev = good(); noPrev.anchor_recompute_required = false;
    expect(validateDownloadAnchorClaim(noPrev).defects).toContain("anchor-recompute-not-required");
    const mutable = good(); mutable.anchor_immutable_required = false;
    expect(validateDownloadAnchorClaim(mutable).defects).toContain("anchor-not-immutable");
    expect(validateDownloadAnchorClaim(noEnc).defects)
      .toContain("encryption-not-required");
    const noBite = good(); noBite.official_bite_required = false;
    expect(validateDownloadAnchorClaim(noBite).defects)
      .toContain("official-bite-not-required");
    const judged = good(); judged.judgment = "pass";
    expect(validateDownloadAnchorClaim(judged).defects)
      .toContain("judgment-not-pending");
    const opened = good(); opened.anchor_opened = true;
    expect(validateDownloadAnchorClaim(opened).defects)
      .toContain("anchor-claimed-opened");
    const upload = good(); upload.anchor_available = true;
    expect(validateDownloadAnchorClaim(upload).defects)
      .toContain("anchor-claimed-available");
    const mismatch = good();
    mismatch.anchor_count = 10;
    mismatch.anchored_count = 3;
    mismatch.pending_count = 3;
    mismatch.file_count = 3;
    expect(validateDownloadAnchorClaim(mismatch).defects)
      .toContain("anchored-plus-pending-mismatch");
    const excessFiles = good();
    excessFiles.anchor_count = 1; excessFiles.pending_count = 1;
    excessFiles.file_count = 1;
    expect(validateDownloadAnchorClaim(excessFiles).defects)
      .toContain("files-exceed-anchored");
    const noFiles = good();
    noFiles.anchor_count = 2; noFiles.anchored_count = 2;
    expect(validateDownloadAnchorClaim(noFiles).defects)
      .toContain("anchored-without-files");
    const off = good();
    off.enabled = false;
    off.anchor_count = 1; off.pending_count = 1;
    expect(validateDownloadAnchorClaim(off).ok).toBe(false);
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    for (const [k, v] of [["facade_ready", true], ["accepted", true],
      ["purchasable", true], ["price", 0], ["price", 9.9]] as const) {
      const c = good(); c[k] = v as never;
      expect(validateDownloadAnchorClaim(c).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys rejected", () => {
    const missing = good() as unknown as Record<string, unknown>;
    delete missing.anchor_count;
    expect(validateDownloadAnchorClaim(missing).ok).toBe(false);
    const extra = { ...good(), extra_key: 1 };
    expect(validateDownloadAnchorClaim(extra).ok).toBe(false);
    const homo = { ...good(), ["аccepted"]: false };
    expect(validateDownloadAnchorClaim(homo).ok).toBe(false);
    const homoT = { ...good(), ["confіrm_count"]: 0 };
    expect(validateDownloadAnchorClaim(homoT).ok).toBe(false);
    const homoD = { ...good(), ["ԁownload_anchor_opened"]: false };
    expect(validateDownloadAnchorClaim(homoD).ok).toBe(false);
    const zw = { ...good(), ["anchor_count​"]: 0 };
    expect(validateDownloadAnchorClaim(zw).ok).toBe(false);
    const fw = { ...good(), ["ｓnapshot_count"]: 0 };
    expect(validateDownloadAnchorClaim(fw).ok).toBe(false);
    const sym = { ...good(), [Symbol("x")]: 1 };
    expect(validateDownloadAnchorClaim(sym).ok).toBe(false);
    const entryBad = good();
    (entryBad.sections[0] as unknown as Record<string, unknown>)["lоcked"] = false;
    expect(validateDownloadAnchorClaim(entryBad).ok).toBe(false);
  });

  it("section order/labels/count pinned", () => {
    const swapped = good();
    [swapped.sections[0], swapped.sections[1]] =
      [swapped.sections[1], swapped.sections[0]];
    expect(validateDownloadAnchorClaim(swapped).ok).toBe(false);
    const relabel = good();
    relabel.sections[2].label_zh = "记录";
    expect(validateDownloadAnchorClaim(relabel).ok).toBe(false);
    const short = good();
    short.sections = short.sections.slice(0, 3);
    expect(validateDownloadAnchorClaim(short).ok).toBe(false);
  });

  it("non-object fail-closed, disabled empty layout/summary", () => {
    for (const bad of [null, 42, "x", [], true]) {
      expect(validateDownloadAnchorClaim(bad).ok).toBe(false);
    }
    const off = good(); off.enabled = false;
    expect(validateDownloadAnchorClaim(off).ok).toBe(true);
    expect(downloadAnchorLayout(off)).toEqual([]);
    expect(downloadAnchorSummary(off)).toBe("");
    expect(downloadAnchorLayout(null)).toEqual([]);
    expect(downloadAnchorSummary("x")).toBe("");
  });

  it("plan strict opts, pending recomputed, reducedMotion", () => {
    const p = planCockpitDownloadAnchor({
      anchorCount: 25, anchoredCount: 10, fileCount: 10,
      anchorMode: "point-in-time", anchorScope: "user-data", snapshotRetentionDays: 900, columns: 2,
    });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.claim.pending_count).toBe(15);
      expect(p.summary_zh).toContain("待处理 15");
      expect(p.summary_zh).toContain("下载锚点未开通");
      expect(p.price).toBeNull();
      expect(p.purchasable).toBe(false);
    }
    expect(planCockpitDownloadAnchor(
      { anchorCount: 2, anchoredCount: 5, fileCount: 5 }).ok)
      .toBe(false);
    expect(planCockpitDownloadAnchor(
      { anchorCount: 5, anchoredCount: 5 }).ok).toBe(false);
    expect(planCockpitDownloadAnchor(
      { anchorCount: 5, fileCount: 1 }).ok).toBe(false);
    expect(planCockpitDownloadAnchor(
      { bogus: 1 } as never).ok).toBe(false);
    expect(planCockpitDownloadAnchor(
      { reducedMotion: 1 } as never).ok).toBe(false);
    const still = planCockpitDownloadAnchor(
      { anchorCount: 10, anchoredCount: 10, fileCount: 10,
        reducedMotion: true });
    expect(still.ok).toBe(true);
    if (still.ok) {
      expect(still.layout).toEqual([]);
      expect(still.claim.anchor_count).toBe(0);
      expect(still.claim.file_count).toBe(0);
    }
  });
  it("lifecycle pins: source checked, point copies<=2, no future point, 30d recovery", () => {
    for (const k of ["immutable_purchased", "delete_source_after_anchor", "overwrite_existing"] as const) {
      const c = good(); c[k] = true;
      expect(validateDownloadAnchorClaim(c).ok).toBe(false);
    }
    for (const k of ["source_retained", "export_offered",
      "configurable", "encryption_required", "anchor_pinned_required", "anchor_mismatch_blocks_required", "anchor_hash_required", "anchor_recompute_required", "anchor_immutable_required"] as const) {
      const c = good(); c[k] = false;
      expect(validateDownloadAnchorClaim(c).ok).toBe(false);
    }
    const excess = good(); excess.anchor_copy_count = 3;
    expect(validateDownloadAnchorClaim(excess).ok).toBe(false);
    const noChecksumed = good(); noChecksumed.anchor_copy_count = 1;
    expect(validateDownloadAnchorClaim(noChecksumed).defects)
      .toContain("anchor-copy-without-anchored");
    const rec = good(); rec.recovery_window_days = 29;
    expect(validateDownloadAnchorClaim(rec).ok).toBe(false);
    const tg = good(); tg.storage_provider = "telegram";
    expect(validateDownloadAnchorClaim(tg).defects)
      .toContain("storage-provider-not-cloudflare-r2");
    const gh = good(); gh.storage_provider = "github";
    expect(validateDownloadAnchorClaim(gh).ok).toBe(false);
    const wh = good(); wh.warehouse_created = true;
    expect(validateDownloadAnchorClaim(wh).defects)
      .toContain("warehouse-claimed-created");
    const nod = good(); nod.real_creation_requires_james_nod = false;
    expect(validateDownloadAnchorClaim(nod).defects)
      .toContain("real-creation-nod-not-pinned");
    expect(planCockpitDownloadAnchor(
      { anchorCount: 2, anchoredCount: 2, fileCount: 2, anchorCopyCount: 2 }).ok).toBe(true);
    expect(planCockpitDownloadAnchor(
      { anchorCopyCount: 3 }).ok).toBe(false);
    const future = good(); future.future_point_allowed = true;
    expect(validateDownloadAnchorClaim(future).defects)
      .toContain("future-point-claimed-allowed");
    const noPoint = good(); noPoint.point_in_time_required = false;
    expect(validateDownloadAnchorClaim(noPoint).defects)
      .toContain("point-in-time-not-required");
    const old = good(); old.anchor_age_days = 366;
    expect(validateDownloadAnchorClaim(old).defects)
      .toContain("point-older-than-retention");
    const neg = good(); neg.anchor_age_days = -1;
    expect(validateDownloadAnchorClaim(neg).ok).toBe(false);
    expect(planCockpitDownloadAnchor({ anchorAgeDays: 30 }).ok).toBe(true);
    expect(planCockpitDownloadAnchor({ anchorAgeDays: 9999 }).ok).toBe(false);
  });

  it("anchor pct: null without records, exact percent otherwise", () => {
    expect(downloadAnchorPct(good())).toBeNull();
    const c = good();
    c.anchor_count = 4; c.anchored_count = 1; c.pending_count = 3;
    c.file_count = 1;
    expect(validateDownloadAnchorClaim(c).ok).toBe(true);
    expect(downloadAnchorPct(c)).toBe(25);
    const bad = good(); bad.anchor_count = 2;
    expect(downloadAnchorPct(bad)).toBeNull();
    expect(downloadAnchorPct(null)).toBeNull();
  });
});
