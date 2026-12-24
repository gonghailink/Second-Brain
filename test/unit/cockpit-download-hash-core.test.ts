import { describe, expect, it } from "vitest";
import {
  currentDownloadHashClaim,
  downloadHashLayout,
  downloadHashPct,
  downloadHashSummary,
  planCockpitDownloadHash,
  validateDownloadHashClaim,
} from "../../src/lib/cockpit-download-hash-core";

const good = () => structuredClone(currentDownloadHashClaim());

describe("cockpit-download-hash-core strict validation", () => {
  it("current claim passes, layout and summary labelled not-opened", () => {
    expect(validateDownloadHashClaim(good()).ok).toBe(true);
    expect(downloadHashLayout(good())).toEqual(
      [["hash-overview"], ["hash-details"], ["hash-check"]]);
    expect(downloadHashSummary(good())).toContain("哈希总览");
    expect(downloadHashSummary(good())).toContain("暂无哈希记录");
    expect(downloadHashSummary(good())).toContain("下载哈希未开通");
    expect(downloadHashSummary(good())).toContain("R2加密冷仓至多两份");
    expect(downloadHashSummary(good())).toContain("真建仓待点头");
    expect(downloadHashSummary(good())).toContain("判定待补");
    expect(downloadHashSummary(good())).toContain("哈希须全量扫描核查");
    expect(downloadHashSummary(good())).toContain("不自动哈希核查不永久删除");
    expect(downloadHashSummary(good())).toContain("哈希不匹配须阻断");
  });

  it("boundary counts/formats/scopes/columns pass", () => {
    for (const format of ["manual", "scheduled", "point-in-time", "full"]) {
      const c = good(); c.hash_mode = format;
      expect(validateDownloadHashClaim(c).ok).toBe(true);
    }
    for (const scope of ["brain", "user-data", "team", "system"]) {
      const c = good(); c.hash_scope = scope;
      expect(validateDownloadHashClaim(c).ok).toBe(true);
    }
    const c = good();
    c.hash_count = 99999;
    c.checked_count = 99999;
    c.pending_count = 0;
    c.file_count = 99999;
    c.max_hash_mb = 1024;
    c.snapshot_retention_days = 3650;
    c.hash_copy_count = 2;
    c.columns = 2;
    c.sections[0].badge_count = 999;
    expect(validateDownloadHashClaim(c).ok).toBe(true);
    expect(downloadHashLayout(c)).toEqual(
      [["hash-overview", "hash-details"], ["hash-check"]]);
    expect(downloadHashSummary(c)).toContain("示例哈希记录 99999");
    const lo = good();
    lo.max_hash_mb = 1;
    lo.snapshot_retention_days = 1;
    expect(validateDownloadHashClaim(lo).ok).toBe(true);
  });

  it("out-of-range / non-integer / non-finite numbers rejected", () => {
    for (const bad of [-1, 100000, 1.5, "10", true, null,
      Number.NaN, Number.POSITIVE_INFINITY]) {
      const c = good(); c.hash_count = bad as never;
      expect(validateDownloadHashClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 1025, 2.5, "100", false]) {
      const c = good(); c.max_hash_mb = bad as never;
      expect(validateDownloadHashClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 3651, 1.5, "365", false]) {
      const c = good(); c.snapshot_retention_days = bad as never;
      expect(validateDownloadHashClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 3, 1.5, "1", null]) {
      const c = good(); c.columns = bad as never;
      expect(validateDownloadHashClaim(c).ok).toBe(false);
    }
    const format = good(); format.hash_mode = "Markdown";
    expect(validateDownloadHashClaim(format).ok).toBe(false);
    const scope = good(); scope.hash_scope = "Knowledge";
    expect(validateDownloadHashClaim(scope).ok).toBe(false);
  });

  it("non-boolean switches, locked active and open hash rejected", () => {
    for (const k of ["enabled", "example_data", "show_example_label",
      "hash_check_required", "encryption_required", "official_bite_required",
      "hash_opened", "hash_available"] as const) {
      const c = good(); c[k] = 1 as never;
      expect(validateDownloadHashClaim(c).ok).toBe(false);
    }
    const locked = good();
    locked.active_section = "hash-view";
    expect(validateDownloadHashClaim(locked).defects)
      .toContain("active-section-locked");
    const open = good();
    open.sections[3].locked = false;
    expect(validateDownloadHashClaim(open).defects)
      .toContain("hash-view-not-locked");
    const unknown = good();
    unknown.active_section = "Cold-Overview";
    expect(validateDownloadHashClaim(unknown).ok).toBe(false);
    const history = good();
    history.active_section = "hash-check";
    expect(validateDownloadHashClaim(history).ok).toBe(true);
  });

  it("example/labels/opened/judgment pinned, counts reconcile", () => {
    const real = good(); real.data_source = "real-brain";
    expect(validateDownloadHashClaim(real).defects)
      .toContain("data-source-not-example");
    const hidden = good(); hidden.show_example_label = false;
    expect(validateDownloadHashClaim(hidden).defects)
      .toContain("example-label-hidden");
    const noLabels = good(); noLabels.hash_check_required = false;
    expect(validateDownloadHashClaim(noLabels).defects)
      .toContain("hash-check-not-required");
    const noConfirm = good(); noConfirm.confirmation_required = false;
    expect(validateDownloadHashClaim(noConfirm).defects)
      .toContain("confirmation-not-required");
    const noEnc = good(); noEnc.encryption_required = false;
    const keyStored = good(); keyStored.hash_full_scan_required = false;
    expect(validateDownloadHashClaim(keyStored).defects).toContain("hash-compare-not-required");
    const mismatchBlocks = good(); mismatchBlocks.hash_mismatch_blocks_required = false;
    expect(validateDownloadHashClaim(mismatchBlocks).defects).toContain("hash-mismatch-not-blocking");
    const plain = good(); plain.auto_hash_opened = true;
    expect(validateDownloadHashClaim(plain).defects).toContain("auto-hash-opened");
    expect(validateDownloadHashClaim(noEnc).defects)
      .toContain("encryption-not-required");
    const noBite = good(); noBite.official_bite_required = false;
    expect(validateDownloadHashClaim(noBite).defects)
      .toContain("official-bite-not-required");
    const judged = good(); judged.judgment = "pass";
    expect(validateDownloadHashClaim(judged).defects)
      .toContain("judgment-not-pending");
    const opened = good(); opened.hash_opened = true;
    expect(validateDownloadHashClaim(opened).defects)
      .toContain("hash-claimed-opened");
    const upload = good(); upload.hash_available = true;
    expect(validateDownloadHashClaim(upload).defects)
      .toContain("hash-claimed-available");
    const mismatch = good();
    mismatch.hash_count = 10;
    mismatch.checked_count = 3;
    mismatch.pending_count = 3;
    mismatch.file_count = 3;
    expect(validateDownloadHashClaim(mismatch).defects)
      .toContain("checked-plus-pending-mismatch");
    const excessFiles = good();
    excessFiles.hash_count = 1; excessFiles.pending_count = 1;
    excessFiles.file_count = 1;
    expect(validateDownloadHashClaim(excessFiles).defects)
      .toContain("files-exceed-checked");
    const noFiles = good();
    noFiles.hash_count = 2; noFiles.checked_count = 2;
    expect(validateDownloadHashClaim(noFiles).defects)
      .toContain("checked-without-files");
    const off = good();
    off.enabled = false;
    off.hash_count = 1; off.pending_count = 1;
    expect(validateDownloadHashClaim(off).ok).toBe(false);
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    for (const [k, v] of [["facade_ready", true], ["accepted", true],
      ["purchasable", true], ["price", 0], ["price", 9.9]] as const) {
      const c = good(); c[k] = v as never;
      expect(validateDownloadHashClaim(c).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys rejected", () => {
    const missing = good() as unknown as Record<string, unknown>;
    delete missing.hash_count;
    expect(validateDownloadHashClaim(missing).ok).toBe(false);
    const extra = { ...good(), extra_key: 1 };
    expect(validateDownloadHashClaim(extra).ok).toBe(false);
    const homo = { ...good(), ["аccepted"]: false };
    expect(validateDownloadHashClaim(homo).ok).toBe(false);
    const homoT = { ...good(), ["confіrm_count"]: 0 };
    expect(validateDownloadHashClaim(homoT).ok).toBe(false);
    const homoD = { ...good(), ["ԁownload_hash_opened"]: false };
    expect(validateDownloadHashClaim(homoD).ok).toBe(false);
    const zw = { ...good(), ["hash_count​"]: 0 };
    expect(validateDownloadHashClaim(zw).ok).toBe(false);
    const fw = { ...good(), ["ｓnapshot_count"]: 0 };
    expect(validateDownloadHashClaim(fw).ok).toBe(false);
    const sym = { ...good(), [Symbol("x")]: 1 };
    expect(validateDownloadHashClaim(sym).ok).toBe(false);
    const entryBad = good();
    (entryBad.sections[0] as unknown as Record<string, unknown>)["lоcked"] = false;
    expect(validateDownloadHashClaim(entryBad).ok).toBe(false);
  });

  it("section order/labels/count pinned", () => {
    const swapped = good();
    [swapped.sections[0], swapped.sections[1]] =
      [swapped.sections[1], swapped.sections[0]];
    expect(validateDownloadHashClaim(swapped).ok).toBe(false);
    const relabel = good();
    relabel.sections[2].label_zh = "记录";
    expect(validateDownloadHashClaim(relabel).ok).toBe(false);
    const short = good();
    short.sections = short.sections.slice(0, 3);
    expect(validateDownloadHashClaim(short).ok).toBe(false);
  });

  it("non-object fail-closed, disabled empty layout/summary", () => {
    for (const bad of [null, 42, "x", [], true]) {
      expect(validateDownloadHashClaim(bad).ok).toBe(false);
    }
    const off = good(); off.enabled = false;
    expect(validateDownloadHashClaim(off).ok).toBe(true);
    expect(downloadHashLayout(off)).toEqual([]);
    expect(downloadHashSummary(off)).toBe("");
    expect(downloadHashLayout(null)).toEqual([]);
    expect(downloadHashSummary("x")).toBe("");
  });

  it("plan strict opts, pending recomputed, reducedMotion", () => {
    const p = planCockpitDownloadHash({
      hashCount: 25, checkedCount: 10, fileCount: 10,
      hashMode: "point-in-time", hashScope: "user-data", snapshotRetentionDays: 900, columns: 2,
    });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.claim.pending_count).toBe(15);
      expect(p.summary_zh).toContain("待处理 15");
      expect(p.summary_zh).toContain("下载哈希未开通");
      expect(p.price).toBeNull();
      expect(p.purchasable).toBe(false);
    }
    expect(planCockpitDownloadHash(
      { hashCount: 2, checkedCount: 5, fileCount: 5 }).ok)
      .toBe(false);
    expect(planCockpitDownloadHash(
      { hashCount: 5, checkedCount: 5 }).ok).toBe(false);
    expect(planCockpitDownloadHash(
      { hashCount: 5, fileCount: 1 }).ok).toBe(false);
    expect(planCockpitDownloadHash(
      { bogus: 1 } as never).ok).toBe(false);
    expect(planCockpitDownloadHash(
      { reducedMotion: 1 } as never).ok).toBe(false);
    const still = planCockpitDownloadHash(
      { hashCount: 10, checkedCount: 10, fileCount: 10,
        reducedMotion: true });
    expect(still.ok).toBe(true);
    if (still.ok) {
      expect(still.layout).toEqual([]);
      expect(still.claim.hash_count).toBe(0);
      expect(still.claim.file_count).toBe(0);
    }
  });
  it("lifecycle pins: source checked, point copies<=2, no future point, 30d recovery", () => {
    for (const k of ["immutable_purchased", "delete_source_after_hash", "overwrite_existing"] as const) {
      const c = good(); c[k] = true;
      expect(validateDownloadHashClaim(c).ok).toBe(false);
    }
    for (const k of ["source_retained", "export_offered",
      "configurable", "encryption_required", "hash_full_scan_required", "hash_mismatch_blocks_required"] as const) {
      const c = good(); c[k] = false;
      expect(validateDownloadHashClaim(c).ok).toBe(false);
    }
    const excess = good(); excess.hash_copy_count = 3;
    expect(validateDownloadHashClaim(excess).ok).toBe(false);
    const noChecksumed = good(); noChecksumed.hash_copy_count = 1;
    expect(validateDownloadHashClaim(noChecksumed).defects)
      .toContain("hash-copy-without-checked");
    const rec = good(); rec.recovery_window_days = 29;
    expect(validateDownloadHashClaim(rec).ok).toBe(false);
    const tg = good(); tg.storage_provider = "telegram";
    expect(validateDownloadHashClaim(tg).defects)
      .toContain("storage-provider-not-cloudflare-r2");
    const gh = good(); gh.storage_provider = "github";
    expect(validateDownloadHashClaim(gh).ok).toBe(false);
    const wh = good(); wh.warehouse_created = true;
    expect(validateDownloadHashClaim(wh).defects)
      .toContain("warehouse-claimed-created");
    const nod = good(); nod.real_creation_requires_james_nod = false;
    expect(validateDownloadHashClaim(nod).defects)
      .toContain("real-creation-nod-not-pinned");
    expect(planCockpitDownloadHash(
      { hashCount: 2, checkedCount: 2, fileCount: 2, hashCopyCount: 2 }).ok).toBe(true);
    expect(planCockpitDownloadHash(
      { hashCopyCount: 3 }).ok).toBe(false);
    const future = good(); future.future_point_allowed = true;
    expect(validateDownloadHashClaim(future).defects)
      .toContain("future-point-claimed-allowed");
    const noPoint = good(); noPoint.point_in_time_required = false;
    expect(validateDownloadHashClaim(noPoint).defects)
      .toContain("point-in-time-not-required");
    const old = good(); old.hash_age_days = 366;
    expect(validateDownloadHashClaim(old).defects)
      .toContain("point-older-than-retention");
    const neg = good(); neg.hash_age_days = -1;
    expect(validateDownloadHashClaim(neg).ok).toBe(false);
    expect(planCockpitDownloadHash({ hashAgeDays: 30 }).ok).toBe(true);
    expect(planCockpitDownloadHash({ hashAgeDays: 9999 }).ok).toBe(false);
  });

  it("hash pct: null without records, exact percent otherwise", () => {
    expect(downloadHashPct(good())).toBeNull();
    const c = good();
    c.hash_count = 4; c.checked_count = 1; c.pending_count = 3;
    c.file_count = 1;
    expect(validateDownloadHashClaim(c).ok).toBe(true);
    expect(downloadHashPct(c)).toBe(25);
    const bad = good(); bad.hash_count = 2;
    expect(downloadHashPct(bad)).toBeNull();
    expect(downloadHashPct(null)).toBeNull();
  });

  it("hash-specific pins: algorithm/recompute/value-hidden/unique, mismatch-ignore rejected", () => {
    const c = currentDownloadHashClaim();
    expect(c.hash_algorithm_pinned_required).toBe(true);
    expect(c.hash_recompute_required).toBe(true);
    expect(c.hash_value_not_shown_required).toBe(true);
    expect(c.hash_unique_required).toBe(true);
    expect(c.hash_length_pinned_required).toBe(true);
    expect(c.hash_full_length_required).toBe(true);
    expect(c.hash_truncated_opened).toBe(false);
    expect(c.hash_collision_ignored_opened).toBe(false);
    expect(c.hash_mismatch_ignored_opened).toBe(false);
    expect(c.hash_input_canonical_required).toBe(true);
    expect(c.hash_not_credential_required).toBe(true);
    expect(c.hash_as_credential_opened).toBe(false);
    expect(validateDownloadHashClaim(
      { ...c, hash_input_canonical_required: false }).ok).toBe(false);
    expect(validateDownloadHashClaim(
      { ...c, hash_not_credential_required: false }).ok).toBe(false);
    expect(validateDownloadHashClaim(
      { ...c, hash_as_credential_opened: true }).ok).toBe(false);
    for (const k of ["hash_algorithm_pinned_required",
      "hash_recompute_required", "hash_value_not_shown_required",
      "hash_unique_required"] as const) {
      const bad = { ...c, [k]: false };
      expect(validateDownloadHashClaim(bad).ok).toBe(false);
    }
    expect(validateDownloadHashClaim(
      { ...c, hash_mismatch_ignored_opened: true }).ok).toBe(false);
    for (const k of ["hash_length_pinned_required",
      "hash_full_length_required"] as const) {
      expect(validateDownloadHashClaim({ ...c, [k]: false }).ok).toBe(false);
    }
    for (const k of ["hash_truncated_opened",
      "hash_collision_ignored_opened"] as const) {
      expect(validateDownloadHashClaim({ ...c, [k]: true }).ok).toBe(false);
    }
    expect(downloadHashSummary(c)).toContain("哈希算法须钉死");
    expect(downloadHashSummary(c)).toContain("哈希长度须钉死");
    expect(downloadHashSummary(c)).toContain("须全长比对不许截断");
    expect(downloadHashSummary(c)).toContain("碰撞不许忽略放行");
    expect(downloadHashSummary(c)).toContain("哈希值不显");
    expect(downloadHashSummary(c)).toContain("输入须规范化");
    expect(downloadHashSummary(c)).toContain("哈希不是凭证不能单独鉴权");
  });
});
