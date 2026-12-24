import { describe, expect, it } from "vitest";
import {
  currentDownloadGenesisClaim,
  downloadGenesisLayout,
  downloadGenesisPct,
  downloadGenesisSummary,
  planCockpitDownloadGenesis,
  validateDownloadGenesisClaim,
} from "../../src/lib/cockpit-download-genesis-core";

const good = () => structuredClone(currentDownloadGenesisClaim());

describe("cockpit-download-genesis-core strict validation", () => {
  it("current claim passes, layout and summary labelled not-opened", () => {
    expect(validateDownloadGenesisClaim(good()).ok).toBe(true);
    expect(downloadGenesisLayout(good())).toEqual(
      [["genesis-overview"], ["genesis-details"], ["genesis-check"]]);
    expect(downloadGenesisSummary(good())).toContain("创世总览");
    expect(downloadGenesisSummary(good())).toContain("暂无创世记录");
    expect(downloadGenesisSummary(good())).toContain("下载创世未开通");
    expect(downloadGenesisSummary(good())).toContain("R2加密冷仓至多两份");
    expect(downloadGenesisSummary(good())).toContain("真建仓待点头");
    expect(downloadGenesisSummary(good())).toContain("判定待补");
    expect(downloadGenesisSummary(good())).toContain("创世须为链首第一环无前环哈希不许改写创世");
    expect(downloadGenesisSummary(good())).toContain("不自动建创世不永久删除");
    expect(downloadGenesisSummary(good())).toContain("创世不匹配须阻断");
    expect(downloadGenesisSummary(good())).toContain("创世须带哈希核对");
    expect(downloadGenesisSummary(good())).toContain("创世不可篡改");
    expect(downloadGenesisSummary(good())).toContain("创世须为链首第一环");
    expect(downloadGenesisSummary(good())).toContain("创世须重算比对");
  });

  it("boundary counts/formats/scopes/columns pass", () => {
    for (const format of ["manual", "scheduled", "point-in-time", "full"]) {
      const c = good(); c.genesis_mode = format;
      expect(validateDownloadGenesisClaim(c).ok).toBe(true);
    }
    for (const scope of ["brain", "user-data", "team", "system"]) {
      const c = good(); c.genesis_scope = scope;
      expect(validateDownloadGenesisClaim(c).ok).toBe(true);
    }
    const c = good();
    c.genesis_count = 99999;
    c.founded_count = 99999;
    c.pending_count = 0;
    c.file_count = 99999;
    c.max_genesis_mb = 1024;
    c.snapshot_retention_days = 3650;
    c.genesis_copy_count = 2;
    c.columns = 2;
    c.sections[0].badge_count = 999;
    expect(validateDownloadGenesisClaim(c).ok).toBe(true);
    expect(downloadGenesisLayout(c)).toEqual(
      [["genesis-overview", "genesis-details"], ["genesis-check"]]);
    expect(downloadGenesisSummary(c)).toContain("示例创世记录 99999");
    const lo = good();
    lo.max_genesis_mb = 1;
    lo.snapshot_retention_days = 1;
    expect(validateDownloadGenesisClaim(lo).ok).toBe(true);
  });

  it("out-of-range / non-integer / non-finite numbers rejected", () => {
    for (const bad of [-1, 100000, 1.5, "10", true, null,
      Number.NaN, Number.POSITIVE_INFINITY]) {
      const c = good(); c.genesis_count = bad as never;
      expect(validateDownloadGenesisClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 1025, 2.5, "100", false]) {
      const c = good(); c.max_genesis_mb = bad as never;
      expect(validateDownloadGenesisClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 3651, 1.5, "365", false]) {
      const c = good(); c.snapshot_retention_days = bad as never;
      expect(validateDownloadGenesisClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 3, 1.5, "1", null]) {
      const c = good(); c.columns = bad as never;
      expect(validateDownloadGenesisClaim(c).ok).toBe(false);
    }
    const format = good(); format.genesis_mode = "Markdown";
    expect(validateDownloadGenesisClaim(format).ok).toBe(false);
    const scope = good(); scope.genesis_scope = "Knowledge";
    expect(validateDownloadGenesisClaim(scope).ok).toBe(false);
  });

  it("non-boolean switches, locked active and open genesis rejected", () => {
    for (const k of ["enabled", "example_data", "show_example_label",
      "integrity_check_required", "encryption_required", "official_bite_required",
      "genesis_opened", "genesis_available"] as const) {
      const c = good(); c[k] = 1 as never;
      expect(validateDownloadGenesisClaim(c).ok).toBe(false);
    }
    const locked = good();
    locked.active_section = "genesis-view";
    expect(validateDownloadGenesisClaim(locked).defects)
      .toContain("active-section-locked");
    const open = good();
    open.sections[3].locked = false;
    expect(validateDownloadGenesisClaim(open).defects)
      .toContain("genesis-view-not-locked");
    const unknown = good();
    unknown.active_section = "Cold-Overview";
    expect(validateDownloadGenesisClaim(unknown).ok).toBe(false);
    const history = good();
    history.active_section = "genesis-check";
    expect(validateDownloadGenesisClaim(history).ok).toBe(true);
  });

  it("example/labels/opened/judgment pinned, counts reconcile", () => {
    const real = good(); real.data_source = "real-brain";
    expect(validateDownloadGenesisClaim(real).defects)
      .toContain("data-source-not-example");
    const hidden = good(); hidden.show_example_label = false;
    expect(validateDownloadGenesisClaim(hidden).defects)
      .toContain("example-label-hidden");
    const noLabels = good(); noLabels.integrity_check_required = false;
    expect(validateDownloadGenesisClaim(noLabels).defects)
      .toContain("genesis-check-not-required");
    const noConfirm = good(); noConfirm.confirmation_required = false;
    expect(validateDownloadGenesisClaim(noConfirm).defects)
      .toContain("confirmation-not-required");
    const noEnc = good(); noEnc.encryption_required = false;
    const keyStored = good(); keyStored.genesis_first_link_required = false;
    expect(validateDownloadGenesisClaim(keyStored).defects).toContain("genesis-not-first-link");
    const prevHash = good(); prevHash.genesis_no_prev_hash_required = false;
    expect(validateDownloadGenesisClaim(prevHash).defects).toContain("genesis-prev-hash-claimed");
    const mismatchBlocks = good(); mismatchBlocks.genesis_mismatch_blocks_required = false;
    expect(validateDownloadGenesisClaim(mismatchBlocks).defects).toContain("genesis-mismatch-not-blocking");
    const plain = good(); plain.auto_genesis_opened = true;
    expect(validateDownloadGenesisClaim(plain).defects).toContain("auto-genesis-opened");
    const sampling = good(); sampling.genesis_rewrite_opened = true;
    expect(validateDownloadGenesisClaim(sampling).defects).toContain("genesis-rewrite-opened");
    const noGenesis = good(); noGenesis.genesis_hash_required = false;
    expect(validateDownloadGenesisClaim(noGenesis).defects).toContain("genesis-hash-not-required");
    const noPrev = good(); noPrev.genesis_recompute_required = false;
    expect(validateDownloadGenesisClaim(noPrev).defects).toContain("genesis-recompute-not-required");
    const mutable = good(); mutable.genesis_immutable_required = false;
    expect(validateDownloadGenesisClaim(mutable).defects).toContain("genesis-not-immutable");
    expect(validateDownloadGenesisClaim(noEnc).defects)
      .toContain("encryption-not-required");
    const noBite = good(); noBite.official_bite_required = false;
    expect(validateDownloadGenesisClaim(noBite).defects)
      .toContain("official-bite-not-required");
    const judged = good(); judged.judgment = "pass";
    expect(validateDownloadGenesisClaim(judged).defects)
      .toContain("judgment-not-pending");
    const opened = good(); opened.genesis_opened = true;
    expect(validateDownloadGenesisClaim(opened).defects)
      .toContain("genesis-claimed-opened");
    const upload = good(); upload.genesis_available = true;
    expect(validateDownloadGenesisClaim(upload).defects)
      .toContain("genesis-claimed-available");
    const mismatch = good();
    mismatch.genesis_count = 10;
    mismatch.founded_count = 3;
    mismatch.pending_count = 3;
    mismatch.file_count = 3;
    expect(validateDownloadGenesisClaim(mismatch).defects)
      .toContain("founded-plus-pending-mismatch");
    const excessFiles = good();
    excessFiles.genesis_count = 1; excessFiles.pending_count = 1;
    excessFiles.file_count = 1;
    expect(validateDownloadGenesisClaim(excessFiles).defects)
      .toContain("files-exceed-founded");
    const noFiles = good();
    noFiles.genesis_count = 2; noFiles.founded_count = 2;
    expect(validateDownloadGenesisClaim(noFiles).defects)
      .toContain("founded-without-files");
    const off = good();
    off.enabled = false;
    off.genesis_count = 1; off.pending_count = 1;
    expect(validateDownloadGenesisClaim(off).ok).toBe(false);
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    for (const [k, v] of [["facade_ready", true], ["accepted", true],
      ["purchasable", true], ["price", 0], ["price", 9.9]] as const) {
      const c = good(); c[k] = v as never;
      expect(validateDownloadGenesisClaim(c).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys rejected", () => {
    const missing = good() as unknown as Record<string, unknown>;
    delete missing.genesis_count;
    expect(validateDownloadGenesisClaim(missing).ok).toBe(false);
    const extra = { ...good(), extra_key: 1 };
    expect(validateDownloadGenesisClaim(extra).ok).toBe(false);
    const homo = { ...good(), ["аccepted"]: false };
    expect(validateDownloadGenesisClaim(homo).ok).toBe(false);
    const homoT = { ...good(), ["confіrm_count"]: 0 };
    expect(validateDownloadGenesisClaim(homoT).ok).toBe(false);
    const homoD = { ...good(), ["ԁownload_genesis_opened"]: false };
    expect(validateDownloadGenesisClaim(homoD).ok).toBe(false);
    const zw = { ...good(), ["genesis_count​"]: 0 };
    expect(validateDownloadGenesisClaim(zw).ok).toBe(false);
    const fw = { ...good(), ["ｓnapshot_count"]: 0 };
    expect(validateDownloadGenesisClaim(fw).ok).toBe(false);
    const sym = { ...good(), [Symbol("x")]: 1 };
    expect(validateDownloadGenesisClaim(sym).ok).toBe(false);
    const entryBad = good();
    (entryBad.sections[0] as unknown as Record<string, unknown>)["lоcked"] = false;
    expect(validateDownloadGenesisClaim(entryBad).ok).toBe(false);
  });

  it("section order/labels/count pinned", () => {
    const swapped = good();
    [swapped.sections[0], swapped.sections[1]] =
      [swapped.sections[1], swapped.sections[0]];
    expect(validateDownloadGenesisClaim(swapped).ok).toBe(false);
    const relabel = good();
    relabel.sections[2].label_zh = "记录";
    expect(validateDownloadGenesisClaim(relabel).ok).toBe(false);
    const short = good();
    short.sections = short.sections.slice(0, 3);
    expect(validateDownloadGenesisClaim(short).ok).toBe(false);
  });

  it("non-object fail-closed, disabled empty layout/summary", () => {
    for (const bad of [null, 42, "x", [], true]) {
      expect(validateDownloadGenesisClaim(bad).ok).toBe(false);
    }
    const off = good(); off.enabled = false;
    expect(validateDownloadGenesisClaim(off).ok).toBe(true);
    expect(downloadGenesisLayout(off)).toEqual([]);
    expect(downloadGenesisSummary(off)).toBe("");
    expect(downloadGenesisLayout(null)).toEqual([]);
    expect(downloadGenesisSummary("x")).toBe("");
  });

  it("plan strict opts, pending recomputed, reducedMotion", () => {
    const p = planCockpitDownloadGenesis({
      genesisCount: 25, foundedCount: 10, fileCount: 10,
      genesisMode: "point-in-time", genesisScope: "user-data", snapshotRetentionDays: 900, columns: 2,
    });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.claim.pending_count).toBe(15);
      expect(p.summary_zh).toContain("待处理 15");
      expect(p.summary_zh).toContain("下载创世未开通");
      expect(p.price).toBeNull();
      expect(p.purchasable).toBe(false);
    }
    expect(planCockpitDownloadGenesis(
      { genesisCount: 2, foundedCount: 5, fileCount: 5 }).ok)
      .toBe(false);
    expect(planCockpitDownloadGenesis(
      { genesisCount: 5, foundedCount: 5 }).ok).toBe(false);
    expect(planCockpitDownloadGenesis(
      { genesisCount: 5, fileCount: 1 }).ok).toBe(false);
    expect(planCockpitDownloadGenesis(
      { bogus: 1 } as never).ok).toBe(false);
    expect(planCockpitDownloadGenesis(
      { reducedMotion: 1 } as never).ok).toBe(false);
    const still = planCockpitDownloadGenesis(
      { genesisCount: 10, foundedCount: 10, fileCount: 10,
        reducedMotion: true });
    expect(still.ok).toBe(true);
    if (still.ok) {
      expect(still.layout).toEqual([]);
      expect(still.claim.genesis_count).toBe(0);
      expect(still.claim.file_count).toBe(0);
    }
  });
  it("lifecycle pins: source checked, point copies<=2, no future point, 30d recovery", () => {
    for (const k of ["immutable_purchased", "delete_source_after_genesis", "overwrite_existing"] as const) {
      const c = good(); c[k] = true;
      expect(validateDownloadGenesisClaim(c).ok).toBe(false);
    }
    for (const k of ["source_retained", "export_offered",
      "configurable", "encryption_required", "genesis_first_link_required", "genesis_no_prev_hash_required", "genesis_mismatch_blocks_required", "genesis_hash_required", "genesis_recompute_required", "genesis_immutable_required"] as const) {
      const c = good(); c[k] = false;
      expect(validateDownloadGenesisClaim(c).ok).toBe(false);
    }
    const excess = good(); excess.genesis_copy_count = 3;
    expect(validateDownloadGenesisClaim(excess).ok).toBe(false);
    const noChecksumed = good(); noChecksumed.genesis_copy_count = 1;
    expect(validateDownloadGenesisClaim(noChecksumed).defects)
      .toContain("genesis-copy-without-founded");
    const rec = good(); rec.recovery_window_days = 29;
    expect(validateDownloadGenesisClaim(rec).ok).toBe(false);
    const tg = good(); tg.storage_provider = "telegram";
    expect(validateDownloadGenesisClaim(tg).defects)
      .toContain("storage-provider-not-cloudflare-r2");
    const gh = good(); gh.storage_provider = "github";
    expect(validateDownloadGenesisClaim(gh).ok).toBe(false);
    const wh = good(); wh.warehouse_created = true;
    expect(validateDownloadGenesisClaim(wh).defects)
      .toContain("warehouse-claimed-created");
    const nod = good(); nod.real_creation_requires_james_nod = false;
    expect(validateDownloadGenesisClaim(nod).defects)
      .toContain("real-creation-nod-not-pinned");
    expect(planCockpitDownloadGenesis(
      { genesisCount: 2, foundedCount: 2, fileCount: 2, genesisCopyCount: 2 }).ok).toBe(true);
    expect(planCockpitDownloadGenesis(
      { genesisCopyCount: 3 }).ok).toBe(false);
    const future = good(); future.future_point_allowed = true;
    expect(validateDownloadGenesisClaim(future).defects)
      .toContain("future-point-claimed-allowed");
    const noPoint = good(); noPoint.point_in_time_required = false;
    expect(validateDownloadGenesisClaim(noPoint).defects)
      .toContain("point-in-time-not-required");
    const old = good(); old.genesis_age_days = 366;
    expect(validateDownloadGenesisClaim(old).defects)
      .toContain("point-older-than-retention");
    const neg = good(); neg.genesis_age_days = -1;
    expect(validateDownloadGenesisClaim(neg).ok).toBe(false);
    expect(planCockpitDownloadGenesis({ genesisAgeDays: 30 }).ok).toBe(true);
    expect(planCockpitDownloadGenesis({ genesisAgeDays: 9999 }).ok).toBe(false);
  });

  it("genesis pct: null without records, exact percent otherwise", () => {
    expect(downloadGenesisPct(good())).toBeNull();
    const c = good();
    c.genesis_count = 4; c.founded_count = 1; c.pending_count = 3;
    c.file_count = 1;
    expect(validateDownloadGenesisClaim(c).ok).toBe(true);
    expect(downloadGenesisPct(c)).toBe(25);
    const bad = good(); bad.genesis_count = 2;
    expect(downloadGenesisPct(bad)).toBeNull();
    expect(downloadGenesisPct(null)).toBeNull();
  });
});
