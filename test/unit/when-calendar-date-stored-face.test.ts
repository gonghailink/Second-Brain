/**
 * Brain196: an impossible calendar date (2026-02-31, month 13, 24:00)
 * rolled through Date.UTC into a different real day instead of reading
 * as unparseable — persisted as that other day's when anchor. Real
 * dates, leap days included, anchor exactly as before.
 */
import { describe, it, expect, vi } from "vitest";
import { isRealCalendarDate, zonedMsFromBareIso } from "../../src/when/timezone";
import { judgeCommitment } from "../../src/when/pass";
import { makeTestEnv, makeTestDb } from "../helpers/make-env";

function makeAI(payload: string) {
  return {
    run: vi.fn().mockResolvedValue(new ReadableStream({
      start(c) {
        c.enqueue(new TextEncoder().encode(`data: {"response":${JSON.stringify(payload)}}\n\n`));
        c.enqueue(new TextEncoder().encode("data: [DONE]\n\n"));
        c.close();
      },
    })),
  } as unknown as Ai;
}

const REFERENCE_DATE = Date.UTC(2026, 0, 15);

describe("brain196 when calendar date stored face", () => {
  it("anchors real dates unchanged, leap day included", () => {
    expect(isRealCalendarDate(2024, 1, 29)).toBe(true);
    expect(isRealCalendarDate(2026, 0, 30)).toBe(true);
    expect(zonedMsFromBareIso("2024-02-29", "UTC")).toBe(Date.UTC(2024, 1, 29));
    expect(zonedMsFromBareIso("2026-09-23T09:00:00", "America/New_York")).toBe(Date.UTC(2026, 8, 23, 13));
    expect(zonedMsFromBareIso("2026-09-23 23:59:59", "UTC")).toBe(Date.UTC(2026, 8, 23, 23, 59, 59));
  });

  it("reads impossible dates and wall-clock times as unparseable, never rolled over", () => {
    for (const raw of [
      "2026-02-31", "2026-02-29", "2026-13-01", "2026-00-10", "2026-04-31",
      "2026-01-00", "2026-01-32", "2026-01-30T24:00", "2026-01-30T09:60",
      "2026-01-30T09:00:60", "2026-01-30T99:99:99",
    ]) {
      expect(zonedMsFromBareIso(raw, "UTC")).toBeNull();
    }
    expect(isRealCalendarDate(2026, 1, 31)).toBe(false);
    expect(isRealCalendarDate(2026, 12, 1)).toBe(false);
  });

  it("declines a model commitment whose due_at names no real day", async () => {
    for (const due of ["2026-02-31", "2026-13-30", "2026-04-31"]) {
      const env = makeTestEnv(makeTestDb(), {
        AI: makeAI(`{"is_commitment": true, "what": "Do the thing", "due_at": "${due}", "confidence": 0.95}`),
      });
      expect(await judgeCommitment("Do the thing by then", REFERENCE_DATE, env)).toEqual({ outcome: "declined" });
    }
    const env = makeTestEnv(makeTestDb(), {
      AI: makeAI(`{"is_commitment": true, "what": "Do the thing", "due_at": "2026-01-30", "confidence": 0.95}`),
    });
    const out = await judgeCommitment("Do the thing by Jan 30", REFERENCE_DATE, env);
    expect(out.outcome).toBe("commitment");
    if (out.outcome === "commitment") expect(out.dueAt).toBe(Date.parse("2026-01-30"));
  });
});
