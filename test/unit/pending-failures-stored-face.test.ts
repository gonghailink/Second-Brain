import { describe, expect, it } from "vitest";
import { parseStoredPendingFailures } from "../../src/vectorize/pending";

// Brain171: the nightly re-embed failure-count KV blob was a bare
// JSON.parse cast with typeof checks only — a planted future/Infinity
// `at` never aged out (permanent demotion), a negative `n` never reached
// the demotion threshold, and an unbounded blob flowed into the
// demoted-id bind.
describe("parseStoredPendingFailures (brain171)", () => {
  const now = 1_798_425_250_000;

  it("keeps producer shapes, including the legacy bare count and astral ids", () => {
    const clean = { "e-🔥": { n: 3, at: now - 1000 }, e2: { n: 1, at: now } };
    expect(parseStoredPendingFailures(JSON.stringify(clean), now)).toEqual(clean);
    expect(parseStoredPendingFailures(JSON.stringify({ e3: 2 }), now)).toEqual({ e3: { n: 2, at: now } });
    expect(parseStoredPendingFailures(null, now)).toEqual({});
    expect(JSON.stringify(parseStoredPendingFailures(JSON.stringify(clean), now))).not.toContain("\uFFFD");
  });

  it("drops planted entries that would pin demotion or dodge it forever", () => {
    const blob = JSON.stringify({
      future: { n: 99, at: now + 86_400_000 },
      stale: { n: 99, at: now - 31 * 86_400_000 },
      negative: { n: -999, at: now },
      zero: { n: 0, at: now },
      fractional: { n: 2.5, at: now },
      huge: { n: 1e308, at: now },
      ghost: { n: 3, at: now, extra: 1 },
      missing: { n: 3 },
      "": { n: 3, at: now },
      ["x".repeat(200)]: { n: 3, at: now },
      ok: { n: 3, at: now },
    });
    expect(parseStoredPendingFailures(blob, now)).toEqual({ ok: { n: 3, at: now } });
    // 1e999 parses to Infinity: typeof number, at >= cutoff forever before.
    expect(parseStoredPendingFailures('{"inf":{"n":99,"at":1e999}}', now)).toEqual({});
    expect(parseStoredPendingFailures('{"inf":{"n":1e999,"at":' + now + "}}", now)).toEqual({});
    expect(parseStoredPendingFailures('{"neg":-5}', now)).toEqual({});
  });

  it("reads corrupt, non-record and oversize blobs as no counts, never throws", () => {
    expect(parseStoredPendingFailures("{corrupt", now)).toEqual({});
    expect(parseStoredPendingFailures(JSON.stringify("e1"), now)).toEqual({});
    expect(parseStoredPendingFailures(JSON.stringify([{ n: 3, at: now }]), now)).toEqual({});
    expect(parseStoredPendingFailures("42", now)).toEqual({});
    expect(parseStoredPendingFailures(" ".repeat(1024 * 1024 + 1), now)).toEqual({});
  });
});
