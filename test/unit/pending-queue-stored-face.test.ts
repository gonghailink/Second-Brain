/**
 * Brain195: the nightly vectorize-pending queue blob rebuilds to producer
 * shape -- bounded raw, at most the nightly row cap, exact keys, clean
 * bounded id/source, bounded len, real past created_at, demoted 0/1.
 * Anything unverifiable reads as an empty queue, never a guessed embed.
 */
import { describe, it, expect } from "vitest";
import { parseStoredPendingQueue, VECTORIZE_PENDING_NIGHTLY_ROWS } from "../../src/vectorize/pending";

const NOW = 1_800_000_000_000;
const clean = [
  { id: "entry-1", len: 1200, source: "capture", created_at: NOW - 86_400_000, demoted: 0 },
  { id: "entry-2", len: 0, source: "mirror-\u{1F600}", created_at: NOW - 1000, demoted: 1 },
];

describe("pending queue stored face", () => {
  it("reads a clean producer queue and empty/null unchanged", () => {
    expect(parseStoredPendingQueue(JSON.stringify(clean), NOW)).toEqual(clean);
    expect(parseStoredPendingQueue("[]", NOW)).toEqual([]);
    expect(parseStoredPendingQueue(null, NOW)).toEqual([]);
  });

  it("reads corrupt, non-array, oversized and over-cap blobs as empty without throwing", () => {
    expect(parseStoredPendingQueue("{broken", NOW)).toEqual([]);
    expect(parseStoredPendingQueue(JSON.stringify({ id: "x" }), NOW)).toEqual([]);
    expect(parseStoredPendingQueue(JSON.stringify("entry-1"), NOW)).toEqual([]);
    expect(parseStoredPendingQueue(" ".repeat(16_385), NOW)).toEqual([]);
    const flood = Array.from({ length: VECTORIZE_PENDING_NIGHTLY_ROWS + 1 }, (_, i) => ({ ...clean[0], id: `e-${i}` }));
    expect(parseStoredPendingQueue(JSON.stringify(flood), NOW)).toEqual([]);
  });

  it("rejects dirty rows whole: no NaN budget, no impersonated id, zero U+FFFD", () => {
    const dirty: unknown[] = [
      [{ ...clean[0], len: "1200" }],
      [{ ...clean[0], len: -1 }],
      [{ ...clean[0], len: 1.5 }],
      [{ ...clean[0], id: 42 }],
      [{ ...clean[0], id: "bad\ud800id" }],
      [{ ...clean[0], source: null }],
      [{ ...clean[0], created_at: NOW + 86_400_000 }],
      [{ ...clean[0], demoted: 2 }],
      [{ ...clean[0], extra: true }],
      [clean[0], clean[0]],
      ["entry-1"],
    ];
    for (const d of dirty) {
      const out = parseStoredPendingQueue(JSON.stringify(d), NOW);
      expect(out).toEqual([]);
      expect(JSON.stringify(out)).not.toContain("\uFFFD");
    }
  });
});
