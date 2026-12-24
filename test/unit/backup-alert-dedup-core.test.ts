import { describe, expect, it } from "vitest";
import {
  assertStrictBackupFlags,
  decideBackupAlertDedup,
  evaluateBackupAlert,
  evaluateCert4FlipEvidence,
} from "../../src/lib/backup-alert-dedup-core";

// Real pack shape 2026-12-23: 29 packs, missing 11-27/12-11/12-20,
// latest 2026-12-23 528796B. Fixtures below keep those true gaps.
const packs = [
  { date: "2026-12-21", bytes: 520000 },
  { date: "2026-12-22", bytes: 525000 },
  { date: "2026-12-23", bytes: 528796 },
];

describe("backup alert dedup core (cert4, CMD20261223077/032)", () => {
  it("fresh latest pack with no gaps does not alert", () => {
    const r = evaluateBackupAlert(packs, "2026-12-23");
    expect(r.alerts).toEqual([]);
    expect(r.missing).toEqual([]);
    expect(r.staleDays).toBe(0);
    expect(r.latest).toBe("2026-12-23");
    expect(r.key).toBe("2026-12-23||");
  });

  it("missing span is counted through today and stale fires at >=1 day", () => {
    const r = evaluateBackupAlert(packs, "2026-12-24");
    expect(r.alerts).toEqual(["stale", "missing-recent"]);
    expect(r.missing).toEqual(["2026-12-24"]);
    expect(r.staleDays).toBe(1);
    expect(r.key).toBe("2026-12-24|stale,missing-recent|2026-12-24");
  });

  it("historical gaps stay in the missing list and dedup key", () => {
    const r = evaluateBackupAlert(
      [
        { date: "2026-11-26", bytes: 500000 },
        { date: "2026-11-28", bytes: 500000 },
      ],
      "2026-11-28",
    );
    expect(r.missing).toEqual(["2026-11-27"]);
    expect(r.key).toContain("2026-11-27");
  });

  it("latest pack under 100000 bytes alerts size; exactly 100000 does not", () => {
    expect(
      evaluateBackupAlert([{ date: "2026-12-23", bytes: 99999 }], "2026-12-23")
        .alerts,
    ).toEqual(["size"]);
    expect(
      evaluateBackupAlert([{ date: "2026-12-23", bytes: 100000 }], "2026-12-23")
        .alerts,
    ).toEqual([]);
  });

  it("no packs alerts no-packs with null stale/latest", () => {
    const r = evaluateBackupAlert([], "2026-12-24");
    expect(r.alerts).toEqual(["no-packs"]);
    expect(r.staleDays).toBeNull();
    expect(r.latest).toBeNull();
  });

  it("same-key repeat run is suppressed and counted, not re-alerted", () => {
    const ev = evaluateBackupAlert(packs, "2026-12-24");
    const first = decideBackupAlertDedup(
      { lastKey: null, runs: 0, suppressed: 0 },
      ev,
    );
    expect(first.suppressed).toBe(false);
    expect(first.should_alert).toBe(true);
    const second = decideBackupAlertDedup(first.next_state, ev);
    expect(second.suppressed).toBe(true);
    expect(second.should_alert).toBe(false);
    expect(second.next_state).toEqual({
      lastKey: ev.key,
      runs: 2,
      suppressed: 1,
    });
    expect(second.price).toBeNull();
  });

  it("a new day key is not suppressed by yesterday's state", () => {
    const yesterday = evaluateBackupAlert(packs, "2026-12-24");
    const state = decideBackupAlertDedup(
      { lastKey: null, runs: 0, suppressed: 0 },
      yesterday,
    ).next_state;
    const today = evaluateBackupAlert(packs, "2026-12-25");
    const r = decideBackupAlertDedup(state, today);
    expect(r.suppressed).toBe(false);
    expect(r.should_alert).toBe(true);
  });

  it("no-alert evaluation never suppresses", () => {
    const ev = evaluateBackupAlert(
      [{ date: "2026-12-24", bytes: 528796 }],
      "2026-12-24",
    );
    expect(ev.alerts).toEqual([]);
    const r = decideBackupAlertDedup(
      { lastKey: ev.key, runs: 3, suppressed: 1 },
      ev,
    );
    expect(r.suppressed).toBe(false);
    expect(r.should_alert).toBe(false);
    expect(r.next_state.suppressed).toBe(1);
  });

  it("cert4 evidence: 12:00 + same-key suppressed 18:00 is flip-ready shape", () => {
    const key = "2026-12-24|stale,missing-recent|2026-12-24";
    const r = evaluateCert4FlipEvidence([
      { today: "2026-12-24", slot: "12:00", key, suppressed: false },
      { today: "2026-12-24", slot: "18:00", key, suppressed: true },
    ]);
    expect(r.flip_ready).toBe(true);
    expect(r.basis).toBe("same_key_suppressed");
    expect(r.requires_commander_letter_ref).toBe(true);
    expect(r.certificate_flipped).toBe(false);
    expect(r.price).toBeNull();
  });

  it("cert4 evidence: new named key at 18:00 also counts, silent repeat does not", () => {
    const ready = evaluateCert4FlipEvidence([
      { today: "2026-12-24", slot: "12:00", key: "a", suppressed: false },
      { today: "2026-12-24", slot: "18:00", key: "b", suppressed: false },
    ]);
    expect(ready.flip_ready).toBe(true);
    expect(ready.basis).toBe("new_named_key");
    const silentRepeat = evaluateCert4FlipEvidence([
      { today: "2026-12-24", slot: "12:00", key: "a", suppressed: false },
      { today: "2026-12-24", slot: "18:00", key: "a", suppressed: false },
    ]);
    expect(silentRepeat.flip_ready).toBe(false);
  });

  it("cert4 evidence: one slot only, or slots on different days, is not ready", () => {
    expect(
      evaluateCert4FlipEvidence([
        { today: "2026-12-24", slot: "12:00", key: "a", suppressed: false },
      ]).flip_ready,
    ).toBe(false);
    expect(
      evaluateCert4FlipEvidence([
        { today: "2026-12-24", slot: "12:00", key: "a", suppressed: false },
        { today: "2026-12-25", slot: "18:00", key: "a", suppressed: true },
      ]).flip_ready,
    ).toBe(false);
    expect(evaluateCert4FlipEvidence([]).flip_ready).toBe(false);
  });

  it("bad inputs fail closed", () => {
    expect(() => evaluateBackupAlert(packs, "2026-02-31")).toThrow(
      "bad_backup_date",
    );
    expect(() =>
      evaluateBackupAlert([{ date: "2026-12-23", bytes: -1 }], "2026-12-23"),
    ).toThrow("bad_backup_pack_bytes");
    expect(() =>
      decideBackupAlertDedup(
        { lastKey: null, runs: -1, suppressed: 0 },
        evaluateBackupAlert(packs, "2026-12-24"),
      ),
    ).toThrow("bad_backup_dedup_state");
    expect(() =>
      evaluateCert4FlipEvidence([
        // @ts-expect-error slot must be 12:00 or 18:00
        { today: "2026-12-24", slot: "09:00", key: "a", suppressed: false },
      ]),
    ).toThrow("bad_backup_run_slot");
  });
});

