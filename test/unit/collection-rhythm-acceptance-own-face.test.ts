import { describe, expect, it } from "vitest";
import { evaluateCollectionRhythm } from "../../src/lib/collection-rhythm-acceptance-core";

const D = 86400_000;
const NOW = 1766534400000;
const daily = Array.from({ length: 14 }, (_, i) => NOW - i * D);
const clean = () => ({
  source: "unctad",
  entries: 42,
  latest_at: NOW,
  active_at: daily,
});

describe("collection rhythm acceptance own face (sellable=0)", () => {
  it("clean row still passes, sellable 0", () => {
    const r = evaluateCollectionRhythm([clean()], NOW) as any;
    expect(r.verdict).toBe("steady");
    expect(r.sellable).toBe(0);
    expect(r.sources[0].combined).toBe("pass");
  });

  it("accessor row refused with zero getter calls (no split verdict)", () => {
    let calls = 0;
    const row: any = { entries: 42, latest_at: NOW, active_at: daily };
    Object.defineProperty(row, "source", {
      enumerable: true,
      get() {
        calls++;
        return calls === 1 ? "unctad" : "other";
      },
    });
    expect(() => evaluateCollectionRhythm([row], NOW)).toThrow(
      "bad_collection_rhythm_input",
    );
    expect(calls).toBe(0);
  });

  it("inherited fields cannot impersonate a declared row", () => {
    const row = Object.create(clean());
    expect(() => evaluateCollectionRhythm([row], NOW)).toThrow();
  });

  it("hidden, symbol and ghost keys refused", () => {
    const hidden: any = clean();
    Object.defineProperty(hidden, "entries", { enumerable: false, value: 42 });
    expect(() => evaluateCollectionRhythm([hidden], NOW)).toThrow(
      "bad_collection_rhythm_input",
    );
    const sym: any = clean();
    sym[Symbol("x")] = 1;
    expect(() => evaluateCollectionRhythm([sym], NOW)).toThrow(
      "bad_collection_rhythm_input",
    );
    const ghost: any = { ...clean(), sellable: 1 };
    expect(() => evaluateCollectionRhythm([ghost], NOW)).toThrow(
      "bad_collection_rhythm_input",
    );
  });

  it("array element accessor and over-cap sources refused", () => {
    let calls = 0;
    const arr: any[] = [];
    Object.defineProperty(arr, "0", {
      enumerable: true,
      get() {
        calls++;
        return clean();
      },
    });
    arr.length = 1;
    expect(() => evaluateCollectionRhythm(arr, NOW)).toThrow(
      "bad_collection_rhythm_input",
    );
    expect(calls).toBe(0);
    const many = Array.from({ length: 4097 }, () => clean());
    expect(() => evaluateCollectionRhythm(many, NOW)).toThrow(
      "bad_collection_rhythm_input",
    );
  });
});
