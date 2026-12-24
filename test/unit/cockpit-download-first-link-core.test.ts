import { describe, expect, it } from "vitest";
import {
  currentDownloadFirstLinkClaim,
  downloadFirstLinkLayout,
  downloadFirstLinkPct,
  downloadFirstLinkSummary,
  planCockpitDownloadFirstLink,
  validateDownloadFirstLinkClaim,
} from "../../src/lib/cockpit-download-first-link-core";

const good = () => structuredClone(currentDownloadFirstLinkClaim());

describe("cockpit-download-first-link-core strict validation", () => {
  it("current claim passes, layout and summary labelled not-opened", () => {
    expect(validateDownloadFirstLinkClaim(good()).ok).toBe(true);
    expect(downloadFirstLinkLayout(good())).toEqual(
      [["first-link-overview"], ["first-link-details"], ["first-link-check"]]);
    expect(downloadFirstLinkSummary(good())).toContain("首环总览");
    expect(downloadFirstLinkSummary(good())).toContain("暂无首环记录");
    expect(downloadFirstLinkSummary(good())).toContain("下载首环未开通");
    expect(downloadFirstLinkSummary(good())).toContain("R2加密冷仓至多两份");
    expect(downloadFirstLinkSummary(good())).toContain("真建仓待点头");
    expect(downloadFirstLinkSummary(good())).toContain("判定待补");
    expect(downloadFirstLinkSummary(good())).toContain("首环须钉死不可移不许移首环忽略放行");
    expect(downloadFirstLinkSummary(good())).toContain("不自动建首环不永久删除");
    expect(downloadFirstLinkSummary(good())).toContain("首环不匹配须阻断");
    expect(downloadFirstLinkSummary(good())).toContain("首环须带哈希核对");
    expect(downloadFirstLinkSummary(good())).toContain("首环不可篡改");
    expect(downloadFirstLinkSummary(good())).toContain("首环无前环哈希");
    expect(downloadFirstLinkSummary(good())).toContain("首环序号为零");
    expect(downloadFirstLinkSummary(good())).toContain("首环分叉不许忽略放行");
    expect(downloadFirstLinkSummary(good())).toContain("首环须钉死");
    expect(downloadFirstLinkSummary(good())).toContain("首环须重算比对");
  });

  it("boundary counts/formats/scopes/columns pass", () => {
    for (const format of ["manual", "scheduled", "point-in-time", "full"]) {
      const c = good(); c.first_link_mode = format;
      expect(validateDownloadFirstLinkClaim(c).ok).toBe(true);
    }
    for (const scope of ["brain", "user-data", "team", "system"]) {
      const c = good(); c.first_link_scope = scope;
      expect(validateDownloadFirstLinkClaim(c).ok).toBe(true);
    }
    const c = good();
    c.first_link_count = 99999;
    c.first_linked_count = 99999;
    c.pending_count = 0;
    c.file_count = 99999;
    c.max_first_link_mb = 1024;
    c.snapshot_retention_days = 3650;
    c.first_link_copy_count = 2;
    c.columns = 2;
    c.sections[0].badge_count = 999;
    expect(validateDownloadFirstLinkClaim(c).ok).toBe(true);
    expect(downloadFirstLinkLayout(c)).toEqual(
      [["first-link-overview", "first-link-details"], ["first-link-check"]]);
    expect(downloadFirstLinkSummary(c)).toContain("示例首环记录 99999");
    const lo = good();
    lo.max_first_link_mb = 1;
    lo.snapshot_retention_days = 1;
    expect(validateDownloadFirstLinkClaim(lo).ok).toBe(true);
  });

  it("out-of-range / non-integer / non-finite numbers rejected", () => {
    for (const bad of [-1, 100000, 1.5, "10", true, null,
      Number.NaN, Number.POSITIVE_INFINITY]) {
      const c = good(); c.first_link_count = bad as never;
      expect(validateDownloadFirstLinkClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 1025, 2.5, "100", false]) {
      const c = good(); c.max_first_link_mb = bad as never;
      expect(validateDownloadFirstLinkClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 3651, 1.5, "365", false]) {
      const c = good(); c.snapshot_retention_days = bad as never;
      expect(validateDownloadFirstLinkClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 3, 1.5, "1", null]) {
      const c = good(); c.columns = bad as never;
      expect(validateDownloadFirstLinkClaim(c).ok).toBe(false);
    }
    const format = good(); format.first_link_mode = "Markdown";
    expect(validateDownloadFirstLinkClaim(format).ok).toBe(false);
    const scope = good(); scope.first_link_scope = "Knowledge";
    expect(validateDownloadFirstLinkClaim(scope).ok).toBe(false);
  });

  it("non-boolean switches, locked active and open first_link rejected", () => {
    for (const k of ["enabled", "example_data", "show_example_label",
      "integrity_check_required", "encryption_required", "official_bite_required",
      "first_link_opened", "first_link_available"] as const) {
      const c = good(); c[k] = 1 as never;
      expect(validateDownloadFirstLinkClaim(c).ok).toBe(false);
    }
    const locked = good();
    locked.active_section = "first-link-view";
    expect(validateDownloadFirstLinkClaim(locked).defects)
      .toContain("active-section-locked");
    const open = good();
    open.sections[3].locked = false;
    expect(validateDownloadFirstLinkClaim(open).defects)
      .toContain("first-link-view-not-locked");
    const unknown = good();
    unknown.active_section = "Cold-Overview";
    expect(validateDownloadFirstLinkClaim(unknown).ok).toBe(false);
    const history = good();
    history.active_section = "first-link-check";
    expect(validateDownloadFirstLinkClaim(history).ok).toBe(true);
  });

  it("example/labels/opened/judgment pinned, counts reconcile", () => {
    const real = good(); real.data_source = "real-brain";
    expect(validateDownloadFirstLinkClaim(real).defects)
      .toContain("data-source-not-example");
    const hidden = good(); hidden.show_example_label = false;
    expect(validateDownloadFirstLinkClaim(hidden).defects)
      .toContain("example-label-hidden");
    const noLabels = good(); noLabels.integrity_check_required = false;
    expect(validateDownloadFirstLinkClaim(noLabels).defects)
      .toContain("first-link-check-not-required");
    const noConfirm = good(); noConfirm.confirmation_required = false;
    expect(validateDownloadFirstLinkClaim(noConfirm).defects)
      .toContain("confirmation-not-required");
    const noEnc = good(); noEnc.encryption_required = false;
    const keyStored = good(); keyStored.first_link_pinned_required = false;
    expect(validateDownloadFirstLinkClaim(keyStored).defects).toContain("first-link-not-pinned");
    const mismatchBlocks = good(); mismatchBlocks.first_link_mismatch_blocks_required = false;
    expect(validateDownloadFirstLinkClaim(mismatchBlocks).defects).toContain("first-link-mismatch-not-blocking");
    const plain = good(); plain.auto_first_link_opened = true;
    expect(validateDownloadFirstLinkClaim(plain).defects).toContain("auto-first-link-opened");
    const sampling = good(); sampling.first_link_move_ignored_opened = true;
    expect(validateDownloadFirstLinkClaim(sampling).defects).toContain("first-link-move-ignored-opened");
    const noFirstLink = good(); noFirstLink.first_link_hash_required = false;
    expect(validateDownloadFirstLinkClaim(noFirstLink).defects).toContain("first-link-hash-not-required");
    const noPrev = good(); noPrev.first_link_recompute_required = false;
    expect(validateDownloadFirstLinkClaim(noPrev).defects).toContain("first-link-recompute-not-required");
    const mutable = good(); mutable.first_link_immutable_required = false;
    expect(validateDownloadFirstLinkClaim(mutable).defects).toContain("first-link-not-immutable");
    const withPrev = good(); withPrev.first_link_prev_hash_absent_required = false;
    expect(validateDownloadFirstLinkClaim(withPrev).defects).toContain("first-link-prev-hash-not-absent");
    const seqOne = good(); seqOne.first_link_sequence_zero_required = false;
    expect(validateDownloadFirstLinkClaim(seqOne).defects).toContain("first-link-sequence-not-zero");
    const fork = good(); fork.first_link_fork_opened = true;
    expect(validateDownloadFirstLinkClaim(fork).defects).toContain("first-link-fork-opened");
    expect(validateDownloadFirstLinkClaim(noEnc).defects)
      .toContain("encryption-not-required");
    const noBite = good(); noBite.official_bite_required = false;
    expect(validateDownloadFirstLinkClaim(noBite).defects)
      .toContain("official-bite-not-required");
    const judged = good(); judged.judgment = "pass";
    expect(validateDownloadFirstLinkClaim(judged).defects)
      .toContain("judgment-not-pending");
    const opened = good(); opened.first_link_opened = true;
    expect(validateDownloadFirstLinkClaim(opened).defects)
      .toContain("first-link-claimed-opened");
    const upload = good(); upload.first_link_available = true;
    expect(validateDownloadFirstLinkClaim(upload).defects)
      .toContain("first-link-claimed-available");
    const mismatch = good();
    mismatch.first_link_count = 10;
    mismatch.first_linked_count = 3;
    mismatch.pending_count = 3;
    mismatch.file_count = 3;
    expect(validateDownloadFirstLinkClaim(mismatch).defects)
      .toContain("first_linked-plus-pending-mismatch");
    const excessFiles = good();
    excessFiles.first_link_count = 1; excessFiles.pending_count = 1;
    excessFiles.file_count = 1;
    expect(validateDownloadFirstLinkClaim(excessFiles).defects)
      .toContain("files-exceed-first_linked");
    const noFiles = good();
    noFiles.first_link_count = 2; noFiles.first_linked_count = 2;
    expect(validateDownloadFirstLinkClaim(noFiles).defects)
      .toContain("first_linked-without-files");
    const off = good();
    off.enabled = false;
    off.first_link_count = 1; off.pending_count = 1;
    expect(validateDownloadFirstLinkClaim(off).ok).toBe(false);
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    for (const [k, v] of [["facade_ready", true], ["accepted", true],
      ["purchasable", true], ["price", 0], ["price", 9.9]] as const) {
      const c = good(); c[k] = v as never;
      expect(validateDownloadFirstLinkClaim(c).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys rejected", () => {
    const missing = good() as unknown as Record<string, unknown>;
    delete missing.first_link_count;
    expect(validateDownloadFirstLinkClaim(missing).ok).toBe(false);
    const extra = { ...good(), extra_key: 1 };
    expect(validateDownloadFirstLinkClaim(extra).ok).toBe(false);
    const homo = { ...good(), ["аccepted"]: false };
    expect(validateDownloadFirstLinkClaim(homo).ok).toBe(false);
    const homoT = { ...good(), ["confіrm_count"]: 0 };
    expect(validateDownloadFirstLinkClaim(homoT).ok).toBe(false);
    const homoD = { ...good(), ["ԁownload_first_link_opened"]: false };
    expect(validateDownloadFirstLinkClaim(homoD).ok).toBe(false);
    const zw = { ...good(), ["first_link_count​"]: 0 };
    expect(validateDownloadFirstLinkClaim(zw).ok).toBe(false);
    const fw = { ...good(), ["ｓnapshot_count"]: 0 };
    expect(validateDownloadFirstLinkClaim(fw).ok).toBe(false);
    const sym = { ...good(), [Symbol("x")]: 1 };
    expect(validateDownloadFirstLinkClaim(sym).ok).toBe(false);
    const entryBad = good();
    (entryBad.sections[0] as unknown as Record<string, unknown>)["lоcked"] = false;
    expect(validateDownloadFirstLinkClaim(entryBad).ok).toBe(false);
  });

  it("section order/labels/count pinned", () => {
    const swapped = good();
    [swapped.sections[0], swapped.sections[1]] =
      [swapped.sections[1], swapped.sections[0]];
    expect(validateDownloadFirstLinkClaim(swapped).ok).toBe(false);
    const relabel = good();
    relabel.sections[2].label_zh = "记录";
    expect(validateDownloadFirstLinkClaim(relabel).ok).toBe(false);
    const short = good();
    short.sections = short.sections.slice(0, 3);
    expect(validateDownloadFirstLinkClaim(short).ok).toBe(false);
  });

  it("non-object fail-closed, disabled empty layout/summary", () => {
    for (const bad of [null, 42, "x", [], true]) {
      expect(validateDownloadFirstLinkClaim(bad).ok).toBe(false);
    }
    const off = good(); off.enabled = false;
    expect(validateDownloadFirstLinkClaim(off).ok).toBe(true);
    expect(downloadFirstLinkLayout(off)).toEqual([]);
    expect(downloadFirstLinkSummary(off)).toBe("");
    expect(downloadFirstLinkLayout(null)).toEqual([]);
    expect(downloadFirstLinkSummary("x")).toBe("");
  });

  it("plan strict opts, pending recomputed, reducedMotion", () => {
    const p = planCockpitDownloadFirstLink({
      first_linkCount: 25, first_linkedCount: 10, fileCount: 10,
      first_linkMode: "point-in-time", first_linkScope: "user-data", snapshotRetentionDays: 900, columns: 2,
    });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.claim.pending_count).toBe(15);
      expect(p.summary_zh).toContain("待处理 15");
      expect(p.summary_zh).toContain("下载首环未开通");
      expect(p.price).toBeNull();
      expect(p.purchasable).toBe(false);
    }
    expect(planCockpitDownloadFirstLink(
      { first_linkCount: 2, first_linkedCount: 5, fileCount: 5 }).ok)
      .toBe(false);
    expect(planCockpitDownloadFirstLink(
      { first_linkCount: 5, first_linkedCount: 5 }).ok).toBe(false);
    expect(planCockpitDownloadFirstLink(
      { first_linkCount: 5, fileCount: 1 }).ok).toBe(false);
    expect(planCockpitDownloadFirstLink(
      { bogus: 1 } as never).ok).toBe(false);
    expect(planCockpitDownloadFirstLink(
      { reducedMotion: 1 } as never).ok).toBe(false);
    const still = planCockpitDownloadFirstLink(
      { first_linkCount: 10, first_linkedCount: 10, fileCount: 10,
        reducedMotion: true });
    expect(still.ok).toBe(true);
    if (still.ok) {
      expect(still.layout).toEqual([]);
      expect(still.claim.first_link_count).toBe(0);
      expect(still.claim.file_count).toBe(0);
    }
  });
  it("lifecycle pins: source checked, point copies<=2, no future point, 30d recovery", () => {
    for (const k of ["immutable_purchased", "delete_source_after_first_link", "overwrite_existing"] as const) {
      const c = good(); c[k] = true;
      expect(validateDownloadFirstLinkClaim(c).ok).toBe(false);
    }
    for (const k of ["source_retained", "export_offered",
      "configurable", "encryption_required", "first_link_pinned_required", "first_link_mismatch_blocks_required", "first_link_hash_required", "first_link_recompute_required", "first_link_immutable_required", "first_link_prev_hash_absent_required", "first_link_sequence_zero_required"] as const) {
      const c = good(); c[k] = false;
      expect(validateDownloadFirstLinkClaim(c).ok).toBe(false);
    }
    const excess = good(); excess.first_link_copy_count = 3;
    expect(validateDownloadFirstLinkClaim(excess).ok).toBe(false);
    const noChecksumed = good(); noChecksumed.first_link_copy_count = 1;
    expect(validateDownloadFirstLinkClaim(noChecksumed).defects)
      .toContain("first-link-copy-without-first_linked");
    const rec = good(); rec.recovery_window_days = 29;
    expect(validateDownloadFirstLinkClaim(rec).ok).toBe(false);
    const tg = good(); tg.storage_provider = "telegram";
    expect(validateDownloadFirstLinkClaim(tg).defects)
      .toContain("storage-provider-not-cloudflare-r2");
    const gh = good(); gh.storage_provider = "github";
    expect(validateDownloadFirstLinkClaim(gh).ok).toBe(false);
    const wh = good(); wh.warehouse_created = true;
    expect(validateDownloadFirstLinkClaim(wh).defects)
      .toContain("warehouse-claimed-created");
    const nod = good(); nod.real_creation_requires_james_nod = false;
    expect(validateDownloadFirstLinkClaim(nod).defects)
      .toContain("real-creation-nod-not-pinned");
    expect(planCockpitDownloadFirstLink(
      { first_linkCount: 2, first_linkedCount: 2, fileCount: 2, first_linkCopyCount: 2 }).ok).toBe(true);
    expect(planCockpitDownloadFirstLink(
      { first_linkCopyCount: 3 }).ok).toBe(false);
    const future = good(); future.future_point_allowed = true;
    expect(validateDownloadFirstLinkClaim(future).defects)
      .toContain("future-point-claimed-allowed");
    const noPoint = good(); noPoint.point_in_time_required = false;
    expect(validateDownloadFirstLinkClaim(noPoint).defects)
      .toContain("point-in-time-not-required");
    const old = good(); old.first_link_age_days = 366;
    expect(validateDownloadFirstLinkClaim(old).defects)
      .toContain("point-older-than-retention");
    const neg = good(); neg.first_link_age_days = -1;
    expect(validateDownloadFirstLinkClaim(neg).ok).toBe(false);
    expect(planCockpitDownloadFirstLink({ first_linkAgeDays: 30 }).ok).toBe(true);
    expect(planCockpitDownloadFirstLink({ first_linkAgeDays: 9999 }).ok).toBe(false);
  });

  it("first_link pct: null without records, exact percent otherwise", () => {
    expect(downloadFirstLinkPct(good())).toBeNull();
    const c = good();
    c.first_link_count = 4; c.first_linked_count = 1; c.pending_count = 3;
    c.file_count = 1;
    expect(validateDownloadFirstLinkClaim(c).ok).toBe(true);
    expect(downloadFirstLinkPct(c)).toBe(25);
    const bad = good(); bad.first_link_count = 2;
    expect(downloadFirstLinkPct(bad)).toBeNull();
    expect(downloadFirstLinkPct(null)).toBeNull();
  });
});
