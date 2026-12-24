import { describe, expect, it } from "vitest";
import {
  currentDownloadChainClaim,
  downloadChainLayout,
  downloadChainPct,
  downloadChainSummary,
  planCockpitDownloadChain,
  validateDownloadChainClaim,
} from "../../src/lib/cockpit-download-chain-core";

const good = () => structuredClone(currentDownloadChainClaim());

describe("cockpit-download-chain-core strict validation", () => {
  it("current claim passes, layout and summary labelled not-opened", () => {
    expect(validateDownloadChainClaim(good()).ok).toBe(true);
    expect(downloadChainLayout(good())).toEqual(
      [["chain-overview"], ["chain-details"], ["chain-check"]]);
    expect(downloadChainSummary(good())).toContain("链条总览");
    expect(downloadChainSummary(good())).toContain("暂无链条记录");
    expect(downloadChainSummary(good())).toContain("下载链条未开通");
    expect(downloadChainSummary(good())).toContain("R2加密冷仓至多两份");
    expect(downloadChainSummary(good())).toContain("真建仓待点头");
    expect(downloadChainSummary(good())).toContain("判定待补");
    expect(downloadChainSummary(good())).toContain("链条须连续不断不许缺口忽略放行");
    expect(downloadChainSummary(good())).toContain("不自动建链不永久删除");
    expect(downloadChainSummary(good())).toContain("断链须阻断");
    expect(downloadChainSummary(good())).toContain("链首须钉锚点");
    expect(downloadChainSummary(good())).toContain("每环须引用前环哈希");
  });

  it("boundary counts/formats/scopes/columns pass", () => {
    for (const format of ["manual", "scheduled", "point-in-time", "full"]) {
      const c = good(); c.chain_mode = format;
      expect(validateDownloadChainClaim(c).ok).toBe(true);
    }
    for (const scope of ["brain", "user-data", "team", "system"]) {
      const c = good(); c.chain_scope = scope;
      expect(validateDownloadChainClaim(c).ok).toBe(true);
    }
    const c = good();
    c.chain_count = 99999;
    c.linked_count = 99999;
    c.pending_count = 0;
    c.file_count = 99999;
    c.max_chain_mb = 1024;
    c.snapshot_retention_days = 3650;
    c.chain_copy_count = 2;
    c.columns = 2;
    c.sections[0].badge_count = 999;
    expect(validateDownloadChainClaim(c).ok).toBe(true);
    expect(downloadChainLayout(c)).toEqual(
      [["chain-overview", "chain-details"], ["chain-check"]]);
    expect(downloadChainSummary(c)).toContain("示例链条记录 99999");
    const lo = good();
    lo.max_chain_mb = 1;
    lo.snapshot_retention_days = 1;
    expect(validateDownloadChainClaim(lo).ok).toBe(true);
  });

  it("out-of-range / non-integer / non-finite numbers rejected", () => {
    for (const bad of [-1, 100000, 1.5, "10", true, null,
      Number.NaN, Number.POSITIVE_INFINITY]) {
      const c = good(); c.chain_count = bad as never;
      expect(validateDownloadChainClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 1025, 2.5, "100", false]) {
      const c = good(); c.max_chain_mb = bad as never;
      expect(validateDownloadChainClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 3651, 1.5, "365", false]) {
      const c = good(); c.snapshot_retention_days = bad as never;
      expect(validateDownloadChainClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 3, 1.5, "1", null]) {
      const c = good(); c.columns = bad as never;
      expect(validateDownloadChainClaim(c).ok).toBe(false);
    }
    const format = good(); format.chain_mode = "Markdown";
    expect(validateDownloadChainClaim(format).ok).toBe(false);
    const scope = good(); scope.chain_scope = "Knowledge";
    expect(validateDownloadChainClaim(scope).ok).toBe(false);
  });

  it("non-boolean switches, locked active and open chain rejected", () => {
    for (const k of ["enabled", "example_data", "show_example_label",
      "integrity_check_required", "encryption_required", "official_bite_required",
      "chain_opened", "chain_available"] as const) {
      const c = good(); c[k] = 1 as never;
      expect(validateDownloadChainClaim(c).ok).toBe(false);
    }
    const locked = good();
    locked.active_section = "chain-view";
    expect(validateDownloadChainClaim(locked).defects)
      .toContain("active-section-locked");
    const open = good();
    open.sections[3].locked = false;
    expect(validateDownloadChainClaim(open).defects)
      .toContain("chain-view-not-locked");
    const unknown = good();
    unknown.active_section = "Cold-Overview";
    expect(validateDownloadChainClaim(unknown).ok).toBe(false);
    const history = good();
    history.active_section = "chain-check";
    expect(validateDownloadChainClaim(history).ok).toBe(true);
  });

  it("example/labels/opened/judgment pinned, counts reconcile", () => {
    const real = good(); real.data_source = "real-brain";
    expect(validateDownloadChainClaim(real).defects)
      .toContain("data-source-not-example");
    const hidden = good(); hidden.show_example_label = false;
    expect(validateDownloadChainClaim(hidden).defects)
      .toContain("example-label-hidden");
    const noLabels = good(); noLabels.integrity_check_required = false;
    expect(validateDownloadChainClaim(noLabels).defects)
      .toContain("chain-check-not-required");
    const noConfirm = good(); noConfirm.confirmation_required = false;
    expect(validateDownloadChainClaim(noConfirm).defects)
      .toContain("confirmation-not-required");
    const noEnc = good(); noEnc.encryption_required = false;
    const keyStored = good(); keyStored.chain_continuous_required = false;
    expect(validateDownloadChainClaim(keyStored).defects).toContain("chain-not-continuous");
    const mismatchBlocks = good(); mismatchBlocks.chain_break_blocks_required = false;
    expect(validateDownloadChainClaim(mismatchBlocks).defects).toContain("chain-break-not-blocking");
    const plain = good(); plain.auto_chain_opened = true;
    expect(validateDownloadChainClaim(plain).defects).toContain("auto-chain-opened");
    const sampling = good(); sampling.gap_ignored_opened = true;
    expect(validateDownloadChainClaim(sampling).defects).toContain("gap-ignored-opened");
    const noAnchor = good(); noAnchor.chain_anchor_required = false;
    expect(validateDownloadChainClaim(noAnchor).defects).toContain("chain-anchor-not-required");
    const noPrev = good(); noPrev.chain_prev_hash_required = false;
    expect(validateDownloadChainClaim(noPrev).defects).toContain("chain-prev-hash-not-required");
    expect(validateDownloadChainClaim(noEnc).defects)
      .toContain("encryption-not-required");
    const noBite = good(); noBite.official_bite_required = false;
    expect(validateDownloadChainClaim(noBite).defects)
      .toContain("official-bite-not-required");
    const judged = good(); judged.judgment = "pass";
    expect(validateDownloadChainClaim(judged).defects)
      .toContain("judgment-not-pending");
    const opened = good(); opened.chain_opened = true;
    expect(validateDownloadChainClaim(opened).defects)
      .toContain("chain-claimed-opened");
    const upload = good(); upload.chain_available = true;
    expect(validateDownloadChainClaim(upload).defects)
      .toContain("chain-claimed-available");
    const mismatch = good();
    mismatch.chain_count = 10;
    mismatch.linked_count = 3;
    mismatch.pending_count = 3;
    mismatch.file_count = 3;
    expect(validateDownloadChainClaim(mismatch).defects)
      .toContain("linked-plus-pending-mismatch");
    const excessFiles = good();
    excessFiles.chain_count = 1; excessFiles.pending_count = 1;
    excessFiles.file_count = 1;
    expect(validateDownloadChainClaim(excessFiles).defects)
      .toContain("files-exceed-linked");
    const noFiles = good();
    noFiles.chain_count = 2; noFiles.linked_count = 2;
    expect(validateDownloadChainClaim(noFiles).defects)
      .toContain("linked-without-files");
    const off = good();
    off.enabled = false;
    off.chain_count = 1; off.pending_count = 1;
    expect(validateDownloadChainClaim(off).ok).toBe(false);
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    for (const [k, v] of [["facade_ready", true], ["accepted", true],
      ["purchasable", true], ["price", 0], ["price", 9.9]] as const) {
      const c = good(); c[k] = v as never;
      expect(validateDownloadChainClaim(c).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys rejected", () => {
    const missing = good() as unknown as Record<string, unknown>;
    delete missing.chain_count;
    expect(validateDownloadChainClaim(missing).ok).toBe(false);
    const extra = { ...good(), extra_key: 1 };
    expect(validateDownloadChainClaim(extra).ok).toBe(false);
    const homo = { ...good(), ["аccepted"]: false };
    expect(validateDownloadChainClaim(homo).ok).toBe(false);
    const homoT = { ...good(), ["confіrm_count"]: 0 };
    expect(validateDownloadChainClaim(homoT).ok).toBe(false);
    const homoD = { ...good(), ["ԁownload_chain_opened"]: false };
    expect(validateDownloadChainClaim(homoD).ok).toBe(false);
    const zw = { ...good(), ["chain_count​"]: 0 };
    expect(validateDownloadChainClaim(zw).ok).toBe(false);
    const fw = { ...good(), ["ｓnapshot_count"]: 0 };
    expect(validateDownloadChainClaim(fw).ok).toBe(false);
    const sym = { ...good(), [Symbol("x")]: 1 };
    expect(validateDownloadChainClaim(sym).ok).toBe(false);
    const entryBad = good();
    (entryBad.sections[0] as unknown as Record<string, unknown>)["lоcked"] = false;
    expect(validateDownloadChainClaim(entryBad).ok).toBe(false);
  });

  it("section order/labels/count pinned", () => {
    const swapped = good();
    [swapped.sections[0], swapped.sections[1]] =
      [swapped.sections[1], swapped.sections[0]];
    expect(validateDownloadChainClaim(swapped).ok).toBe(false);
    const relabel = good();
    relabel.sections[2].label_zh = "记录";
    expect(validateDownloadChainClaim(relabel).ok).toBe(false);
    const short = good();
    short.sections = short.sections.slice(0, 3);
    expect(validateDownloadChainClaim(short).ok).toBe(false);
  });

  it("non-object fail-closed, disabled empty layout/summary", () => {
    for (const bad of [null, 42, "x", [], true]) {
      expect(validateDownloadChainClaim(bad).ok).toBe(false);
    }
    const off = good(); off.enabled = false;
    expect(validateDownloadChainClaim(off).ok).toBe(true);
    expect(downloadChainLayout(off)).toEqual([]);
    expect(downloadChainSummary(off)).toBe("");
    expect(downloadChainLayout(null)).toEqual([]);
    expect(downloadChainSummary("x")).toBe("");
  });

  it("plan strict opts, pending recomputed, reducedMotion", () => {
    const p = planCockpitDownloadChain({
      chainCount: 25, linkedCount: 10, fileCount: 10,
      chainMode: "point-in-time", chainScope: "user-data", snapshotRetentionDays: 900, columns: 2,
    });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.claim.pending_count).toBe(15);
      expect(p.summary_zh).toContain("待处理 15");
      expect(p.summary_zh).toContain("下载链条未开通");
      expect(p.price).toBeNull();
      expect(p.purchasable).toBe(false);
    }
    expect(planCockpitDownloadChain(
      { chainCount: 2, linkedCount: 5, fileCount: 5 }).ok)
      .toBe(false);
    expect(planCockpitDownloadChain(
      { chainCount: 5, linkedCount: 5 }).ok).toBe(false);
    expect(planCockpitDownloadChain(
      { chainCount: 5, fileCount: 1 }).ok).toBe(false);
    expect(planCockpitDownloadChain(
      { bogus: 1 } as never).ok).toBe(false);
    expect(planCockpitDownloadChain(
      { reducedMotion: 1 } as never).ok).toBe(false);
    const still = planCockpitDownloadChain(
      { chainCount: 10, linkedCount: 10, fileCount: 10,
        reducedMotion: true });
    expect(still.ok).toBe(true);
    if (still.ok) {
      expect(still.layout).toEqual([]);
      expect(still.claim.chain_count).toBe(0);
      expect(still.claim.file_count).toBe(0);
    }
  });
  it("lifecycle pins: source checked, point copies<=2, no future point, 30d recovery", () => {
    for (const k of ["immutable_purchased", "delete_source_after_chain", "overwrite_existing"] as const) {
      const c = good(); c[k] = true;
      expect(validateDownloadChainClaim(c).ok).toBe(false);
    }
    for (const k of ["source_retained", "export_offered",
      "configurable", "encryption_required", "chain_continuous_required", "chain_break_blocks_required", "chain_anchor_required", "chain_prev_hash_required"] as const) {
      const c = good(); c[k] = false;
      expect(validateDownloadChainClaim(c).ok).toBe(false);
    }
    const excess = good(); excess.chain_copy_count = 3;
    expect(validateDownloadChainClaim(excess).ok).toBe(false);
    const noChecksumed = good(); noChecksumed.chain_copy_count = 1;
    expect(validateDownloadChainClaim(noChecksumed).defects)
      .toContain("chain-copy-without-linked");
    const rec = good(); rec.recovery_window_days = 29;
    expect(validateDownloadChainClaim(rec).ok).toBe(false);
    const tg = good(); tg.storage_provider = "telegram";
    expect(validateDownloadChainClaim(tg).defects)
      .toContain("storage-provider-not-cloudflare-r2");
    const gh = good(); gh.storage_provider = "github";
    expect(validateDownloadChainClaim(gh).ok).toBe(false);
    const wh = good(); wh.warehouse_created = true;
    expect(validateDownloadChainClaim(wh).defects)
      .toContain("warehouse-claimed-created");
    const nod = good(); nod.real_creation_requires_james_nod = false;
    expect(validateDownloadChainClaim(nod).defects)
      .toContain("real-creation-nod-not-pinned");
    expect(planCockpitDownloadChain(
      { chainCount: 2, linkedCount: 2, fileCount: 2, chainCopyCount: 2 }).ok).toBe(true);
    expect(planCockpitDownloadChain(
      { chainCopyCount: 3 }).ok).toBe(false);
    const future = good(); future.future_point_allowed = true;
    expect(validateDownloadChainClaim(future).defects)
      .toContain("future-point-claimed-allowed");
    const noPoint = good(); noPoint.point_in_time_required = false;
    expect(validateDownloadChainClaim(noPoint).defects)
      .toContain("point-in-time-not-required");
    const old = good(); old.chain_age_days = 366;
    expect(validateDownloadChainClaim(old).defects)
      .toContain("point-older-than-retention");
    const neg = good(); neg.chain_age_days = -1;
    expect(validateDownloadChainClaim(neg).ok).toBe(false);
    expect(planCockpitDownloadChain({ chainAgeDays: 30 }).ok).toBe(true);
    expect(planCockpitDownloadChain({ chainAgeDays: 9999 }).ok).toBe(false);
  });

  it("chain pct: null without records, exact percent otherwise", () => {
    expect(downloadChainPct(good())).toBeNull();
    const c = good();
    c.chain_count = 4; c.linked_count = 1; c.pending_count = 3;
    c.file_count = 1;
    expect(validateDownloadChainClaim(c).ok).toBe(true);
    expect(downloadChainPct(c)).toBe(25);
    const bad = good(); bad.chain_count = 2;
    expect(downloadChainPct(bad)).toBeNull();
    expect(downloadChainPct(null)).toBeNull();
  });
});
