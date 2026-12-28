/**
 * Brain194: the stored night-summary blob rebuilds to producer shape --
 * bounded raw, ranAt a real past millisecond timestamp, counts bounded.
 * A planted future ranAt or huge count reads as no record, never as
 * last night's run in GET /stats/night.
 */
import { describe, it, expect, vi } from "vitest";
import { readNightSummary } from "../../src/runtime/night-summary";
import { makeTestEnv } from "../helpers/make-env";

function kvEnv(raw: string) {
  return makeTestEnv(undefined, {
    OAUTH_KV: { get: vi.fn().mockResolvedValue(raw), put: vi.fn(), delete: vi.fn(), list: vi.fn() } as any,
  });
}

const clean = {
  ranAt: 1_700_000_000_000,
  linksInferred: 3,
  insightsProposed: 0,
  digestsWritten: 1,
  claimsFlagged: 5,
  whenJudged: 2,
  whenExtracted: 1,
  whenSkipped: 0,
};

describe("night summary stored face", () => {
  it("reads a clean producer record and absent counts unchanged", async () => {
    expect(await readNightSummary(kvEnv(JSON.stringify(clean)), "ws-a")).toEqual(clean);
    const { whenJudged, whenExtracted, whenSkipped, ...older } = clean;
    expect(await readNightSummary(kvEnv(JSON.stringify(older)), "ws-a"))
      .toEqual({ ...older, whenJudged: 0, whenExtracted: 0, whenSkipped: 0 });
    // Boundary count still reads.
    expect(await readNightSummary(
      kvEnv(JSON.stringify({ ...clean, linksInferred: 1_000_000 })), "ws-a",
    )).toMatchObject({ linksInferred: 1_000_000 });
  });

  it("reads oversized blobs and unproducer ranAt as no record", async () => {
    const oversized = JSON.stringify({ ...clean, pad: "x".repeat(5000) });
    expect(await readNightSummary(kvEnv(oversized), "ws-a")).toBeNull();
    for (const ranAt of [Date.now() + 86_400_000, 1_700_000_000_000.5, -1, 0, 9_007_199_254_740_991]) {
      expect(await readNightSummary(kvEnv(JSON.stringify({ ...clean, ranAt })), "ws-a"), `ranAt=${ranAt}`).toBeNull();
    }
  });

  it("reads unbounded counts as no record, zero U+FFFD echo", async () => {
    for (const field of ["linksInferred", "whenJudged"] as const) {
      const raw = JSON.stringify({ ...clean, [field]: 1e15 });
      const out = await readNightSummary(kvEnv(raw), "ws-a");
      expect(out, field).toBeNull();
      expect(JSON.stringify(out)).not.toContain("�");
    }
    expect(await readNightSummary(
      kvEnv(JSON.stringify({ ...clean, claimsFlagged: 1_000_001 })), "ws-a",
    )).toBeNull();
  });
});
