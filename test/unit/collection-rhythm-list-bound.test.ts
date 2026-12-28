import { describe, expect, it } from "vitest";
import { evaluateCollectionRhythm } from "../../src/lib/collection-rhythm-acceptance-core";

const D = 86400_000;
const NOW = 1766534400000;
const daily = Array.from({ length: 14 }, (_, i) => NOW - i * D);
const row = () => ({
  source: "unctad",
  entries: 42,
  latest_at: NOW,
  active_at: [...daily],
});

describe("collection rhythm sources list bound (sellable=0)", () => {
  it("clean list passes, sellable 0", () => {
    const r = evaluateCollectionRhythm([row()] as never, NOW) as any;
    expect(r.verdict).toBe("steady");
    expect(r.sellable).toBe(0);
    expect(r.source_count).toBe(1);
  });

  it("ghost/hidden/symbol list keys refuse whole input, getter zero", () => {
    let calls = 0;
    const ghost: any = [row()];
    ghost.extra = row();
    expect(() => evaluateCollectionRhythm(ghost, NOW)).toThrow(
      "bad_collection_rhythm_input",
    );
    const hidden: any = [row()];
    Object.defineProperty(hidden, "extra", { value: row() });
    expect(() => evaluateCollectionRhythm(hidden, NOW)).toThrow(
      "bad_collection_rhythm_input",
    );
    const sym: any = [row()];
    sym[Symbol("x")] = row();
    expect(() => evaluateCollectionRhythm(sym, NOW)).toThrow(
      "bad_collection_rhythm_input",
    );
    const accessor: any = [row()];
    Object.defineProperty(accessor, "extra", {
      enumerable: true,
      get() {
        calls++;
        return row();
      },
    });
    expect(() => evaluateCollectionRhythm(accessor, NOW)).toThrow(
      "bad_collection_rhythm_input",
    );
    expect(calls).toBe(0);
  });
});
