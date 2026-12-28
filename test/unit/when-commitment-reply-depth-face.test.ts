/**
 * Brain235: the when-commitment reply's 64Ki cap bounded bytes, not
 * nesting — an unknown field nested thousands deep reached both
 * JSON.parse calls whole. Producer shape is one flat record.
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

const base = (extra: string) =>
  `{"is_commitment":true,"what":"File it","due_at":"2026-01-30","confidence":0.9${extra}}`;

describe("when commitment reply depth face (brain235)", () => {
  it("keeps a clean flat commitment, brackets inside strings intact", async () => {
    const out = await judge(base(`,"note":"[[[[[[[[[[ \\" {{{{{{{{"`));
    expect(out).toEqual({
      outcome: "commitment", what: "File it",
      dueAt: Date.parse("2026-01-30"), confidence: 0.9, kind: "due",
    });
  });

  it("reads depth bombs as failed, never a guessed commitment", async () => {
    const arrayBomb = "[".repeat(5000) + "]".repeat(5000);
    expect(await judge(base(`,"pad":${arrayBomb}`))).toEqual({ outcome: "failed" });
    let objectBomb = "1";
    for (let i = 0; i < 100; i++) objectBomb = `{"a":${objectBomb}}`;
    expect(await judge(base(`,"pad":${objectBomb}`))).toEqual({ outcome: "failed" });
  });

  it("at-cap depth 8 passes, 9 refuses", async () => {
    // Root object is depth 1; pad nested arrays add the rest.
    const atCap = "[".repeat(7) + "]".repeat(7);
    expect((await judge(base(`,"pad":${atCap}`))).outcome).toBe("commitment");
    const overCap = "[".repeat(8) + "]".repeat(8);
    expect(await judge(base(`,"pad":${overCap}`))).toEqual({ outcome: "failed" });
  });
});
