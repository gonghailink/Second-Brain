import { describe, expect, it } from "vitest";
import {
  currentDownloadDecryptClaim,
  downloadDecryptLayout,
  downloadDecryptPct,
  downloadDecryptSummary,
  planCockpitDownloadDecrypt,
  validateDownloadDecryptClaim,
} from "../../src/lib/cockpit-download-decrypt-core";

const good = () => structuredClone(currentDownloadDecryptClaim());

describe("cockpit-download-decrypt-core strict validation", () => {
  it("current claim passes, layout and summary labelled not-opened", () => {
    expect(validateDownloadDecryptClaim(good()).ok).toBe(true);
    expect(downloadDecryptLayout(good())).toEqual(
      [["decrypt-overview"], ["decrypt-details"], ["decrypt-check"]]);
    expect(downloadDecryptSummary(good())).toContain("解密总览");
    expect(downloadDecryptSummary(good())).toContain("暂无解密记录");
    expect(downloadDecryptSummary(good())).toContain("下载解密未开通");
    expect(downloadDecryptSummary(good())).toContain("R2加密冷仓至多两份");
    expect(downloadDecryptSummary(good())).toContain("真建仓待点头");
    expect(downloadDecryptSummary(good())).toContain("判定待补");
  });

  it("boundary counts/formats/scopes/columns pass", () => {
    for (const format of ["manual", "scheduled", "point-in-time", "full"]) {
      const c = good(); c.decrypt_mode = format;
      expect(validateDownloadDecryptClaim(c).ok).toBe(true);
    }
    for (const scope of ["brain", "user-data", "team", "system"]) {
      const c = good(); c.decrypt_scope = scope;
      expect(validateDownloadDecryptClaim(c).ok).toBe(true);
    }
    const c = good();
    c.decrypt_count = 99999;
    c.decrypted_count = 99999;
    c.pending_count = 0;
    c.file_count = 99999;
    c.max_decrypt_mb = 1024;
    c.snapshot_retention_days = 3650;
    c.decrypt_copy_count = 2;
    c.columns = 2;
    c.sections[0].badge_count = 999;
    expect(validateDownloadDecryptClaim(c).ok).toBe(true);
    expect(downloadDecryptLayout(c)).toEqual(
      [["decrypt-overview", "decrypt-details"], ["decrypt-check"]]);
    expect(downloadDecryptSummary(c)).toContain("示例解密记录 99999");
    const lo = good();
    lo.max_decrypt_mb = 1;
    lo.snapshot_retention_days = 1;
    expect(validateDownloadDecryptClaim(lo).ok).toBe(true);
  });

  it("out-of-range / non-integer / non-finite numbers rejected", () => {
    for (const bad of [-1, 100000, 1.5, "10", true, null,
      Number.NaN, Number.POSITIVE_INFINITY]) {
      const c = good(); c.decrypt_count = bad as never;
      expect(validateDownloadDecryptClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 1025, 2.5, "100", false]) {
      const c = good(); c.max_decrypt_mb = bad as never;
      expect(validateDownloadDecryptClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 3651, 1.5, "365", false]) {
      const c = good(); c.snapshot_retention_days = bad as never;
      expect(validateDownloadDecryptClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 3, 1.5, "1", null]) {
      const c = good(); c.columns = bad as never;
      expect(validateDownloadDecryptClaim(c).ok).toBe(false);
    }
    const format = good(); format.decrypt_mode = "Markdown";
    expect(validateDownloadDecryptClaim(format).ok).toBe(false);
    const scope = good(); scope.decrypt_scope = "Knowledge";
    expect(validateDownloadDecryptClaim(scope).ok).toBe(false);
  });

  it("non-boolean switches, locked active and open decrypt rejected", () => {
    for (const k of ["enabled", "example_data", "show_example_label",
      "integrity_check_required", "encryption_required", "official_bite_required",
      "decrypt_opened", "decrypt_available"] as const) {
      const c = good(); c[k] = 1 as never;
      expect(validateDownloadDecryptClaim(c).ok).toBe(false);
    }
    const locked = good();
    locked.active_section = "decrypt-view";
    expect(validateDownloadDecryptClaim(locked).defects)
      .toContain("active-section-locked");
    const open = good();
    open.sections[3].locked = false;
    expect(validateDownloadDecryptClaim(open).defects)
      .toContain("decrypt-view-not-locked");
    const unknown = good();
    unknown.active_section = "Cold-Overview";
    expect(validateDownloadDecryptClaim(unknown).ok).toBe(false);
    const history = good();
    history.active_section = "decrypt-check";
    expect(validateDownloadDecryptClaim(history).ok).toBe(true);
  });

  it("example/labels/opened/judgment pinned, counts reconcile", () => {
    const real = good(); real.data_source = "real-brain";
    expect(validateDownloadDecryptClaim(real).defects)
      .toContain("data-source-not-example");
    const hidden = good(); hidden.show_example_label = false;
    expect(validateDownloadDecryptClaim(hidden).defects)
      .toContain("example-label-hidden");
    const noLabels = good(); noLabels.integrity_check_required = false;
    expect(validateDownloadDecryptClaim(noLabels).defects)
      .toContain("integrity-check-not-required");
    const noConfirm = good(); noConfirm.confirmation_required = false;
    expect(validateDownloadDecryptClaim(noConfirm).defects)
      .toContain("confirmation-not-required");
    const noEnc = good(); noEnc.encryption_required = false;
    const keyStored = good(); keyStored.decryption_key_not_stored = false;
    expect(validateDownloadDecryptClaim(keyStored).defects).toContain("decryption-key-stored");
    const plain = good(); plain.plaintext_retention_opened = true;
    expect(validateDownloadDecryptClaim(plain).defects).toContain("plaintext-retention-opened");
    expect(validateDownloadDecryptClaim(noEnc).defects)
      .toContain("encryption-not-required");
    const noBite = good(); noBite.official_bite_required = false;
    expect(validateDownloadDecryptClaim(noBite).defects)
      .toContain("official-bite-not-required");
    const judged = good(); judged.judgment = "pass";
    expect(validateDownloadDecryptClaim(judged).defects)
      .toContain("judgment-not-pending");
    const opened = good(); opened.decrypt_opened = true;
    expect(validateDownloadDecryptClaim(opened).defects)
      .toContain("decrypt-claimed-opened");
    const upload = good(); upload.decrypt_available = true;
    expect(validateDownloadDecryptClaim(upload).defects)
      .toContain("decrypt-claimed-available");
    const mismatch = good();
    mismatch.decrypt_count = 10;
    mismatch.decrypted_count = 3;
    mismatch.pending_count = 3;
    mismatch.file_count = 3;
    expect(validateDownloadDecryptClaim(mismatch).defects)
      .toContain("decrypted-plus-pending-mismatch");
    const excessFiles = good();
    excessFiles.decrypt_count = 1; excessFiles.pending_count = 1;
    excessFiles.file_count = 1;
    expect(validateDownloadDecryptClaim(excessFiles).defects)
      .toContain("files-exceed-decrypted");
    const noFiles = good();
    noFiles.decrypt_count = 2; noFiles.decrypted_count = 2;
    expect(validateDownloadDecryptClaim(noFiles).defects)
      .toContain("decrypted-without-files");
    const off = good();
    off.enabled = false;
    off.decrypt_count = 1; off.pending_count = 1;
    expect(validateDownloadDecryptClaim(off).ok).toBe(false);
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    for (const [k, v] of [["facade_ready", true], ["accepted", true],
      ["purchasable", true], ["price", 0], ["price", 9.9]] as const) {
      const c = good(); c[k] = v as never;
      expect(validateDownloadDecryptClaim(c).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys rejected", () => {
    const missing = good() as unknown as Record<string, unknown>;
    delete missing.decrypt_count;
    expect(validateDownloadDecryptClaim(missing).ok).toBe(false);
    const extra = { ...good(), extra_key: 1 };
    expect(validateDownloadDecryptClaim(extra).ok).toBe(false);
    const homo = { ...good(), ["аccepted"]: false };
    expect(validateDownloadDecryptClaim(homo).ok).toBe(false);
    const homoT = { ...good(), ["confіrm_count"]: 0 };
    expect(validateDownloadDecryptClaim(homoT).ok).toBe(false);
    const homoD = { ...good(), ["ԁownload_decrypt_opened"]: false };
    expect(validateDownloadDecryptClaim(homoD).ok).toBe(false);
    const zw = { ...good(), ["decrypt_count​"]: 0 };
    expect(validateDownloadDecryptClaim(zw).ok).toBe(false);
    const fw = { ...good(), ["ｓnapshot_count"]: 0 };
    expect(validateDownloadDecryptClaim(fw).ok).toBe(false);
    const sym = { ...good(), [Symbol("x")]: 1 };
    expect(validateDownloadDecryptClaim(sym).ok).toBe(false);
    const entryBad = good();
    (entryBad.sections[0] as unknown as Record<string, unknown>)["lоcked"] = false;
    expect(validateDownloadDecryptClaim(entryBad).ok).toBe(false);
  });

  it("section order/labels/count pinned", () => {
    const swapped = good();
    [swapped.sections[0], swapped.sections[1]] =
      [swapped.sections[1], swapped.sections[0]];
    expect(validateDownloadDecryptClaim(swapped).ok).toBe(false);
    const relabel = good();
    relabel.sections[2].label_zh = "记录";
    expect(validateDownloadDecryptClaim(relabel).ok).toBe(false);
    const short = good();
    short.sections = short.sections.slice(0, 3);
    expect(validateDownloadDecryptClaim(short).ok).toBe(false);
  });

  it("non-object fail-closed, disabled empty layout/summary", () => {
    for (const bad of [null, 42, "x", [], true]) {
      expect(validateDownloadDecryptClaim(bad).ok).toBe(false);
    }
    const off = good(); off.enabled = false;
    expect(validateDownloadDecryptClaim(off).ok).toBe(true);
    expect(downloadDecryptLayout(off)).toEqual([]);
    expect(downloadDecryptSummary(off)).toBe("");
    expect(downloadDecryptLayout(null)).toEqual([]);
    expect(downloadDecryptSummary("x")).toBe("");
  });

  it("plan strict opts, pending recomputed, reducedMotion", () => {
    const p = planCockpitDownloadDecrypt({
      decryptCount: 25, decryptedCount: 10, fileCount: 10,
      decryptMode: "point-in-time", decryptScope: "user-data", snapshotRetentionDays: 900, columns: 2,
    });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.claim.pending_count).toBe(15);
      expect(p.summary_zh).toContain("待处理 15");
      expect(p.summary_zh).toContain("下载解密未开通");
      expect(p.price).toBeNull();
      expect(p.purchasable).toBe(false);
    }
    expect(planCockpitDownloadDecrypt(
      { decryptCount: 2, decryptedCount: 5, fileCount: 5 }).ok)
      .toBe(false);
    expect(planCockpitDownloadDecrypt(
      { decryptCount: 5, decryptedCount: 5 }).ok).toBe(false);
    expect(planCockpitDownloadDecrypt(
      { decryptCount: 5, fileCount: 1 }).ok).toBe(false);
    expect(planCockpitDownloadDecrypt(
      { bogus: 1 } as never).ok).toBe(false);
    expect(planCockpitDownloadDecrypt(
      { reducedMotion: 1 } as never).ok).toBe(false);
    const still = planCockpitDownloadDecrypt(
      { decryptCount: 10, decryptedCount: 10, fileCount: 10,
        reducedMotion: true });
    expect(still.ok).toBe(true);
    if (still.ok) {
      expect(still.layout).toEqual([]);
      expect(still.claim.decrypt_count).toBe(0);
      expect(still.claim.file_count).toBe(0);
    }
  });
  it("lifecycle pins: source retained, point copies<=2, no future point, 30d recovery", () => {
    for (const k of ["immutable_purchased", "delete_source_after_decrypt", "overwrite_existing"] as const) {
      const c = good(); c[k] = true;
      expect(validateDownloadDecryptClaim(c).ok).toBe(false);
    }
    for (const k of ["source_retained", "export_offered",
      "configurable", "encryption_required", "decryption_key_not_stored"] as const) {
      const c = good(); c[k] = false;
      expect(validateDownloadDecryptClaim(c).ok).toBe(false);
    }
    const excess = good(); excess.decrypt_copy_count = 3;
    expect(validateDownloadDecryptClaim(excess).ok).toBe(false);
    const noDecrypted = good(); noDecrypted.decrypt_copy_count = 1;
    expect(validateDownloadDecryptClaim(noDecrypted).defects)
      .toContain("decrypt-copy-without-decrypted");
    const rec = good(); rec.recovery_window_days = 29;
    expect(validateDownloadDecryptClaim(rec).ok).toBe(false);
    const tg = good(); tg.storage_provider = "telegram";
    expect(validateDownloadDecryptClaim(tg).defects)
      .toContain("storage-provider-not-cloudflare-r2");
    const gh = good(); gh.storage_provider = "github";
    expect(validateDownloadDecryptClaim(gh).ok).toBe(false);
    const wh = good(); wh.warehouse_created = true;
    expect(validateDownloadDecryptClaim(wh).defects)
      .toContain("warehouse-claimed-created");
    const nod = good(); nod.real_creation_requires_james_nod = false;
    expect(validateDownloadDecryptClaim(nod).defects)
      .toContain("real-creation-nod-not-pinned");
    expect(planCockpitDownloadDecrypt(
      { decryptCount: 2, decryptedCount: 2, fileCount: 2, decryptCopyCount: 2 }).ok).toBe(true);
    expect(planCockpitDownloadDecrypt(
      { decryptCopyCount: 3 }).ok).toBe(false);
    const future = good(); future.future_point_allowed = true;
    expect(validateDownloadDecryptClaim(future).defects)
      .toContain("future-point-claimed-allowed");
    const noPoint = good(); noPoint.point_in_time_required = false;
    expect(validateDownloadDecryptClaim(noPoint).defects)
      .toContain("point-in-time-not-required");
    const old = good(); old.decrypt_age_days = 366;
    expect(validateDownloadDecryptClaim(old).defects)
      .toContain("point-older-than-retention");
    const neg = good(); neg.decrypt_age_days = -1;
    expect(validateDownloadDecryptClaim(neg).ok).toBe(false);
    expect(planCockpitDownloadDecrypt({ decryptAgeDays: 30 }).ok).toBe(true);
    expect(planCockpitDownloadDecrypt({ decryptAgeDays: 9999 }).ok).toBe(false);
  });

  it("decrypt pct: null without records, exact percent otherwise", () => {
    expect(downloadDecryptPct(good())).toBeNull();
    const c = good();
    c.decrypt_count = 4; c.decrypted_count = 1; c.pending_count = 3;
    c.file_count = 1;
    expect(validateDownloadDecryptClaim(c).ok).toBe(true);
    expect(downloadDecryptPct(c)).toBe(25);
    const bad = good(); bad.decrypt_count = 2;
    expect(downloadDecryptPct(bad)).toBeNull();
    expect(downloadDecryptPct(null)).toBeNull();
  });
});
