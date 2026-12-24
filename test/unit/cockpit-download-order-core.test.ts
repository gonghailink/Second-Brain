import { describe, expect, it } from "vitest";
import {
  currentDownloadOrderClaim,
  downloadOrderLayout,
  downloadOrderPct,
  downloadOrderSummary,
  planCockpitDownloadOrder,
  validateDownloadOrderClaim,
} from "../../src/lib/cockpit-download-order-core";

const good = () => structuredClone(currentDownloadOrderClaim());

describe("cockpit-download-order-core strict validation", () => {
  it("current claim passes, layout and summary labelled not-opened", () => {
    expect(validateDownloadOrderClaim(good()).ok).toBe(true);
    expect(downloadOrderLayout(good())).toEqual(
      [["order-overview"], ["order-details"], ["order-check"]]);
    expect(downloadOrderSummary(good())).toContain("顺序总览");
    expect(downloadOrderSummary(good())).toContain("暂无顺序记录");
    expect(downloadOrderSummary(good())).toContain("下载顺序未开通");
    expect(downloadOrderSummary(good())).toContain("R2加密冷仓至多两份");
    expect(downloadOrderSummary(good())).toContain("真建仓待点头");
    expect(downloadOrderSummary(good())).toContain("判定待补");
    expect(downloadOrderSummary(good())).toContain("顺序须连续不断不许缺口忽略放行");
    expect(downloadOrderSummary(good())).toContain("不自动建顺序不永久删除");
    expect(downloadOrderSummary(good())).toContain("断序须阻断");
    expect(downloadOrderSummary(good())).toContain("首项须钉锚点");
    expect(downloadOrderSummary(good())).toContain("每项须引用前项哈希");
  });

  it("boundary counts/formats/scopes/columns pass", () => {
    for (const format of ["manual", "scheduled", "point-in-time", "full"]) {
      const c = good(); c.order_mode = format;
      expect(validateDownloadOrderClaim(c).ok).toBe(true);
    }
    for (const scope of ["brain", "user-data", "team", "system"]) {
      const c = good(); c.order_scope = scope;
      expect(validateDownloadOrderClaim(c).ok).toBe(true);
    }
    const c = good();
    c.order_count = 99999;
    c.ordered_count = 99999;
    c.pending_count = 0;
    c.file_count = 99999;
    c.max_order_mb = 1024;
    c.snapshot_retention_days = 3650;
    c.order_copy_count = 2;
    c.columns = 2;
    c.sections[0].badge_count = 999;
    expect(validateDownloadOrderClaim(c).ok).toBe(true);
    expect(downloadOrderLayout(c)).toEqual(
      [["order-overview", "order-details"], ["order-check"]]);
    expect(downloadOrderSummary(c)).toContain("示例顺序记录 99999");
    const lo = good();
    lo.max_order_mb = 1;
    lo.snapshot_retention_days = 1;
    expect(validateDownloadOrderClaim(lo).ok).toBe(true);
  });

  it("out-of-range / non-integer / non-finite numbers rejected", () => {
    for (const bad of [-1, 100000, 1.5, "10", true, null,
      Number.NaN, Number.POSITIVE_INFINITY]) {
      const c = good(); c.order_count = bad as never;
      expect(validateDownloadOrderClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 1025, 2.5, "100", false]) {
      const c = good(); c.max_order_mb = bad as never;
      expect(validateDownloadOrderClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 3651, 1.5, "365", false]) {
      const c = good(); c.snapshot_retention_days = bad as never;
      expect(validateDownloadOrderClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 3, 1.5, "1", null]) {
      const c = good(); c.columns = bad as never;
      expect(validateDownloadOrderClaim(c).ok).toBe(false);
    }
    const format = good(); format.order_mode = "Markdown";
    expect(validateDownloadOrderClaim(format).ok).toBe(false);
    const scope = good(); scope.order_scope = "Knowledge";
    expect(validateDownloadOrderClaim(scope).ok).toBe(false);
  });

  it("non-boolean switches, locked active and open order rejected", () => {
    for (const k of ["enabled", "example_data", "show_example_label",
      "integrity_check_required", "encryption_required", "official_bite_required",
      "order_opened", "order_available"] as const) {
      const c = good(); c[k] = 1 as never;
      expect(validateDownloadOrderClaim(c).ok).toBe(false);
    }
    const locked = good();
    locked.active_section = "order-view";
    expect(validateDownloadOrderClaim(locked).defects)
      .toContain("active-section-locked");
    const open = good();
    open.sections[3].locked = false;
    expect(validateDownloadOrderClaim(open).defects)
      .toContain("order-view-not-locked");
    const unknown = good();
    unknown.active_section = "Cold-Overview";
    expect(validateDownloadOrderClaim(unknown).ok).toBe(false);
    const history = good();
    history.active_section = "order-check";
    expect(validateDownloadOrderClaim(history).ok).toBe(true);
  });

  it("example/labels/opened/judgment pinned, counts reconcile", () => {
    const real = good(); real.data_source = "real-brain";
    expect(validateDownloadOrderClaim(real).defects)
      .toContain("data-source-not-example");
    const hidden = good(); hidden.show_example_label = false;
    expect(validateDownloadOrderClaim(hidden).defects)
      .toContain("example-label-hidden");
    const noLabels = good(); noLabels.integrity_check_required = false;
    expect(validateDownloadOrderClaim(noLabels).defects)
      .toContain("order-check-not-required");
    const noConfirm = good(); noConfirm.confirmation_required = false;
    expect(validateDownloadOrderClaim(noConfirm).defects)
      .toContain("confirmation-not-required");
    const noEnc = good(); noEnc.encryption_required = false;
    const keyStored = good(); keyStored.order_continuous_required = false;
    expect(validateDownloadOrderClaim(keyStored).defects).toContain("order-not-continuous");
    const mismatchBlocks = good(); mismatchBlocks.order_break_blocks_required = false;
    expect(validateDownloadOrderClaim(mismatchBlocks).defects).toContain("order-break-not-blocking");
    const plain = good(); plain.auto_order_opened = true;
    expect(validateDownloadOrderClaim(plain).defects).toContain("auto-order-opened");
    const sampling = good(); sampling.gap_ignored_opened = true;
    expect(validateDownloadOrderClaim(sampling).defects).toContain("gap-ignored-opened");
    for (const k of ["order_start_one_required","order_unique_required","order_monotonic_required","order_contiguous_required","order_no_reuse_required","order_gap_blocks_required"] as const) {
      const c = good(); c[k] = false;
      expect(validateDownloadOrderClaim(c).ok).toBe(false);
    }
    for (const k of ["order_stable_required","order_fixed_required","order_tiebreak_required","order_direction_pinned_required","order_compare_required","order_mismatch_blocks_required"] as const) {
      const c = good(); c[k] = false;
      expect(validateDownloadOrderClaim(c).ok).toBe(false);
    }
    for (const k of ["order_reuse_opened","order_reorder_opened","queue_jump_opened","silent_reorder_opened","order_reverse_ignored_opened"] as const) {
      const c = good(); c[k] = true;
      expect(validateDownloadOrderClaim(c).ok).toBe(false);
    }
    expect(downloadOrderSummary(good())).toContain("顺序须起于1");
    expect(downloadOrderSummary(good())).toContain("顺序不复用不重排");
    expect(downloadOrderSummary(good())).toContain("须稳定排序");
    expect(downloadOrderSummary(good())).toContain("同键须决胜规则");
    expect(downloadOrderSummary(good())).toContain("方向须钉死");
    expect(downloadOrderSummary(good())).toContain("不许插队");
    expect(downloadOrderSummary(good())).toContain("顺序不符须阻断");
    expect(downloadOrderSummary(good())).toContain("不静默重排");
    const noAnchor = good(); noAnchor.order_anchor_required = false;
    expect(validateDownloadOrderClaim(noAnchor).defects).toContain("order-anchor-not-required");
    const noPrev = good(); noPrev.order_prev_hash_required = false;
    expect(validateDownloadOrderClaim(noPrev).defects).toContain("order-prev-hash-not-required");
    expect(validateDownloadOrderClaim(noEnc).defects)
      .toContain("encryption-not-required");
    const noBite = good(); noBite.official_bite_required = false;
    expect(validateDownloadOrderClaim(noBite).defects)
      .toContain("official-bite-not-required");
    const judged = good(); judged.judgment = "pass";
    expect(validateDownloadOrderClaim(judged).defects)
      .toContain("judgment-not-pending");
    const opened = good(); opened.order_opened = true;
    expect(validateDownloadOrderClaim(opened).defects)
      .toContain("order-claimed-opened");
    const upload = good(); upload.order_available = true;
    expect(validateDownloadOrderClaim(upload).defects)
      .toContain("order-claimed-available");
    const mismatch = good();
    mismatch.order_count = 10;
    mismatch.ordered_count = 3;
    mismatch.pending_count = 3;
    mismatch.file_count = 3;
    expect(validateDownloadOrderClaim(mismatch).defects)
      .toContain("ordered-plus-pending-mismatch");
    const excessFiles = good();
    excessFiles.order_count = 1; excessFiles.pending_count = 1;
    excessFiles.file_count = 1;
    expect(validateDownloadOrderClaim(excessFiles).defects)
      .toContain("files-exceed-ordered");
    const noFiles = good();
    noFiles.order_count = 2; noFiles.ordered_count = 2;
    expect(validateDownloadOrderClaim(noFiles).defects)
      .toContain("ordered-without-files");
    const off = good();
    off.enabled = false;
    off.order_count = 1; off.pending_count = 1;
    expect(validateDownloadOrderClaim(off).ok).toBe(false);
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    for (const [k, v] of [["facade_ready", true], ["accepted", true],
      ["purchasable", true], ["price", 0], ["price", 9.9]] as const) {
      const c = good(); c[k] = v as never;
      expect(validateDownloadOrderClaim(c).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys rejected", () => {
    const missing = good() as unknown as Record<string, unknown>;
    delete missing.order_count;
    expect(validateDownloadOrderClaim(missing).ok).toBe(false);
    const extra = { ...good(), extra_key: 1 };
    expect(validateDownloadOrderClaim(extra).ok).toBe(false);
    const homo = { ...good(), ["аccepted"]: false };
    expect(validateDownloadOrderClaim(homo).ok).toBe(false);
    const homoT = { ...good(), ["confіrm_count"]: 0 };
    expect(validateDownloadOrderClaim(homoT).ok).toBe(false);
    const homoD = { ...good(), ["ԁownload_order_opened"]: false };
    expect(validateDownloadOrderClaim(homoD).ok).toBe(false);
    const zw = { ...good(), ["order_count​"]: 0 };
    expect(validateDownloadOrderClaim(zw).ok).toBe(false);
    const fw = { ...good(), ["ｓnapshot_count"]: 0 };
    expect(validateDownloadOrderClaim(fw).ok).toBe(false);
    const sym = { ...good(), [Symbol("x")]: 1 };
    expect(validateDownloadOrderClaim(sym).ok).toBe(false);
    const entryBad = good();
    (entryBad.sections[0] as unknown as Record<string, unknown>)["lоcked"] = false;
    expect(validateDownloadOrderClaim(entryBad).ok).toBe(false);
  });

  it("section order/labels/count pinned", () => {
    const swapped = good();
    [swapped.sections[0], swapped.sections[1]] =
      [swapped.sections[1], swapped.sections[0]];
    expect(validateDownloadOrderClaim(swapped).ok).toBe(false);
    const relabel = good();
    relabel.sections[2].label_zh = "记录";
    expect(validateDownloadOrderClaim(relabel).ok).toBe(false);
    const short = good();
    short.sections = short.sections.slice(0, 3);
    expect(validateDownloadOrderClaim(short).ok).toBe(false);
  });

  it("non-object fail-closed, disabled empty layout/summary", () => {
    for (const bad of [null, 42, "x", [], true]) {
      expect(validateDownloadOrderClaim(bad).ok).toBe(false);
    }
    const off = good(); off.enabled = false;
    expect(validateDownloadOrderClaim(off).ok).toBe(true);
    expect(downloadOrderLayout(off)).toEqual([]);
    expect(downloadOrderSummary(off)).toBe("");
    expect(downloadOrderLayout(null)).toEqual([]);
    expect(downloadOrderSummary("x")).toBe("");
  });

  it("plan strict opts, pending recomputed, reducedMotion", () => {
    const p = planCockpitDownloadOrder({
      orderCount: 25, orderedCount: 10, fileCount: 10,
      orderMode: "point-in-time", orderScope: "user-data", snapshotRetentionDays: 900, columns: 2,
    });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.claim.pending_count).toBe(15);
      expect(p.summary_zh).toContain("待处理 15");
      expect(p.summary_zh).toContain("下载顺序未开通");
      expect(p.price).toBeNull();
      expect(p.purchasable).toBe(false);
    }
    expect(planCockpitDownloadOrder(
      { orderCount: 2, orderedCount: 5, fileCount: 5 }).ok)
      .toBe(false);
    expect(planCockpitDownloadOrder(
      { orderCount: 5, orderedCount: 5 }).ok).toBe(false);
    expect(planCockpitDownloadOrder(
      { orderCount: 5, fileCount: 1 }).ok).toBe(false);
    expect(planCockpitDownloadOrder(
      { bogus: 1 } as never).ok).toBe(false);
    expect(planCockpitDownloadOrder(
      { reducedMotion: 1 } as never).ok).toBe(false);
    const still = planCockpitDownloadOrder(
      { orderCount: 10, orderedCount: 10, fileCount: 10,
        reducedMotion: true });
    expect(still.ok).toBe(true);
    if (still.ok) {
      expect(still.layout).toEqual([]);
      expect(still.claim.order_count).toBe(0);
      expect(still.claim.file_count).toBe(0);
    }
  });
  it("lifecycle pins: source checked, point copies<=2, no future point, 30d recovery", () => {
    for (const k of ["immutable_purchased", "delete_source_after_order", "overwrite_existing"] as const) {
      const c = good(); c[k] = true;
      expect(validateDownloadOrderClaim(c).ok).toBe(false);
    }
    for (const k of ["source_retained", "export_offered",
      "configurable", "encryption_required", "order_continuous_required", "order_break_blocks_required", "order_anchor_required", "order_prev_hash_required"] as const) {
      const c = good(); c[k] = false;
      expect(validateDownloadOrderClaim(c).ok).toBe(false);
    }
    const excess = good(); excess.order_copy_count = 3;
    expect(validateDownloadOrderClaim(excess).ok).toBe(false);
    const noChecksumed = good(); noChecksumed.order_copy_count = 1;
    expect(validateDownloadOrderClaim(noChecksumed).defects)
      .toContain("order-copy-without-ordered");
    const rec = good(); rec.recovery_window_days = 29;
    expect(validateDownloadOrderClaim(rec).ok).toBe(false);
    const tg = good(); tg.storage_provider = "telegram";
    expect(validateDownloadOrderClaim(tg).defects)
      .toContain("storage-provider-not-cloudflare-r2");
    const gh = good(); gh.storage_provider = "github";
    expect(validateDownloadOrderClaim(gh).ok).toBe(false);
    const wh = good(); wh.warehouse_created = true;
    expect(validateDownloadOrderClaim(wh).defects)
      .toContain("warehouse-claimed-created");
    const nod = good(); nod.real_creation_requires_james_nod = false;
    expect(validateDownloadOrderClaim(nod).defects)
      .toContain("real-creation-nod-not-pinned");
    expect(planCockpitDownloadOrder(
      { orderCount: 2, orderedCount: 2, fileCount: 2, orderCopyCount: 2 }).ok).toBe(true);
    expect(planCockpitDownloadOrder(
      { orderCopyCount: 3 }).ok).toBe(false);
    const future = good(); future.future_point_allowed = true;
    expect(validateDownloadOrderClaim(future).defects)
      .toContain("future-point-claimed-allowed");
    const noPoint = good(); noPoint.point_in_time_required = false;
    expect(validateDownloadOrderClaim(noPoint).defects)
      .toContain("point-in-time-not-required");
    const old = good(); old.order_age_days = 366;
    expect(validateDownloadOrderClaim(old).defects)
      .toContain("point-older-than-retention");
    const neg = good(); neg.order_age_days = -1;
    expect(validateDownloadOrderClaim(neg).ok).toBe(false);
    expect(planCockpitDownloadOrder({ orderAgeDays: 30 }).ok).toBe(true);
    expect(planCockpitDownloadOrder({ orderAgeDays: 9999 }).ok).toBe(false);
  });

  it("order pct: null without records, exact percent otherwise", () => {
    expect(downloadOrderPct(good())).toBeNull();
    const c = good();
    c.order_count = 4; c.ordered_count = 1; c.pending_count = 3;
    c.file_count = 1;
    expect(validateDownloadOrderClaim(c).ok).toBe(true);
    expect(downloadOrderPct(c)).toBe(25);
    const bad = good(); bad.order_count = 2;
    expect(downloadOrderPct(bad)).toBeNull();
    expect(downloadOrderPct(null)).toBeNull();
  });
});
