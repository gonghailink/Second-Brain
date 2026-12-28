/**
 * Brain223: migration ledger depth face. The 4096-char cap bounded size,
 * not nesting -- a corrupt blob could nest an unknown key ~2000 deep
 * inside the budget and hand JSON.parse a depth bomb, though the
 * producer state is one flat record. Over-deep reads absent (restart).
 */
import { describe, it, expect } from "vitest";
import { parseStoredMigrationState } from "../../src/migration/embedding";

const NOW = 1_798_423_200_000;
const good = {
  model: "embed-v2", startedAt: NOW - 60_000,
  cursorCreatedAt: NOW - 30_000, cursorId: "entry-[{\\\"🧠\\\"}]-1",
  processed: 25, failed: 1, totalAtStart: 400,
};

describe("migration ledger depth face", () => {
  it("clean flat shape passes, brackets/escapes inside strings intact", () => {
    expect(parseStoredMigrationState(JSON.stringify(good), NOW)).toEqual(good);
  });

  it("depth bombs read absent within the char budget", () => {
    const bomb = (n: number) =>
      `{"x":${"[".repeat(n)}1${"]".repeat(n)}}`;
    expect(bomb(1500).length).toBeLessThanOrEqual(4096);
    expect(parseStoredMigrationState(bomb(1500), NOW)).toBeNull();
    const objBomb = (n: number) => `{"x":${'{"a":'.repeat(n)}1${"}".repeat(n)}}`;
    expect(parseStoredMigrationState(objBomb(100), NOW)).toBeNull();
    // A valid-looking state carrying a deep unknown field still absent.
    const deep = JSON.stringify(good).slice(0, -1)
      + `,"x":${"[".repeat(50)}1${"]".repeat(50)}}`;
    expect(parseStoredMigrationState(deep, NOW)).toBeNull();
  });

  it("at-cap depth passes the scan (shape check then decides), over-cap refused", () => {
    // Root object depth 1 + 7 nested arrays = 8: scan passes, unknown
    // key shape check reads absent. 8 nested arrays = 9: scan refuses.
    const atCap = `{"x":${"[".repeat(7)}1${"]".repeat(7)}}`;
    const overCap = `{"x":${"[".repeat(8)}1${"]".repeat(8)}}`;
    expect(parseStoredMigrationState(atCap, NOW)).toBeNull();
    expect(parseStoredMigrationState(overCap, NOW)).toBeNull();
    // Brackets inside a string never count toward depth.
    const stringy = { ...good, cursorId: "[".repeat(100) };
    expect(parseStoredMigrationState(JSON.stringify(stringy), NOW)).toEqual(stringy);
  });
});
