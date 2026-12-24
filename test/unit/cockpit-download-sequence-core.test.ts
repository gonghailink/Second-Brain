import { describe, expect, it } from "vitest";
import {
  currentDownloadSequenceClaim,
  downloadSequenceLayout,
  downloadSequencePct,
  downloadSequenceSummary,
  planCockpitDownloadSequence,
  validateDownloadSequenceClaim,
} from "../../src/lib/cockpit-download-sequence-core";

const good = () => structuredClone(currentDownloadSequenceClaim());

describe("cockpit-download-sequence-core strict validation", () => {
  it("current claim passes, layout and summary labelled not-opened", () => {
    expect(validateDownloadSequenceClaim(good()).ok).toBe(true);
    expect(downloadSequenceLayout(good())).toEqual(
      [["sequence-overview"], ["sequence-details"], ["sequence-check"]]);
    expect(downloadSequenceSummary(good())).toContain("序号总览");
    expect(downloadSequenceSummary(good())).toContain("暂无序号记录");
    expect(downloadSequenceSummary(good())).toContain("下载序号未开通");
    expect(downloadSequenceSummary(good())).toContain("R2加密冷仓至多两份");
    expect(downloadSequenceSummary(good())).toContain("真建仓待点头");
    expect(downloadSequenceSummary(good())).toContain("判定待补");
    expect(downloadSequenceSummary(good())).toContain("序号须连续不断不许缺口忽略放行");
    expect(downloadSequenceSummary(good())).toContain("不自动建序号不永久删除");
    expect(downloadSequenceSummary(good())).toContain("断号须阻断");
    expect(downloadSequenceSummary(good())).toContain("首号须钉锚点");
    expect(downloadSequenceSummary(good())).toContain("每号须引用前号哈希");
  });

  it("boundary counts/formats/scopes/columns pass", () => {
    for (const format of ["manual", "scheduled", "point-in-time", "full"]) {
      const c = good(); c.sequence_mode = format;
      expect(validateDownloadSequenceClaim(c).ok).toBe(true);
    }
    for (const scope of ["brain", "user-data", "team", "system"]) {
      const c = good(); c.sequence_scope = scope;
      expect(validateDownloadSequenceClaim(c).ok).toBe(true);
    }
    const c = good();
    c.sequence_count = 99999;
    c.sequenced_count = 99999;
    c.pending_count = 0;
    c.file_count = 99999;
    c.max_sequence_mb = 1024;
    c.snapshot_retention_days = 3650;
    c.sequence_copy_count = 2;
    c.columns = 2;
    c.sections[0].badge_count = 999;
    expect(validateDownloadSequenceClaim(c).ok).toBe(true);
    expect(downloadSequenceLayout(c)).toEqual(
      [["sequence-overview", "sequence-details"], ["sequence-check"]]);
    expect(downloadSequenceSummary(c)).toContain("示例序号记录 99999");
    const lo = good();
    lo.max_sequence_mb = 1;
    lo.snapshot_retention_days = 1;
    expect(validateDownloadSequenceClaim(lo).ok).toBe(true);
  });

  it("out-of-range / non-integer / non-finite numbers rejected", () => {
    for (const bad of [-1, 100000, 1.5, "10", true, null,
      Number.NaN, Number.POSITIVE_INFINITY]) {
      const c = good(); c.sequence_count = bad as never;
      expect(validateDownloadSequenceClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 1025, 2.5, "100", false]) {
      const c = good(); c.max_sequence_mb = bad as never;
      expect(validateDownloadSequenceClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 3651, 1.5, "365", false]) {
      const c = good(); c.snapshot_retention_days = bad as never;
      expect(validateDownloadSequenceClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 3, 1.5, "1", null]) {
      const c = good(); c.columns = bad as never;
      expect(validateDownloadSequenceClaim(c).ok).toBe(false);
    }
    const format = good(); format.sequence_mode = "Markdown";
    expect(validateDownloadSequenceClaim(format).ok).toBe(false);
    const scope = good(); scope.sequence_scope = "Knowledge";
    expect(validateDownloadSequenceClaim(scope).ok).toBe(false);
  });

  it("non-boolean switches, locked active and open sequence rejected", () => {
    for (const k of ["enabled", "example_data", "show_example_label",
      "integrity_check_required", "encryption_required", "official_bite_required",
      "sequence_opened", "sequence_available"] as const) {
      const c = good(); c[k] = 1 as never;
      expect(validateDownloadSequenceClaim(c).ok).toBe(false);
    }
    const locked = good();
    locked.active_section = "sequence-view";
    expect(validateDownloadSequenceClaim(locked).defects)
      .toContain("active-section-locked");
    const open = good();
    open.sections[3].locked = false;
    expect(validateDownloadSequenceClaim(open).defects)
      .toContain("sequence-view-not-locked");
    const unknown = good();
    unknown.active_section = "Cold-Overview";
    expect(validateDownloadSequenceClaim(unknown).ok).toBe(false);
    const history = good();
    history.active_section = "sequence-check";
    expect(validateDownloadSequenceClaim(history).ok).toBe(true);
  });

  it("example/labels/opened/judgment pinned, counts reconcile", () => {
    const real = good(); real.data_source = "real-brain";
    expect(validateDownloadSequenceClaim(real).defects)
      .toContain("data-source-not-example");
    const hidden = good(); hidden.show_example_label = false;
    expect(validateDownloadSequenceClaim(hidden).defects)
      .toContain("example-label-hidden");
    const noLabels = good(); noLabels.integrity_check_required = false;
    expect(validateDownloadSequenceClaim(noLabels).defects)
      .toContain("sequence-check-not-required");
    const noConfirm = good(); noConfirm.confirmation_required = false;
    expect(validateDownloadSequenceClaim(noConfirm).defects)
      .toContain("confirmation-not-required");
    const noEnc = good(); noEnc.encryption_required = false;
    const keyStored = good(); keyStored.sequence_continuous_required = false;
    expect(validateDownloadSequenceClaim(keyStored).defects).toContain("sequence-not-continuous");
    const mismatchBlocks = good(); mismatchBlocks.sequence_break_blocks_required = false;
    expect(validateDownloadSequenceClaim(mismatchBlocks).defects).toContain("sequence-break-not-blocking");
    const plain = good(); plain.auto_sequence_opened = true;
    expect(validateDownloadSequenceClaim(plain).defects).toContain("auto-sequence-opened");
    const sampling = good(); sampling.gap_ignored_opened = true;
    expect(validateDownloadSequenceClaim(sampling).defects).toContain("gap-ignored-opened");
    for (const k of ["sequence_start_one_required","sequence_unique_required","sequence_monotonic_required","sequence_contiguous_required","sequence_no_reuse_required","sequence_gap_blocks_required"] as const) {
      const c = good(); c[k] = false;
      expect(validateDownloadSequenceClaim(c).ok).toBe(false);
    }
    for (const k of ["sequence_reuse_opened","sequence_reorder_opened"] as const) {
      const c = good(); c[k] = true;
      expect(validateDownloadSequenceClaim(c).ok).toBe(false);
    }
    expect(downloadSequenceSummary(good())).toContain("序号须起于1");
    expect(downloadSequenceSummary(good())).toContain("序号不复用不重排");
    const noAnchor = good(); noAnchor.sequence_anchor_required = false;
    expect(validateDownloadSequenceClaim(noAnchor).defects).toContain("sequence-anchor-not-required");
    const noPrev = good(); noPrev.sequence_prev_hash_required = false;
    expect(validateDownloadSequenceClaim(noPrev).defects).toContain("sequence-prev-hash-not-required");
    expect(validateDownloadSequenceClaim(noEnc).defects)
      .toContain("encryption-not-required");
    const noBite = good(); noBite.official_bite_required = false;
    expect(validateDownloadSequenceClaim(noBite).defects)
      .toContain("official-bite-not-required");
    const judged = good(); judged.judgment = "pass";
    expect(validateDownloadSequenceClaim(judged).defects)
      .toContain("judgment-not-pending");
    const opened = good(); opened.sequence_opened = true;
    expect(validateDownloadSequenceClaim(opened).defects)
      .toContain("sequence-claimed-opened");
    const upload = good(); upload.sequence_available = true;
    expect(validateDownloadSequenceClaim(upload).defects)
      .toContain("sequence-claimed-available");
    const mismatch = good();
    mismatch.sequence_count = 10;
    mismatch.sequenced_count = 3;
    mismatch.pending_count = 3;
    mismatch.file_count = 3;
    expect(validateDownloadSequenceClaim(mismatch).defects)
      .toContain("sequenced-plus-pending-mismatch");
    const excessFiles = good();
    excessFiles.sequence_count = 1; excessFiles.pending_count = 1;
    excessFiles.file_count = 1;
    expect(validateDownloadSequenceClaim(excessFiles).defects)
      .toContain("files-exceed-sequenced");
    const noFiles = good();
    noFiles.sequence_count = 2; noFiles.sequenced_count = 2;
    expect(validateDownloadSequenceClaim(noFiles).defects)
      .toContain("sequenced-without-files");
    const off = good();
    off.enabled = false;
    off.sequence_count = 1; off.pending_count = 1;
    expect(validateDownloadSequenceClaim(off).ok).toBe(false);
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    for (const [k, v] of [["facade_ready", true], ["accepted", true],
      ["purchasable", true], ["price", 0], ["price", 9.9]] as const) {
      const c = good(); c[k] = v as never;
      expect(validateDownloadSequenceClaim(c).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys rejected", () => {
    const missing = good() as unknown as Record<string, unknown>;
    delete missing.sequence_count;
    expect(validateDownloadSequenceClaim(missing).ok).toBe(false);
    const extra = { ...good(), extra_key: 1 };
    expect(validateDownloadSequenceClaim(extra).ok).toBe(false);
    const homo = { ...good(), ["аccepted"]: false };
    expect(validateDownloadSequenceClaim(homo).ok).toBe(false);
    const homoT = { ...good(), ["confіrm_count"]: 0 };
    expect(validateDownloadSequenceClaim(homoT).ok).toBe(false);
    const homoD = { ...good(), ["ԁownload_sequence_opened"]: false };
    expect(validateDownloadSequenceClaim(homoD).ok).toBe(false);
    const zw = { ...good(), ["sequence_count​"]: 0 };
    expect(validateDownloadSequenceClaim(zw).ok).toBe(false);
    const fw = { ...good(), ["ｓnapshot_count"]: 0 };
    expect(validateDownloadSequenceClaim(fw).ok).toBe(false);
    const sym = { ...good(), [Symbol("x")]: 1 };
    expect(validateDownloadSequenceClaim(sym).ok).toBe(false);
    const entryBad = good();
    (entryBad.sections[0] as unknown as Record<string, unknown>)["lоcked"] = false;
    expect(validateDownloadSequenceClaim(entryBad).ok).toBe(false);
  });

  it("section order/labels/count pinned", () => {
    const swapped = good();
    [swapped.sections[0], swapped.sections[1]] =
      [swapped.sections[1], swapped.sections[0]];
    expect(validateDownloadSequenceClaim(swapped).ok).toBe(false);
    const relabel = good();
    relabel.sections[2].label_zh = "记录";
    expect(validateDownloadSequenceClaim(relabel).ok).toBe(false);
    const short = good();
    short.sections = short.sections.slice(0, 3);
    expect(validateDownloadSequenceClaim(short).ok).toBe(false);
  });

  it("non-object fail-closed, disabled empty layout/summary", () => {
    for (const bad of [null, 42, "x", [], true]) {
      expect(validateDownloadSequenceClaim(bad).ok).toBe(false);
    }
    const off = good(); off.enabled = false;
    expect(validateDownloadSequenceClaim(off).ok).toBe(true);
    expect(downloadSequenceLayout(off)).toEqual([]);
    expect(downloadSequenceSummary(off)).toBe("");
    expect(downloadSequenceLayout(null)).toEqual([]);
    expect(downloadSequenceSummary("x")).toBe("");
  });

  it("plan strict opts, pending recomputed, reducedMotion", () => {
    const p = planCockpitDownloadSequence({
      sequenceCount: 25, sequencedCount: 10, fileCount: 10,
      sequenceMode: "point-in-time", sequenceScope: "user-data", snapshotRetentionDays: 900, columns: 2,
    });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.claim.pending_count).toBe(15);
      expect(p.summary_zh).toContain("待处理 15");
      expect(p.summary_zh).toContain("下载序号未开通");
      expect(p.price).toBeNull();
      expect(p.purchasable).toBe(false);
    }
    expect(planCockpitDownloadSequence(
      { sequenceCount: 2, sequencedCount: 5, fileCount: 5 }).ok)
      .toBe(false);
    expect(planCockpitDownloadSequence(
      { sequenceCount: 5, sequencedCount: 5 }).ok).toBe(false);
    expect(planCockpitDownloadSequence(
      { sequenceCount: 5, fileCount: 1 }).ok).toBe(false);
    expect(planCockpitDownloadSequence(
      { bogus: 1 } as never).ok).toBe(false);
    expect(planCockpitDownloadSequence(
      { reducedMotion: 1 } as never).ok).toBe(false);
    const still = planCockpitDownloadSequence(
      { sequenceCount: 10, sequencedCount: 10, fileCount: 10,
        reducedMotion: true });
    expect(still.ok).toBe(true);
    if (still.ok) {
      expect(still.layout).toEqual([]);
      expect(still.claim.sequence_count).toBe(0);
      expect(still.claim.file_count).toBe(0);
    }
  });
  it("lifecycle pins: source checked, point copies<=2, no future point, 30d recovery", () => {
    for (const k of ["immutable_purchased", "delete_source_after_sequence", "overwrite_existing"] as const) {
      const c = good(); c[k] = true;
      expect(validateDownloadSequenceClaim(c).ok).toBe(false);
    }
    for (const k of ["source_retained", "export_offered",
      "configurable", "encryption_required", "sequence_continuous_required", "sequence_break_blocks_required", "sequence_anchor_required", "sequence_prev_hash_required"] as const) {
      const c = good(); c[k] = false;
      expect(validateDownloadSequenceClaim(c).ok).toBe(false);
    }
    const excess = good(); excess.sequence_copy_count = 3;
    expect(validateDownloadSequenceClaim(excess).ok).toBe(false);
    const noChecksumed = good(); noChecksumed.sequence_copy_count = 1;
    expect(validateDownloadSequenceClaim(noChecksumed).defects)
      .toContain("sequence-copy-without-sequenced");
    const rec = good(); rec.recovery_window_days = 29;
    expect(validateDownloadSequenceClaim(rec).ok).toBe(false);
    const tg = good(); tg.storage_provider = "telegram";
    expect(validateDownloadSequenceClaim(tg).defects)
      .toContain("storage-provider-not-cloudflare-r2");
    const gh = good(); gh.storage_provider = "github";
    expect(validateDownloadSequenceClaim(gh).ok).toBe(false);
    const wh = good(); wh.warehouse_created = true;
    expect(validateDownloadSequenceClaim(wh).defects)
      .toContain("warehouse-claimed-created");
    const nod = good(); nod.real_creation_requires_james_nod = false;
    expect(validateDownloadSequenceClaim(nod).defects)
      .toContain("real-creation-nod-not-pinned");
    expect(planCockpitDownloadSequence(
      { sequenceCount: 2, sequencedCount: 2, fileCount: 2, sequenceCopyCount: 2 }).ok).toBe(true);
    expect(planCockpitDownloadSequence(
      { sequenceCopyCount: 3 }).ok).toBe(false);
    const future = good(); future.future_point_allowed = true;
    expect(validateDownloadSequenceClaim(future).defects)
      .toContain("future-point-claimed-allowed");
    const noPoint = good(); noPoint.point_in_time_required = false;
    expect(validateDownloadSequenceClaim(noPoint).defects)
      .toContain("point-in-time-not-required");
    const old = good(); old.sequence_age_days = 366;
    expect(validateDownloadSequenceClaim(old).defects)
      .toContain("point-older-than-retention");
    const neg = good(); neg.sequence_age_days = -1;
    expect(validateDownloadSequenceClaim(neg).ok).toBe(false);
    expect(planCockpitDownloadSequence({ sequenceAgeDays: 30 }).ok).toBe(true);
    expect(planCockpitDownloadSequence({ sequenceAgeDays: 9999 }).ok).toBe(false);
  });

  it("sequence pct: null without records, exact percent otherwise", () => {
    expect(downloadSequencePct(good())).toBeNull();
    const c = good();
    c.sequence_count = 4; c.sequenced_count = 1; c.pending_count = 3;
    c.file_count = 1;
    expect(validateDownloadSequenceClaim(c).ok).toBe(true);
    expect(downloadSequencePct(c)).toBe(25);
    const bad = good(); bad.sequence_count = 2;
    expect(downloadSequencePct(bad)).toBeNull();
    expect(downloadSequencePct(null)).toBeNull();
  });
});
