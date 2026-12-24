import { describe, expect, it } from "vitest";
import {
  currentDownloadLinkClaim,
  downloadLinkLayout,
  downloadLinkPct,
  downloadLinkSummary,
  planCockpitDownloadLink,
  validateDownloadLinkClaim,
} from "../../src/lib/cockpit-download-link-core";

const good = () => structuredClone(currentDownloadLinkClaim());

describe("cockpit-download-link-core strict validation", () => {
  it("current claim passes, layout and summary labelled not-opened", () => {
    expect(validateDownloadLinkClaim(good()).ok).toBe(true);
    expect(downloadLinkLayout(good())).toEqual(
      [["link-overview"], ["link-details"], ["link-check"]]);
    expect(downloadLinkSummary(good())).toContain("链环总览");
    expect(downloadLinkSummary(good())).toContain("暂无链环记录");
    expect(downloadLinkSummary(good())).toContain("下载链环未开通");
    expect(downloadLinkSummary(good())).toContain("R2加密冷仓至多两份");
    expect(downloadLinkSummary(good())).toContain("真建仓待点头");
    expect(downloadLinkSummary(good())).toContain("判定待补");
    expect(downloadLinkSummary(good())).toContain("链环须钉死不可移不许移链环忽略放行");
    expect(downloadLinkSummary(good())).toContain("不自动建链环不永久删除");
    expect(downloadLinkSummary(good())).toContain("链环不匹配须阻断");
    expect(downloadLinkSummary(good())).toContain("链环须带哈希核对");
    expect(downloadLinkSummary(good())).toContain("链环不可篡改");
    expect(downloadLinkSummary(good())).toContain("链环须引用前环哈希");
    expect(downloadLinkSummary(good())).toContain("链环序号须单调递增");
    expect(downloadLinkSummary(good())).toContain("链环分叉不许忽略放行");
    expect(downloadLinkSummary(good())).toContain("链环须引用前环哈希");
    expect(downloadLinkSummary(good())).toContain("链环序号须单调递增");
    expect(downloadLinkSummary(good())).toContain("链环缺口不许忽略放行");
    expect(downloadLinkSummary(good())).toContain("不许重排链环");
    expect(downloadLinkSummary(good())).toContain("链环须唯一不复用");
    expect(downloadLinkSummary(good())).toContain("链环须钉死");
    expect(downloadLinkSummary(good())).toContain("链环须重算比对");
  });

  it("boundary counts/formats/scopes/columns pass", () => {
    for (const format of ["manual", "scheduled", "point-in-time", "full"]) {
      const c = good(); c.link_mode = format;
      expect(validateDownloadLinkClaim(c).ok).toBe(true);
    }
    for (const scope of ["brain", "user-data", "team", "system"]) {
      const c = good(); c.link_scope = scope;
      expect(validateDownloadLinkClaim(c).ok).toBe(true);
    }
    const c = good();
    c.link_count = 99999;
    c.linked_count = 99999;
    c.pending_count = 0;
    c.file_count = 99999;
    c.max_link_mb = 1024;
    c.snapshot_retention_days = 3650;
    c.link_copy_count = 2;
    c.columns = 2;
    c.sections[0].badge_count = 999;
    expect(validateDownloadLinkClaim(c).ok).toBe(true);
    expect(downloadLinkLayout(c)).toEqual(
      [["link-overview", "link-details"], ["link-check"]]);
    expect(downloadLinkSummary(c)).toContain("示例链环记录 99999");
    const lo = good();
    lo.max_link_mb = 1;
    lo.snapshot_retention_days = 1;
    expect(validateDownloadLinkClaim(lo).ok).toBe(true);
  });

  it("out-of-range / non-integer / non-finite numbers rejected", () => {
    for (const bad of [-1, 100000, 1.5, "10", true, null,
      Number.NaN, Number.POSITIVE_INFINITY]) {
      const c = good(); c.link_count = bad as never;
      expect(validateDownloadLinkClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 1025, 2.5, "100", false]) {
      const c = good(); c.max_link_mb = bad as never;
      expect(validateDownloadLinkClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 3651, 1.5, "365", false]) {
      const c = good(); c.snapshot_retention_days = bad as never;
      expect(validateDownloadLinkClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 3, 1.5, "1", null]) {
      const c = good(); c.columns = bad as never;
      expect(validateDownloadLinkClaim(c).ok).toBe(false);
    }
    const format = good(); format.link_mode = "Markdown";
    expect(validateDownloadLinkClaim(format).ok).toBe(false);
    const scope = good(); scope.link_scope = "Knowledge";
    expect(validateDownloadLinkClaim(scope).ok).toBe(false);
  });

  it("non-boolean switches, locked active and open link rejected", () => {
    for (const k of ["enabled", "example_data", "show_example_label",
      "integrity_check_required", "encryption_required", "official_bite_required",
      "link_opened", "link_available"] as const) {
      const c = good(); c[k] = 1 as never;
      expect(validateDownloadLinkClaim(c).ok).toBe(false);
    }
    const locked = good();
    locked.active_section = "link-view";
    expect(validateDownloadLinkClaim(locked).defects)
      .toContain("active-section-locked");
    const open = good();
    open.sections[3].locked = false;
    expect(validateDownloadLinkClaim(open).defects)
      .toContain("link-view-not-locked");
    const unknown = good();
    unknown.active_section = "Cold-Overview";
    expect(validateDownloadLinkClaim(unknown).ok).toBe(false);
    const history = good();
    history.active_section = "link-check";
    expect(validateDownloadLinkClaim(history).ok).toBe(true);
  });

  it("example/labels/opened/judgment pinned, counts reconcile", () => {
    const real = good(); real.data_source = "real-brain";
    expect(validateDownloadLinkClaim(real).defects)
      .toContain("data-source-not-example");
    const hidden = good(); hidden.show_example_label = false;
    expect(validateDownloadLinkClaim(hidden).defects)
      .toContain("example-label-hidden");
    const noLabels = good(); noLabels.integrity_check_required = false;
    expect(validateDownloadLinkClaim(noLabels).defects)
      .toContain("link-check-not-required");
    const noConfirm = good(); noConfirm.confirmation_required = false;
    expect(validateDownloadLinkClaim(noConfirm).defects)
      .toContain("confirmation-not-required");
    const noEnc = good(); noEnc.encryption_required = false;
    const keyStored = good(); keyStored.link_pinned_required = false;
    expect(validateDownloadLinkClaim(keyStored).defects).toContain("link-not-pinned");
    const mismatchBlocks = good(); mismatchBlocks.link_mismatch_blocks_required = false;
    expect(validateDownloadLinkClaim(mismatchBlocks).defects).toContain("link-mismatch-not-blocking");
    const plain = good(); plain.auto_link_opened = true;
    expect(validateDownloadLinkClaim(plain).defects).toContain("auto-link-opened");
    const sampling = good(); sampling.link_move_ignored_opened = true;
    expect(validateDownloadLinkClaim(sampling).defects).toContain("link-move-ignored-opened");
    const noLink = good(); noLink.link_hash_required = false;
    expect(validateDownloadLinkClaim(noLink).defects).toContain("link-hash-not-required");
    const noPrev = good(); noPrev.link_recompute_required = false;
    expect(validateDownloadLinkClaim(noPrev).defects).toContain("link-recompute-not-required");
    const mutable = good(); mutable.link_immutable_required = false;
    expect(validateDownloadLinkClaim(mutable).defects).toContain("link-not-immutable");
    const withPrev = good(); withPrev.link_prev_hash_required = false;
    expect(validateDownloadLinkClaim(withPrev).defects).toContain("link-prev-hash-not-required");
    const seqOne = good(); seqOne.link_sequence_monotonic_required = false;
    expect(validateDownloadLinkClaim(seqOne).defects).toContain("link-sequence-not-monotonic");
    const fork = good(); fork.link_fork_opened = true;
    expect(validateDownloadLinkClaim(fork).defects).toContain("link-fork-opened");
    const gap = good(); gap.link_gap_ignored_opened = true;
    expect(validateDownloadLinkClaim(gap).defects).toContain("link-gap-ignored-opened");
    const reorder = good(); reorder.link_reorder_opened = true;
    expect(validateDownloadLinkClaim(reorder).defects).toContain("link-reorder-opened");
    const uniq = good(); uniq.link_unique_required = false;
    expect(validateDownloadLinkClaim(uniq).defects).toContain("link-not-unique");
    const prev = good(); prev.link_prev_hash_required = false;
    expect(validateDownloadLinkClaim(prev).defects).toContain("link-prev-hash-not-required");
    const seq = good(); seq.link_sequence_monotonic_required = false;
    expect(validateDownloadLinkClaim(seq).defects).toContain("link-sequence-not-monotonic");
    expect(validateDownloadLinkClaim(noEnc).defects)
      .toContain("encryption-not-required");
    const noBite = good(); noBite.official_bite_required = false;
    expect(validateDownloadLinkClaim(noBite).defects)
      .toContain("official-bite-not-required");
    const judged = good(); judged.judgment = "pass";
    expect(validateDownloadLinkClaim(judged).defects)
      .toContain("judgment-not-pending");
    const opened = good(); opened.link_opened = true;
    expect(validateDownloadLinkClaim(opened).defects)
      .toContain("link-claimed-opened");
    const upload = good(); upload.link_available = true;
    expect(validateDownloadLinkClaim(upload).defects)
      .toContain("link-claimed-available");
    const mismatch = good();
    mismatch.link_count = 10;
    mismatch.linked_count = 3;
    mismatch.pending_count = 3;
    mismatch.file_count = 3;
    expect(validateDownloadLinkClaim(mismatch).defects)
      .toContain("linked-plus-pending-mismatch");
    const excessFiles = good();
    excessFiles.link_count = 1; excessFiles.pending_count = 1;
    excessFiles.file_count = 1;
    expect(validateDownloadLinkClaim(excessFiles).defects)
      .toContain("files-exceed-linked");
    const noFiles = good();
    noFiles.link_count = 2; noFiles.linked_count = 2;
    expect(validateDownloadLinkClaim(noFiles).defects)
      .toContain("linked-without-files");
    const off = good();
    off.enabled = false;
    off.link_count = 1; off.pending_count = 1;
    expect(validateDownloadLinkClaim(off).ok).toBe(false);
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    for (const [k, v] of [["facade_ready", true], ["accepted", true],
      ["purchasable", true], ["price", 0], ["price", 9.9]] as const) {
      const c = good(); c[k] = v as never;
      expect(validateDownloadLinkClaim(c).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys rejected", () => {
    const missing = good() as unknown as Record<string, unknown>;
    delete missing.link_count;
    expect(validateDownloadLinkClaim(missing).ok).toBe(false);
    const extra = { ...good(), extra_key: 1 };
    expect(validateDownloadLinkClaim(extra).ok).toBe(false);
    const homo = { ...good(), ["аccepted"]: false };
    expect(validateDownloadLinkClaim(homo).ok).toBe(false);
    const homoT = { ...good(), ["confіrm_count"]: 0 };
    expect(validateDownloadLinkClaim(homoT).ok).toBe(false);
    const homoD = { ...good(), ["ԁownload_link_opened"]: false };
    expect(validateDownloadLinkClaim(homoD).ok).toBe(false);
    const zw = { ...good(), ["link_count​"]: 0 };
    expect(validateDownloadLinkClaim(zw).ok).toBe(false);
    const fw = { ...good(), ["ｓnapshot_count"]: 0 };
    expect(validateDownloadLinkClaim(fw).ok).toBe(false);
    const sym = { ...good(), [Symbol("x")]: 1 };
    expect(validateDownloadLinkClaim(sym).ok).toBe(false);
    const entryBad = good();
    (entryBad.sections[0] as unknown as Record<string, unknown>)["lоcked"] = false;
    expect(validateDownloadLinkClaim(entryBad).ok).toBe(false);
  });

  it("section order/labels/count pinned", () => {
    const swapped = good();
    [swapped.sections[0], swapped.sections[1]] =
      [swapped.sections[1], swapped.sections[0]];
    expect(validateDownloadLinkClaim(swapped).ok).toBe(false);
    const relabel = good();
    relabel.sections[2].label_zh = "记录";
    expect(validateDownloadLinkClaim(relabel).ok).toBe(false);
    const short = good();
    short.sections = short.sections.slice(0, 3);
    expect(validateDownloadLinkClaim(short).ok).toBe(false);
  });

  it("non-object fail-closed, disabled empty layout/summary", () => {
    for (const bad of [null, 42, "x", [], true]) {
      expect(validateDownloadLinkClaim(bad).ok).toBe(false);
    }
    const off = good(); off.enabled = false;
    expect(validateDownloadLinkClaim(off).ok).toBe(true);
    expect(downloadLinkLayout(off)).toEqual([]);
    expect(downloadLinkSummary(off)).toBe("");
    expect(downloadLinkLayout(null)).toEqual([]);
    expect(downloadLinkSummary("x")).toBe("");
  });

  it("plan strict opts, pending recomputed, reducedMotion", () => {
    const p = planCockpitDownloadLink({
      linkCount: 25, linkedCount: 10, fileCount: 10,
      linkMode: "point-in-time", linkScope: "user-data", snapshotRetentionDays: 900, columns: 2,
    });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.claim.pending_count).toBe(15);
      expect(p.summary_zh).toContain("待处理 15");
      expect(p.summary_zh).toContain("下载链环未开通");
      expect(p.price).toBeNull();
      expect(p.purchasable).toBe(false);
    }
    expect(planCockpitDownloadLink(
      { linkCount: 2, linkedCount: 5, fileCount: 5 }).ok)
      .toBe(false);
    expect(planCockpitDownloadLink(
      { linkCount: 5, linkedCount: 5 }).ok).toBe(false);
    expect(planCockpitDownloadLink(
      { linkCount: 5, fileCount: 1 }).ok).toBe(false);
    expect(planCockpitDownloadLink(
      { bogus: 1 } as never).ok).toBe(false);
    expect(planCockpitDownloadLink(
      { reducedMotion: 1 } as never).ok).toBe(false);
    const still = planCockpitDownloadLink(
      { linkCount: 10, linkedCount: 10, fileCount: 10,
        reducedMotion: true });
    expect(still.ok).toBe(true);
    if (still.ok) {
      expect(still.layout).toEqual([]);
      expect(still.claim.link_count).toBe(0);
      expect(still.claim.file_count).toBe(0);
    }
  });
  it("lifecycle pins: source checked, point copies<=2, no future point, 30d recovery", () => {
    for (const k of ["immutable_purchased", "delete_source_after_link", "overwrite_existing"] as const) {
      const c = good(); c[k] = true;
      expect(validateDownloadLinkClaim(c).ok).toBe(false);
    }
    for (const k of ["source_retained", "export_offered",
      "configurable", "encryption_required", "link_pinned_required", "link_mismatch_blocks_required", "link_hash_required", "link_recompute_required", "link_immutable_required", "link_prev_hash_required", "link_sequence_monotonic_required"] as const) {
      const c = good(); c[k] = false;
      expect(validateDownloadLinkClaim(c).ok).toBe(false);
    }
    const excess = good(); excess.link_copy_count = 3;
    expect(validateDownloadLinkClaim(excess).ok).toBe(false);
    const noChecksumed = good(); noChecksumed.link_copy_count = 1;
    expect(validateDownloadLinkClaim(noChecksumed).defects)
      .toContain("link-copy-without-linked");
    const rec = good(); rec.recovery_window_days = 29;
    expect(validateDownloadLinkClaim(rec).ok).toBe(false);
    const tg = good(); tg.storage_provider = "telegram";
    expect(validateDownloadLinkClaim(tg).defects)
      .toContain("storage-provider-not-cloudflare-r2");
    const gh = good(); gh.storage_provider = "github";
    expect(validateDownloadLinkClaim(gh).ok).toBe(false);
    const wh = good(); wh.warehouse_created = true;
    expect(validateDownloadLinkClaim(wh).defects)
      .toContain("warehouse-claimed-created");
    const nod = good(); nod.real_creation_requires_james_nod = false;
    expect(validateDownloadLinkClaim(nod).defects)
      .toContain("real-creation-nod-not-pinned");
    expect(planCockpitDownloadLink(
      { linkCount: 2, linkedCount: 2, fileCount: 2, linkCopyCount: 2 }).ok).toBe(true);
    expect(planCockpitDownloadLink(
      { linkCopyCount: 3 }).ok).toBe(false);
    const future = good(); future.future_point_allowed = true;
    expect(validateDownloadLinkClaim(future).defects)
      .toContain("future-point-claimed-allowed");
    const noPoint = good(); noPoint.point_in_time_required = false;
    expect(validateDownloadLinkClaim(noPoint).defects)
      .toContain("point-in-time-not-required");
    const old = good(); old.link_age_days = 366;
    expect(validateDownloadLinkClaim(old).defects)
      .toContain("point-older-than-retention");
    const neg = good(); neg.link_age_days = -1;
    expect(validateDownloadLinkClaim(neg).ok).toBe(false);
    expect(planCockpitDownloadLink({ linkAgeDays: 30 }).ok).toBe(true);
    expect(planCockpitDownloadLink({ linkAgeDays: 9999 }).ok).toBe(false);
  });

  it("link pct: null without records, exact percent otherwise", () => {
    expect(downloadLinkPct(good())).toBeNull();
    const c = good();
    c.link_count = 4; c.linked_count = 1; c.pending_count = 3;
    c.file_count = 1;
    expect(validateDownloadLinkClaim(c).ok).toBe(true);
    expect(downloadLinkPct(c)).toBe(25);
    const bad = good(); bad.link_count = 2;
    expect(downloadLinkPct(bad)).toBeNull();
    expect(downloadLinkPct(null)).toBeNull();
  });
});
