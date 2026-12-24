import { describe, expect, it } from "vitest";
import {
  currentDownloadPositionClaim,
  downloadPositionLayout,
  downloadPositionPct,
  downloadPositionSummary,
  planCockpitDownloadPosition,
  validateDownloadPositionClaim,
} from "../../src/lib/cockpit-download-position-core";

const good = () => structuredClone(currentDownloadPositionClaim());

describe("cockpit-download-position-core strict validation", () => {
  it("current claim passes, layout and summary labelled not-opened", () => {
    expect(validateDownloadPositionClaim(good()).ok).toBe(true);
    expect(downloadPositionLayout(good())).toEqual(
      [["position-overview"], ["position-details"], ["position-check"]]);
    expect(downloadPositionSummary(good())).toContain("位置总览");
    expect(downloadPositionSummary(good())).toContain("暂无位置记录");
    expect(downloadPositionSummary(good())).toContain("下载位置未开通");
    expect(downloadPositionSummary(good())).toContain("R2加密冷仓至多两份");
    expect(downloadPositionSummary(good())).toContain("真建仓待点头");
    expect(downloadPositionSummary(good())).toContain("判定待补");
    expect(downloadPositionSummary(good())).toContain("位置须连续不断不许缺口忽略放行");
    expect(downloadPositionSummary(good())).toContain("不自动建位置不永久删除");
    expect(downloadPositionSummary(good())).toContain("断序须阻断");
    expect(downloadPositionSummary(good())).toContain("首项须钉锚点");
    expect(downloadPositionSummary(good())).toContain("每项须引用前项哈希");
  });

  it("boundary counts/formats/scopes/columns pass", () => {
    for (const format of ["manual", "scheduled", "point-in-time", "full"]) {
      const c = good(); c.position_mode = format;
      expect(validateDownloadPositionClaim(c).ok).toBe(true);
    }
    for (const scope of ["brain", "user-data", "team", "system"]) {
      const c = good(); c.position_scope = scope;
      expect(validateDownloadPositionClaim(c).ok).toBe(true);
    }
    const c = good();
    c.position_count = 99999;
    c.positioned_count = 99999;
    c.pending_count = 0;
    c.file_count = 99999;
    c.max_position_mb = 1024;
    c.snapshot_retention_days = 3650;
    c.position_copy_count = 2;
    c.columns = 2;
    c.sections[0].badge_count = 999;
    expect(validateDownloadPositionClaim(c).ok).toBe(true);
    expect(downloadPositionLayout(c)).toEqual(
      [["position-overview", "position-details"], ["position-check"]]);
    expect(downloadPositionSummary(c)).toContain("示例位置记录 99999");
    const lo = good();
    lo.max_position_mb = 1;
    lo.snapshot_retention_days = 1;
    expect(validateDownloadPositionClaim(lo).ok).toBe(true);
  });

  it("out-of-range / non-integer / non-finite numbers rejected", () => {
    for (const bad of [-1, 100000, 1.5, "10", true, null,
      Number.NaN, Number.POSITIVE_INFINITY]) {
      const c = good(); c.position_count = bad as never;
      expect(validateDownloadPositionClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 1025, 2.5, "100", false]) {
      const c = good(); c.max_position_mb = bad as never;
      expect(validateDownloadPositionClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 3651, 1.5, "365", false]) {
      const c = good(); c.snapshot_retention_days = bad as never;
      expect(validateDownloadPositionClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 3, 1.5, "1", null]) {
      const c = good(); c.columns = bad as never;
      expect(validateDownloadPositionClaim(c).ok).toBe(false);
    }
    const format = good(); format.position_mode = "Markdown";
    expect(validateDownloadPositionClaim(format).ok).toBe(false);
    const scope = good(); scope.position_scope = "Knowledge";
    expect(validateDownloadPositionClaim(scope).ok).toBe(false);
  });

  it("non-boolean switches, locked active and open position rejected", () => {
    for (const k of ["enabled", "example_data", "show_example_label",
      "integrity_check_required", "encryption_required", "official_bite_required",
      "position_opened", "position_available"] as const) {
      const c = good(); c[k] = 1 as never;
      expect(validateDownloadPositionClaim(c).ok).toBe(false);
    }
    const locked = good();
    locked.active_section = "position-view";
    expect(validateDownloadPositionClaim(locked).defects)
      .toContain("active-section-locked");
    const open = good();
    open.sections[3].locked = false;
    expect(validateDownloadPositionClaim(open).defects)
      .toContain("position-view-not-locked");
    const unknown = good();
    unknown.active_section = "Cold-Overview";
    expect(validateDownloadPositionClaim(unknown).ok).toBe(false);
    const history = good();
    history.active_section = "position-check";
    expect(validateDownloadPositionClaim(history).ok).toBe(true);
  });

  it("example/labels/opened/judgment pinned, counts reconcile", () => {
    const real = good(); real.data_source = "real-brain";
    expect(validateDownloadPositionClaim(real).defects)
      .toContain("data-source-not-example");
    const hidden = good(); hidden.show_example_label = false;
    expect(validateDownloadPositionClaim(hidden).defects)
      .toContain("example-label-hidden");
    const noLabels = good(); noLabels.integrity_check_required = false;
    expect(validateDownloadPositionClaim(noLabels).defects)
      .toContain("position-check-not-required");
    const noConfirm = good(); noConfirm.confirmation_required = false;
    expect(validateDownloadPositionClaim(noConfirm).defects)
      .toContain("confirmation-not-required");
    const noEnc = good(); noEnc.encryption_required = false;
    const keyStored = good(); keyStored.position_continuous_required = false;
    expect(validateDownloadPositionClaim(keyStored).defects).toContain("position-not-continuous");
    const mismatchBlocks = good(); mismatchBlocks.position_break_blocks_required = false;
    expect(validateDownloadPositionClaim(mismatchBlocks).defects).toContain("position-break-not-blocking");
    const plain = good(); plain.auto_position_opened = true;
    expect(validateDownloadPositionClaim(plain).defects).toContain("auto-position-opened");
    const sampling = good(); sampling.gap_ignored_opened = true;
    expect(validateDownloadPositionClaim(sampling).defects).toContain("gap-ignored-opened");
    for (const k of ["position_start_one_required","position_unique_required","position_monotonic_required","position_contiguous_required","position_no_reuse_required","position_gap_blocks_required"] as const) {
      const c = good(); c[k] = false;
      expect(validateDownloadPositionClaim(c).ok).toBe(false);
    }
    for (const k of ["position_stable_required","position_fixed_required","position_tiebreak_required","position_direction_pinned_required","position_compare_required","position_mismatch_blocks_required"] as const) {
      const c = good(); c[k] = false;
      expect(validateDownloadPositionClaim(c).ok).toBe(false);
    }
    for (const k of ["position_reuse_opened","position_reorder_opened","queue_jump_opened","silent_reorder_opened","position_reverse_ignored_opened"] as const) {
      const c = good(); c[k] = true;
      expect(validateDownloadPositionClaim(c).ok).toBe(false);
    }
    expect(downloadPositionSummary(good())).toContain("位置须起于1");
    expect(downloadPositionSummary(good())).toContain("位置不复用不重排");
    expect(downloadPositionSummary(good())).toContain("须稳定位置");
    expect(downloadPositionSummary(good())).toContain("同键须决胜规则");
    expect(downloadPositionSummary(good())).toContain("方向须钉死");
    expect(downloadPositionSummary(good())).toContain("不许插队");
    expect(downloadPositionSummary(good())).toContain("位置不符须阻断");
    expect(downloadPositionSummary(good())).toContain("不静默重排");
    const noAnchor = good(); noAnchor.position_anchor_required = false;
    expect(validateDownloadPositionClaim(noAnchor).defects).toContain("position-anchor-not-required");
    const noPrev = good(); noPrev.position_prev_hash_required = false;
    expect(validateDownloadPositionClaim(noPrev).defects).toContain("position-prev-hash-not-required");
    expect(validateDownloadPositionClaim(noEnc).defects)
      .toContain("encryption-not-required");
    const noBite = good(); noBite.official_bite_required = false;
    expect(validateDownloadPositionClaim(noBite).defects)
      .toContain("official-bite-not-required");
    const judged = good(); judged.judgment = "pass";
    expect(validateDownloadPositionClaim(judged).defects)
      .toContain("judgment-not-pending");
    const opened = good(); opened.position_opened = true;
    expect(validateDownloadPositionClaim(opened).defects)
      .toContain("position-claimed-opened");
    const upload = good(); upload.position_available = true;
    expect(validateDownloadPositionClaim(upload).defects)
      .toContain("position-claimed-available");
    const mismatch = good();
    mismatch.position_count = 10;
    mismatch.positioned_count = 3;
    mismatch.pending_count = 3;
    mismatch.file_count = 3;
    expect(validateDownloadPositionClaim(mismatch).defects)
      .toContain("positioned-plus-pending-mismatch");
    const excessFiles = good();
    excessFiles.position_count = 1; excessFiles.pending_count = 1;
    excessFiles.file_count = 1;
    expect(validateDownloadPositionClaim(excessFiles).defects)
      .toContain("files-exceed-positioned");
    const noFiles = good();
    noFiles.position_count = 2; noFiles.positioned_count = 2;
    expect(validateDownloadPositionClaim(noFiles).defects)
      .toContain("positioned-without-files");
    const off = good();
    off.enabled = false;
    off.position_count = 1; off.pending_count = 1;
    expect(validateDownloadPositionClaim(off).ok).toBe(false);
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    for (const [k, v] of [["facade_ready", true], ["accepted", true],
      ["purchasable", true], ["price", 0], ["price", 9.9]] as const) {
      const c = good(); c[k] = v as never;
      expect(validateDownloadPositionClaim(c).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys rejected", () => {
    const missing = good() as unknown as Record<string, unknown>;
    delete missing.position_count;
    expect(validateDownloadPositionClaim(missing).ok).toBe(false);
    const extra = { ...good(), extra_key: 1 };
    expect(validateDownloadPositionClaim(extra).ok).toBe(false);
    const homo = { ...good(), ["аccepted"]: false };
    expect(validateDownloadPositionClaim(homo).ok).toBe(false);
    const homoT = { ...good(), ["confіrm_count"]: 0 };
    expect(validateDownloadPositionClaim(homoT).ok).toBe(false);
    const homoD = { ...good(), ["ԁownload_position_opened"]: false };
    expect(validateDownloadPositionClaim(homoD).ok).toBe(false);
    const zw = { ...good(), ["position_count​"]: 0 };
    expect(validateDownloadPositionClaim(zw).ok).toBe(false);
    const fw = { ...good(), ["ｓnapshot_count"]: 0 };
    expect(validateDownloadPositionClaim(fw).ok).toBe(false);
    const sym = { ...good(), [Symbol("x")]: 1 };
    expect(validateDownloadPositionClaim(sym).ok).toBe(false);
    const entryBad = good();
    (entryBad.sections[0] as unknown as Record<string, unknown>)["lоcked"] = false;
    expect(validateDownloadPositionClaim(entryBad).ok).toBe(false);
  });

  it("section position/labels/count pinned", () => {
    const swapped = good();
    [swapped.sections[0], swapped.sections[1]] =
      [swapped.sections[1], swapped.sections[0]];
    expect(validateDownloadPositionClaim(swapped).ok).toBe(false);
    const relabel = good();
    relabel.sections[2].label_zh = "记录";
    expect(validateDownloadPositionClaim(relabel).ok).toBe(false);
    const short = good();
    short.sections = short.sections.slice(0, 3);
    expect(validateDownloadPositionClaim(short).ok).toBe(false);
  });

  it("non-object fail-closed, disabled empty layout/summary", () => {
    for (const bad of [null, 42, "x", [], true]) {
      expect(validateDownloadPositionClaim(bad).ok).toBe(false);
    }
    const off = good(); off.enabled = false;
    expect(validateDownloadPositionClaim(off).ok).toBe(true);
    expect(downloadPositionLayout(off)).toEqual([]);
    expect(downloadPositionSummary(off)).toBe("");
    expect(downloadPositionLayout(null)).toEqual([]);
    expect(downloadPositionSummary("x")).toBe("");
  });

  it("plan strict opts, pending recomputed, reducedMotion", () => {
    const p = planCockpitDownloadPosition({
      positionCount: 25, positionedCount: 10, fileCount: 10,
      positionMode: "point-in-time", positionScope: "user-data", snapshotRetentionDays: 900, columns: 2,
    });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.claim.pending_count).toBe(15);
      expect(p.summary_zh).toContain("待处理 15");
      expect(p.summary_zh).toContain("下载位置未开通");
      expect(p.price).toBeNull();
      expect(p.purchasable).toBe(false);
    }
    expect(planCockpitDownloadPosition(
      { positionCount: 2, positionedCount: 5, fileCount: 5 }).ok)
      .toBe(false);
    expect(planCockpitDownloadPosition(
      { positionCount: 5, positionedCount: 5 }).ok).toBe(false);
    expect(planCockpitDownloadPosition(
      { positionCount: 5, fileCount: 1 }).ok).toBe(false);
    expect(planCockpitDownloadPosition(
      { bogus: 1 } as never).ok).toBe(false);
    expect(planCockpitDownloadPosition(
      { reducedMotion: 1 } as never).ok).toBe(false);
    const still = planCockpitDownloadPosition(
      { positionCount: 10, positionedCount: 10, fileCount: 10,
        reducedMotion: true });
    expect(still.ok).toBe(true);
    if (still.ok) {
      expect(still.layout).toEqual([]);
      expect(still.claim.position_count).toBe(0);
      expect(still.claim.file_count).toBe(0);
    }
  });
  it("lifecycle pins: source checked, point copies<=2, no future point, 30d recovery", () => {
    for (const k of ["immutable_purchased", "delete_source_after_position", "overwrite_existing"] as const) {
      const c = good(); c[k] = true;
      expect(validateDownloadPositionClaim(c).ok).toBe(false);
    }
    for (const k of ["source_retained", "export_offered",
      "configurable", "encryption_required", "position_continuous_required", "position_break_blocks_required", "position_anchor_required", "position_prev_hash_required"] as const) {
      const c = good(); c[k] = false;
      expect(validateDownloadPositionClaim(c).ok).toBe(false);
    }
    const excess = good(); excess.position_copy_count = 3;
    expect(validateDownloadPositionClaim(excess).ok).toBe(false);
    const noChecksumed = good(); noChecksumed.position_copy_count = 1;
    expect(validateDownloadPositionClaim(noChecksumed).defects)
      .toContain("position-copy-without-positioned");
    const rec = good(); rec.recovery_window_days = 29;
    expect(validateDownloadPositionClaim(rec).ok).toBe(false);
    const tg = good(); tg.storage_provider = "telegram";
    expect(validateDownloadPositionClaim(tg).defects)
      .toContain("storage-provider-not-cloudflare-r2");
    const gh = good(); gh.storage_provider = "github";
    expect(validateDownloadPositionClaim(gh).ok).toBe(false);
    const wh = good(); wh.warehouse_created = true;
    expect(validateDownloadPositionClaim(wh).defects)
      .toContain("warehouse-claimed-created");
    const nod = good(); nod.real_creation_requires_james_nod = false;
    expect(validateDownloadPositionClaim(nod).defects)
      .toContain("real-creation-nod-not-pinned");
    expect(planCockpitDownloadPosition(
      { positionCount: 2, positionedCount: 2, fileCount: 2, positionCopyCount: 2 }).ok).toBe(true);
    expect(planCockpitDownloadPosition(
      { positionCopyCount: 3 }).ok).toBe(false);
    const future = good(); future.future_point_allowed = true;
    expect(validateDownloadPositionClaim(future).defects)
      .toContain("future-point-claimed-allowed");
    const noPoint = good(); noPoint.point_in_time_required = false;
    expect(validateDownloadPositionClaim(noPoint).defects)
      .toContain("point-in-time-not-required");
    const old = good(); old.position_age_days = 366;
    expect(validateDownloadPositionClaim(old).defects)
      .toContain("point-older-than-retention");
    const neg = good(); neg.position_age_days = -1;
    expect(validateDownloadPositionClaim(neg).ok).toBe(false);
    expect(planCockpitDownloadPosition({ positionAgeDays: 30 }).ok).toBe(true);
    expect(planCockpitDownloadPosition({ positionAgeDays: 9999 }).ok).toBe(false);
  });

  it("position pct: null without records, exact percent otherwise", () => {
    expect(downloadPositionPct(good())).toBeNull();
    const c = good();
    c.position_count = 4; c.positioned_count = 1; c.pending_count = 3;
    c.file_count = 1;
    expect(validateDownloadPositionClaim(c).ok).toBe(true);
    expect(downloadPositionPct(c)).toBe(25);
    const bad = good(); bad.position_count = 2;
    expect(downloadPositionPct(bad)).toBeNull();
    expect(downloadPositionPct(null)).toBeNull();
  });
});
