/**
 * Brain203: the when-commitment model reply was the one uncapped sibling
 * parser — greedy-matched and JSON.parsed whole, twice, with U+FFFD /
 * control chars in `what` persisted as-is.
 */
import { describe, it, expect, vi } from "vitest";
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
const content = "Need to file the annual report by January 30th.";
const judge = (payload: string) =>
  judgeCommitment(content, REFERENCE_DATE, makeTestEnv(makeTestDb(), { AI: makeAI(payload) }));

describe("when commitment reply stored face (brain203)", () => {
  it("keeps a clean commitment, astral text preserved", async () => {
    const out = await judge(`{"is_commitment":true,"what":"File it 📋 now","due_at":"2026-01-30","confidence":0.9}`);
    expect(out).toEqual({
      outcome: "commitment", what: "File it 📋 now",
      dueAt: Date.parse("2026-01-30"), confidence: 0.9, kind: "due",
    });
  });

  it("reads an oversized reply as failed, never a guessed commitment", async () => {
    const pad = "x".repeat(64 * 1024);
    const out = await judge(`{"is_commitment":true,"what":"File it","due_at":"2026-01-30","confidence":0.9,"pad":"${pad}"}`);
    expect(out).toEqual({ outcome: "failed" });
  });

  it("declines dirty what (U+FFFD / control) with zero U+FFFD out", async () => {
    for (const what of ["File \uFFFD it", "File\u0007it", "File\nit"]) {
      const out = await judge(JSON.stringify({
        is_commitment: true, what, due_at: "2026-01-30", confidence: 0.9,
      }));
      expect(out).toEqual({ outcome: "declined" });
      expect(JSON.stringify(out)).not.toContain("\uFFFD");
    }
  });
});
