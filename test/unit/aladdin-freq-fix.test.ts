/**
 * Monthly Aladdin sources must register expected_frequency_hours=720 in D1.
 * stats/ndrc were 24 (daily), pboc/safe 168 (weekly), eurostat NULL, so
 * freshness checks flagged normal monthly lag as overdue. The fix SQL is
 * idempotent (guarded on the old wrong value) and targets aladdin-db only.
 */
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const ROOT = resolve(import.meta.dirname, "../..");
const sql = readFileSync(
  resolve(ROOT, "docs/aladdin-freq-fix/expected-frequency-fix.sql"),
  "utf8",
);

const EXPECTED: Record<string, string> = {
  stats: "24",
  ndrc: "24",
  pboc: "168",
  safe: "168",
  eurostat: "NULL",
};

describe("aladdin expected_frequency_hours fix", () => {
  it("covers exactly the five monthly sources, all to 720", () => {
    const updates = [...sql.matchAll(/UPDATE aladdin_sources SET expected_frequency_hours = (\d+) WHERE id = '(\w+)'\s+AND expected_frequency_hours (?:= (\d+)|IS NULL);/g)];
    expect(updates.length).toBe(5);
    for (const [, hours, id, old] of updates) {
      expect(hours).toBe("720");
      expect(EXPECTED[id]).toBe(old ?? "NULL");
    }
    expect(new Set(updates.map((u) => u[2]))).toEqual(new Set(Object.keys(EXPECTED)));
  });

  it("touches no other table and deletes nothing", () => {
    const body = sql.split("\n").filter((l) => !l.trimStart().startsWith("--")).join("\n");
    expect(body).not.toMatch(/\b(DELETE|DROP|INSERT)\b/);
    expect(body).not.toMatch(/UPDATE (?!aladdin_sources)/);
  });
});
