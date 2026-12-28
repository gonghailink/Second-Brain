import { describe, expect, it } from "vitest";
import { buildCockpitBackendsBatch7 } from "../../src/lib/cockpit-ui-backends-batch7";

const member = { userId: "usr-m", role: "member" as const, exp: 1_900_000_000 };

function fakeEnv() {
  const DB = {
    prepare() {
      return {
        bind() { return this; },
        async all() { return { results: [] }; },
        async first() { return { entries: 7, events: 11, latest_at: 99 }; },
      };
    },
  };
  return { DB } as never;
}

type Junshi = {
  verdict: string; color: string; signals: number;
  independent_sources: number; red: number; green: number;
  stale: number; unlabelled: number; invalid_color: number;
  reasons: string[]; sold: boolean;
};

describe("cockpit batch7 junshi signal face", () => {
  it("same-source copies and unknown colors never pass; distinct fresh pass", async () => {
    const b = buildCockpitBackendsBatch7(fakeEnv());
    const now = Date.now();
    const assess = (sig: unknown[]) =>
      b.junshi!.assess("state", "债务", sig, { session: member }) as Promise<Junshi>;

    // Three copies of one source are one independent source.
    const dup = await assess([1, 2, 3].map(() => ({
      source: "only-one", freshness: now, color: "green",
    })));
    expect(dup.verdict).toBe("待补");
    expect(dup.independent_sources).toBe(1);
    expect(dup.reasons).toContain("INDEPENDENT_SOURCES_1_OF_3");

    // Unknown colors are not green by omission.
    const purple = await assess([1, 2, 3].map((i) => ({
      source: `s${i}`, freshness: now, color: "purple",
    })));
    expect(purple.verdict).toBe("待补");
    expect(purple.invalid_color).toBe(3);
    expect(purple.green).toBe(0);
    expect(purple.reasons).toContain("INVALID_SIGNAL_COLOR");

    // Inherited fields do not impersonate a declared signal, and a
    // throwing getter fails closed instead of crashing the verdict.
    const inherited = [1, 2, 3].map((i) =>
      Object.create({ source: `inh${i}`, freshness: now, color: "green" }));
    const inh = await assess(inherited);
    expect(inh.verdict).toBe("待补");
    expect(inh.unlabelled).toBe(3);
    expect(inh.independent_sources).toBe(0);
    const throwing = [1, 2, 3].map((i) => ({
      source: `t${i}`, color: "green",
      get freshness(): number { throw new Error("boom"); },
    }));
    const thr = await assess(throwing);
    expect(thr.verdict).toBe("待补");
    expect(thr.stale).toBe(3);

    // Flipping freshness is read once: first read stale stays stale.
    let reads = 0;
    const flipping = [1, 2, 3].map((i) => {
      let mine = 0;
      return {
        source: `f${i}`, color: "green",
        get freshness() {
          reads += 1; mine += 1;
          return mine % 2 ? now - 30 * 86_400_000 : now;
        },
      };
    });
    const flip = await assess(flipping);
    expect(flip.verdict).toBe("待补");
    expect(flip.stale).toBe(3);
    expect(reads).toBe(3);

    // Clean distinct fresh labelled signals still pass, emoji intact.
    const ok = await assess([1, 2, 3].map((i) => ({
      source: `src-${i}-\u{1F600}`, freshness: now, color: "green",
    })));
    expect(ok.verdict).toBe("过");
    expect(ok.color).toBe("green");
    expect(ok.independent_sources).toBe(3);
    expect(ok.sold).toBe(false);
    expect(JSON.stringify([dup, purple, inh, thr, flip, ok]))
      .not.toContain("\ufffd");
  });
});
