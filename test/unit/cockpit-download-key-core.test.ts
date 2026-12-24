import { describe, expect, it } from "vitest";
import {
  currentDownloadKeyClaim,
  downloadKeyLayout,
  downloadKeyPct,
  downloadKeySummary,
  planCockpitDownloadKey,
  validateDownloadKeyClaim,
} from "../../src/lib/cockpit-download-key-core";

const good = () => structuredClone(currentDownloadKeyClaim());

describe("cockpit-download-key-core strict validation", () => {
  it("current claim passes, layout and summary labelled not-opened", () => {
    expect(validateDownloadKeyClaim(good()).ok).toBe(true);
    expect(downloadKeyLayout(good())).toEqual(
      [["key-overview"], ["key-details"], ["key-check"]]);
    expect(downloadKeySummary(good())).toContain("密钥总览");
    expect(downloadKeySummary(good())).toContain("暂无密钥记录");
    expect(downloadKeySummary(good())).toContain("下载密钥未开通");
    expect(downloadKeySummary(good())).toContain("R2加密冷仓至多两份");
    expect(downloadKeySummary(good())).toContain("真建仓待点头");
    expect(downloadKeySummary(good())).toContain("判定待补");
  });

  it("boundary counts/formats/scopes/columns pass", () => {
    for (const format of ["manual", "scheduled", "point-in-time", "full"]) {
      const c = good(); c.key_mode = format;
      expect(validateDownloadKeyClaim(c).ok).toBe(true);
    }
    for (const scope of ["brain", "user-data", "team", "system"]) {
      const c = good(); c.key_scope = scope;
      expect(validateDownloadKeyClaim(c).ok).toBe(true);
    }
    const c = good();
    c.key_count = 99999;
    c.keyed_count = 99999;
    c.pending_count = 0;
    c.file_count = 99999;
    c.max_key_mb = 1024;
    c.snapshot_retention_days = 3650;
    c.key_copy_count = 2;
    c.columns = 2;
    c.sections[0].badge_count = 999;
    expect(validateDownloadKeyClaim(c).ok).toBe(true);
    expect(downloadKeyLayout(c)).toEqual(
      [["key-overview", "key-details"], ["key-check"]]);
    expect(downloadKeySummary(c)).toContain("示例密钥记录 99999");
    const lo = good();
    lo.max_key_mb = 1;
    lo.snapshot_retention_days = 1;
    expect(validateDownloadKeyClaim(lo).ok).toBe(true);
  });

  it("out-of-range / non-integer / non-finite numbers rejected", () => {
    for (const bad of [-1, 100000, 1.5, "10", true, null,
      Number.NaN, Number.POSITIVE_INFINITY]) {
      const c = good(); c.key_count = bad as never;
      expect(validateDownloadKeyClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 1025, 2.5, "100", false]) {
      const c = good(); c.max_key_mb = bad as never;
      expect(validateDownloadKeyClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 3651, 1.5, "365", false]) {
      const c = good(); c.snapshot_retention_days = bad as never;
      expect(validateDownloadKeyClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 3, 1.5, "1", null]) {
      const c = good(); c.columns = bad as never;
      expect(validateDownloadKeyClaim(c).ok).toBe(false);
    }
    const format = good(); format.key_mode = "Markdown";
    expect(validateDownloadKeyClaim(format).ok).toBe(false);
    const scope = good(); scope.key_scope = "Knowledge";
    expect(validateDownloadKeyClaim(scope).ok).toBe(false);
  });

  it("non-boolean switches, locked active and open key rejected", () => {
    for (const k of ["enabled", "example_data", "show_example_label",
      "integrity_check_required", "encryption_required", "official_bite_required",
      "key_opened", "key_available"] as const) {
      const c = good(); c[k] = 1 as never;
      expect(validateDownloadKeyClaim(c).ok).toBe(false);
    }
    const locked = good();
    locked.active_section = "key-view";
    expect(validateDownloadKeyClaim(locked).defects)
      .toContain("active-section-locked");
    const open = good();
    open.sections[3].locked = false;
    expect(validateDownloadKeyClaim(open).defects)
      .toContain("key-view-not-locked");
    const unknown = good();
    unknown.active_section = "Cold-Overview";
    expect(validateDownloadKeyClaim(unknown).ok).toBe(false);
    const history = good();
    history.active_section = "key-check";
    expect(validateDownloadKeyClaim(history).ok).toBe(true);
  });

  it("example/labels/opened/judgment pinned, counts reconcile", () => {
    const real = good(); real.data_source = "real-brain";
    expect(validateDownloadKeyClaim(real).defects)
      .toContain("data-source-not-example");
    const hidden = good(); hidden.show_example_label = false;
    expect(validateDownloadKeyClaim(hidden).defects)
      .toContain("example-label-hidden");
    const noLabels = good(); noLabels.integrity_check_required = false;
    expect(validateDownloadKeyClaim(noLabels).defects)
      .toContain("integrity-check-not-required");
    const noConfirm = good(); noConfirm.confirmation_required = false;
    expect(validateDownloadKeyClaim(noConfirm).defects)
      .toContain("confirmation-not-required");
    const noEnc = good(); noEnc.encryption_required = false;
    const keyStored = good(); keyStored.key_not_stored = false;
    expect(validateDownloadKeyClaim(keyStored).defects).toContain("key-stored");
    const plain = good(); plain.key_value_shown_opened = true;
    expect(validateDownloadKeyClaim(plain).defects).toContain("key-value-shown-opened");
    expect(validateDownloadKeyClaim(noEnc).defects)
      .toContain("encryption-not-required");
    const noBite = good(); noBite.official_bite_required = false;
    expect(validateDownloadKeyClaim(noBite).defects)
      .toContain("official-bite-not-required");
    const judged = good(); judged.judgment = "pass";
    expect(validateDownloadKeyClaim(judged).defects)
      .toContain("judgment-not-pending");
    const opened = good(); opened.key_opened = true;
    expect(validateDownloadKeyClaim(opened).defects)
      .toContain("key-claimed-opened");
    const upload = good(); upload.key_available = true;
    expect(validateDownloadKeyClaim(upload).defects)
      .toContain("key-claimed-available");
    const mismatch = good();
    mismatch.key_count = 10;
    mismatch.keyed_count = 3;
    mismatch.pending_count = 3;
    mismatch.file_count = 3;
    expect(validateDownloadKeyClaim(mismatch).defects)
      .toContain("keyed-plus-pending-mismatch");
    const excessFiles = good();
    excessFiles.key_count = 1; excessFiles.pending_count = 1;
    excessFiles.file_count = 1;
    expect(validateDownloadKeyClaim(excessFiles).defects)
      .toContain("files-exceed-keyed");
    const noFiles = good();
    noFiles.key_count = 2; noFiles.keyed_count = 2;
    expect(validateDownloadKeyClaim(noFiles).defects)
      .toContain("keyed-without-files");
    const off = good();
    off.enabled = false;
    off.key_count = 1; off.pending_count = 1;
    expect(validateDownloadKeyClaim(off).ok).toBe(false);
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    for (const [k, v] of [["facade_ready", true], ["accepted", true],
      ["purchasable", true], ["price", 0], ["price", 9.9]] as const) {
      const c = good(); c[k] = v as never;
      expect(validateDownloadKeyClaim(c).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys rejected", () => {
    const missing = good() as unknown as Record<string, unknown>;
    delete missing.key_count;
    expect(validateDownloadKeyClaim(missing).ok).toBe(false);
    const extra = { ...good(), extra_key: 1 };
    expect(validateDownloadKeyClaim(extra).ok).toBe(false);
    const homo = { ...good(), ["аccepted"]: false };
    expect(validateDownloadKeyClaim(homo).ok).toBe(false);
    const homoT = { ...good(), ["confіrm_count"]: 0 };
    expect(validateDownloadKeyClaim(homoT).ok).toBe(false);
    const homoD = { ...good(), ["ԁownload_key_opened"]: false };
    expect(validateDownloadKeyClaim(homoD).ok).toBe(false);
    const zw = { ...good(), ["key_count​"]: 0 };
    expect(validateDownloadKeyClaim(zw).ok).toBe(false);
    const fw = { ...good(), ["ｓnapshot_count"]: 0 };
    expect(validateDownloadKeyClaim(fw).ok).toBe(false);
    const sym = { ...good(), [Symbol("x")]: 1 };
    expect(validateDownloadKeyClaim(sym).ok).toBe(false);
    const entryBad = good();
    (entryBad.sections[0] as unknown as Record<string, unknown>)["lоcked"] = false;
    expect(validateDownloadKeyClaim(entryBad).ok).toBe(false);
  });

  it("section order/labels/count pinned", () => {
    const swapped = good();
    [swapped.sections[0], swapped.sections[1]] =
      [swapped.sections[1], swapped.sections[0]];
    expect(validateDownloadKeyClaim(swapped).ok).toBe(false);
    const relabel = good();
    relabel.sections[2].label_zh = "记录";
    expect(validateDownloadKeyClaim(relabel).ok).toBe(false);
    const short = good();
    short.sections = short.sections.slice(0, 3);
    expect(validateDownloadKeyClaim(short).ok).toBe(false);
  });

  it("non-object fail-closed, disabled empty layout/summary", () => {
    for (const bad of [null, 42, "x", [], true]) {
      expect(validateDownloadKeyClaim(bad).ok).toBe(false);
    }
    const off = good(); off.enabled = false;
    expect(validateDownloadKeyClaim(off).ok).toBe(true);
    expect(downloadKeyLayout(off)).toEqual([]);
    expect(downloadKeySummary(off)).toBe("");
    expect(downloadKeyLayout(null)).toEqual([]);
    expect(downloadKeySummary("x")).toBe("");
  });

  it("plan strict opts, pending recomputed, reducedMotion", () => {
    const p = planCockpitDownloadKey({
      keyCount: 25, keyedCount: 10, fileCount: 10,
      keyMode: "point-in-time", keyScope: "user-data", snapshotRetentionDays: 900, columns: 2,
    });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.claim.pending_count).toBe(15);
      expect(p.summary_zh).toContain("待处理 15");
      expect(p.summary_zh).toContain("下载密钥未开通");
      expect(p.price).toBeNull();
      expect(p.purchasable).toBe(false);
    }
    expect(planCockpitDownloadKey(
      { keyCount: 2, keyedCount: 5, fileCount: 5 }).ok)
      .toBe(false);
    expect(planCockpitDownloadKey(
      { keyCount: 5, keyedCount: 5 }).ok).toBe(false);
    expect(planCockpitDownloadKey(
      { keyCount: 5, fileCount: 1 }).ok).toBe(false);
    expect(planCockpitDownloadKey(
      { bogus: 1 } as never).ok).toBe(false);
    expect(planCockpitDownloadKey(
      { reducedMotion: 1 } as never).ok).toBe(false);
    const still = planCockpitDownloadKey(
      { keyCount: 10, keyedCount: 10, fileCount: 10,
        reducedMotion: true });
    expect(still.ok).toBe(true);
    if (still.ok) {
      expect(still.layout).toEqual([]);
      expect(still.claim.key_count).toBe(0);
      expect(still.claim.file_count).toBe(0);
    }
  });
  it("lifecycle pins: source retained, point copies<=2, no future point, 30d recovery", () => {
    for (const k of ["immutable_purchased", "delete_source_after_key", "overwrite_existing"] as const) {
      const c = good(); c[k] = true;
      expect(validateDownloadKeyClaim(c).ok).toBe(false);
    }
    for (const k of ["source_retained", "export_offered",
      "configurable", "encryption_required", "key_not_stored"] as const) {
      const c = good(); c[k] = false;
      expect(validateDownloadKeyClaim(c).ok).toBe(false);
    }
    const excess = good(); excess.key_copy_count = 3;
    expect(validateDownloadKeyClaim(excess).ok).toBe(false);
    const noKeyed = good(); noKeyed.key_copy_count = 1;
    expect(validateDownloadKeyClaim(noKeyed).defects)
      .toContain("key-copy-without-keyed");
    const rec = good(); rec.recovery_window_days = 29;
    expect(validateDownloadKeyClaim(rec).ok).toBe(false);
    const tg = good(); tg.storage_provider = "telegram";
    expect(validateDownloadKeyClaim(tg).defects)
      .toContain("storage-provider-not-cloudflare-r2");
    const gh = good(); gh.storage_provider = "github";
    expect(validateDownloadKeyClaim(gh).ok).toBe(false);
    const wh = good(); wh.warehouse_created = true;
    expect(validateDownloadKeyClaim(wh).defects)
      .toContain("warehouse-claimed-created");
    const nod = good(); nod.real_creation_requires_james_nod = false;
    expect(validateDownloadKeyClaim(nod).defects)
      .toContain("real-creation-nod-not-pinned");
    expect(planCockpitDownloadKey(
      { keyCount: 2, keyedCount: 2, fileCount: 2, keyCopyCount: 2 }).ok).toBe(true);
    expect(planCockpitDownloadKey(
      { keyCopyCount: 3 }).ok).toBe(false);
    const future = good(); future.future_point_allowed = true;
    expect(validateDownloadKeyClaim(future).defects)
      .toContain("future-point-claimed-allowed");
    const noPoint = good(); noPoint.point_in_time_required = false;
    expect(validateDownloadKeyClaim(noPoint).defects)
      .toContain("point-in-time-not-required");
    const old = good(); old.key_age_days = 366;
    expect(validateDownloadKeyClaim(old).defects)
      .toContain("point-older-than-retention");
    const neg = good(); neg.key_age_days = -1;
    expect(validateDownloadKeyClaim(neg).ok).toBe(false);
    expect(planCockpitDownloadKey({ keyAgeDays: 30 }).ok).toBe(true);
    expect(planCockpitDownloadKey({ keyAgeDays: 9999 }).ok).toBe(false);
  });

  it("key pct: null without records, exact percent otherwise", () => {
    expect(downloadKeyPct(good())).toBeNull();
    const c = good();
    c.key_count = 4; c.keyed_count = 1; c.pending_count = 3;
    c.file_count = 1;
    expect(validateDownloadKeyClaim(c).ok).toBe(true);
    expect(downloadKeyPct(c)).toBe(25);
    const bad = good(); bad.key_count = 2;
    expect(downloadKeyPct(bad)).toBeNull();
    expect(downloadKeyPct(null)).toBeNull();
  });
  it("key-specific pins: reference-only, rotation on cause, no auto/export/show", () => {
    const base = currentDownloadKeyClaim();
    expect(validateDownloadKeyClaim(base).ok).toBe(true);
    for (const [patch, defect] of [
      [{ key_not_stored: false }, "key-stored"],
      [{ key_reference_only_required: false }, "key-not-reference-only"],
      [{ key_rotation_on_cause_required: false }, "key-rotation-not-on-cause"],
      [{ auto_key_opened: true }, "auto-key-opened"],
      [{ key_export_opened: true }, "key-export-opened"],
      [{ key_value_shown_opened: true }, "key-value-shown-opened"],
    ] as const) {
      const v = validateDownloadKeyClaim({ ...base, ...patch });
      expect(v.ok).toBe(false);
      expect(v.defects).toContain(defect);
    }
    expect(downloadKeySummary(base)).toContain("密钥不存值只引用");
    expect(downloadKeySummary(base)).toContain("轮换只因真故");
  });

});