describe("strict backup flag validation (homoglyph + strict types)", () => {
  it("exact flag names with exact types pass, nested included", () => {
    expect(() =>
      assertStrictBackupFlags({
        accepted: false,
        price: null,
        judgment: null,
        suppressed: true,
        certificate_flipped: false,
        runs: [{ slot: "18:00", suppressed: true, price: null }],
      }),
    ).not.toThrow();
  });

  it("homoglyph flag keys are rejected, not silently ignored", () => {
    for (const bad of [
      { "accepteԁ": true },
      { "presenтed": true },
      { "senт": true },
      { "judgmenт": "pass" },
      { "prіce": 0 },
      { "accep​ted": true },
      { "ａccepted": true },
      { nested: { "flip_ready": true, "certificaтe_flipped": true } },
    ]) {
      expect(() => assertStrictBackupFlags(bad)).toThrow(
        "bad_backup_homoglyph_flag",
      );
    }
  });

  it("strict types: boolean flags reject 0/1/strings, price/judgment must be null", () => {
    for (const bad of [
      { accepted: 0 },
      { suppressed: 1 },
      { flip_ready: "false" },
      { price: 0 },
      { price: false },
      { judgment: "pass" },
      { runs: [{ suppressed: "true" }] },
    ]) {
      expect(() => assertStrictBackupFlags(bad)).toThrow(
        "bad_backup_flag_type",
      );
    }
  });

  it("non-object top level and class instances fail closed", () => {
    expect(() => assertStrictBackupFlags("accepted")).toThrow(
      "bad_backup_flags_shape",
    );
    expect(() => assertStrictBackupFlags(null)).toThrow(
      "bad_backup_flags_shape",
    );
    expect(() => assertStrictBackupFlags(new Date())).toThrow(
      "bad_backup_flags_shape",
    );
  });
});
