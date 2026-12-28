/**
 * Brain162: embedding-migration ledger KV stored face. The blob was a
 * bare JSON.parse cast checked only for a string model — a future or
 * string-form cursor made the next page empty, so the batch reported
 * done and wrote finishedAt with the whole rebuild silently skipped.
 * Producer shape only; unverifiable reads absent (restart), never done.
 */
import { describe, it, expect } from "vitest";
import { parseStoredMigrationState } from "../../src/migration/embedding";

const NOW = 1_798_423_200_000;
const good = {
  model: "embed-v2", startedAt: NOW - 60_000,
  cursorCreatedAt: NOW - 30_000, cursorId: "entry-🧠-1",
  processed: 25, failed: 1, totalAtStart: 400,
};

describe("migration ledger stored face", () => {
  it("clean producer shape passes, astral cursor id intact, null cursor and finishedAt kept", () => {
    const state = parseStoredMigrationState(JSON.stringify(good), NOW);
    expect(state).toEqual(good);
    expect(JSON.stringify(state)).not.toContain("\uFFFD");
    expect(parseStoredMigrationState(JSON.stringify(
      { ...good, cursorCreatedAt: null, cursorId: null }), NOW))
      .toEqual({ ...good, cursorCreatedAt: null, cursorId: null });
    expect(parseStoredMigrationState(JSON.stringify(
      { ...good, finishedAt: NOW - 1000 }), NOW)?.finishedAt).toBe(NOW - 1000);
  });

  it("poisoned cursor/counts read absent, never a finished rebuild", () => {
    for (const bad of [
      { ...good, cursorCreatedAt: NOW + 86_400_000 },
      { ...good, cursorCreatedAt: "9999999999999" },
      { ...good, cursorCreatedAt: 9e15 },
      { ...good, cursorCreatedAt: NOW - 0.5 },
      { ...good, cursorCreatedAt: null },
      { ...good, cursorId: null },
      { ...good, cursorId: "" },
      { ...good, cursorId: "x".repeat(1025) },
      { ...good, cursorId: "bad\u0001id" },
      { ...good, cursorId: "lone\ud800" },
      { ...good, processed: "25" },
      { ...good, failed: -1 },
      { ...good, totalAtStart: 1e12 },
      { ...good, startedAt: NOW + 86_400_000 },
      { ...good, finishedAt: NOW - 120_000 },
      { ...good, sellable: 1 },
      { model: "embed-v2" },
    ]) {
      expect(parseStoredMigrationState(JSON.stringify(bad), NOW)).toBeNull();
    }
  });

  it("unverifiable blob reads absent, never throws", () => {
    for (const raw of [null, "", "not json", '"string"', "[1,2]", "42",
      JSON.stringify({ ...good, model: "m".repeat(5000) })]) {
      expect(parseStoredMigrationState(raw, NOW)).toBeNull();
    }
  });
});
