/**
 * Brain blueprint body122: stored-line / commitment-what / client-label
 * caps were raw slices — an astral character straddling the cap split
 * into a lone high surrogate (UTF-8 efbfbd downstream), and stored or
 * model-emitted lone surrogates passed through raw.
 */
import { describe, it, expect, vi } from "vitest";
import { cleanStored, storedLine } from "../../src/lib/stored-data";
import { resolveClientLabel } from "../../src/mcp/client-label";
import { judgeCommitment } from "../../src/when/pass";
import { makeTestEnv, makeTestDb } from "../helpers/make-env";
import type { Env } from "../../src/env";

const ASTRAL = "\u{1F600}";

describe("body122 stored line surrogate", () => {
  it("drops a straddling astral character whole, keeps one inside, strips stored halves", () => {
    expect(storedLine("a".repeat(119) + ASTRAL + "b", 120)).toBe("a".repeat(119));
    expect(storedLine("a".repeat(118) + ASTRAL + "b", 120)).toBe("a".repeat(118) + ASTRAL);
    expect(storedLine("x\ud800y\udc00z", 120)).toBe("xyz");
    expect(cleanStored("keep " + ASTRAL + " drop \ud800 half")).toBe("keep " + ASTRAL + " drop half");
  });

  it("client label 48 cap drops straddling astral whole and strips lone halves", async () => {
    const env = { OAUTH_PROVIDER: { unwrapToken: vi.fn().mockResolvedValue(null), lookupClient: vi.fn().mockResolvedValue(null) } } as unknown as Env;
    expect(await resolveClientLabel({ clientName: "c".repeat(47) + ASTRAL + "d" }, undefined, env, "b1")).toBe("c".repeat(47));
    expect(await resolveClientLabel({ clientName: "Cl\ud800aude " + ASTRAL }, undefined, env, "b2")).toBe("Claude " + ASTRAL);
  });

  it("commitment what 120 cap drops straddling astral whole and strips model lone halves", async () => {
    const what = "w".repeat(119) + ASTRAL + "tail";
    const payload = JSON.stringify({ is_commitment: true, what, due_at: "2026-01-30", confidence: 0.9 });
    const ai = {
      run: vi.fn().mockResolvedValue(new ReadableStream({
        start(c) {
          c.enqueue(new TextEncoder().encode(`data: {"response":${JSON.stringify(payload)}}\n\n`));
          c.enqueue(new TextEncoder().encode("data: [DONE]\n\n"));
          c.close();
        },
      })),
    } as unknown as Ai;
    const env = makeTestEnv(makeTestDb(), { AI: ai });
    const out = await judgeCommitment("File it by Jan 30", Date.UTC(2026, 0, 15), env);
    expect(out.outcome).toBe("commitment");
    if (out.outcome === "commitment") expect(out.what).toBe("w".repeat(119));
  });
});
