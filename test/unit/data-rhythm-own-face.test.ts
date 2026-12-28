import { describe, expect, it } from "vitest";
import { evaluateDataRhythm } from "../../src/lib/data-rhythm-core";

const D = 86400_000;
const NOW = 1766534400000;
const clean = () => ({
  source: "monthly",
  entries: 3,
  latest_at: NOW,
  active_at: [NOW - 60 * D, NOW - 30 * D, NOW],
  expected_interval_days: 30,
});

describe("data rhythm own face (sellable=0)", () => {
  it("clean producer row still passes", () => {
    const r = evaluateDataRhythm([clean()], NOW) as any;
    expect(r.verdict).toBe("steady");
    expect(r.sources[0].active_days).toBe(3);
    expect(r.sellable).toBe(0);
  });

  it("inherited and accessor fields cannot impersonate a row", () => {
    const inherited = Object.create(clean());
    expect(() => evaluateDataRhythm([inherited], NOW)).toThrow(
      "bad_data_rhythm_input",
    );

    let calls = 0;
    const accessor = clean() as any;
    Object.defineProperty(accessor, "active_at", {
      enumerable: true,
      get() {
        calls++;
        return [NOW];
      },
    });
    expect(() => evaluateDataRhythm([accessor], NOW)).toThrow(
      "bad_data_rhythm_input",
    );
    expect(calls).toBe(0);
  });

  it("hidden, symbol, ghost and polluted arrays are refused", () => {
    const hidden = clean() as any;
    Object.defineProperty(hidden, "extra", { value: 1 });
    expect(() => evaluateDataRhythm([hidden], NOW)).toThrow();

    const symbol = clean() as any;
    symbol[Symbol("x")] = 1;
    expect(() => evaluateDataRhythm([symbol], NOW)).toThrow();

    expect(() =>
      evaluateDataRhythm([{ ...clean(), ghost: true } as never], NOW),
    ).toThrow();

    const rows = [clean()] as any;
    rows.extra = clean();
    expect(() => evaluateDataRhythm(rows, NOW)).toThrow();

    const active = [NOW] as any;
    active.extra = NOW;
    expect(() =>
      evaluateDataRhythm([{ ...clean(), active_at: active }], NOW),
    ).toThrow();
  });

  it("active timestamp accessors are refused without calls and caps hold", () => {
    let calls = 0;
    const active = [NOW];
    Object.defineProperty(active, "0", {
      enumerable: true,
      get() {
        calls++;
        return NOW;
      },
    });
    expect(() =>
      evaluateDataRhythm([{ ...clean(), active_at: active }], NOW),
    ).toThrow();
    expect(calls).toBe(0);

    expect(() =>
      evaluateDataRhythm(
        [{ ...clean(), active_at: Array(4097).fill(NOW) }],
        NOW,
      ),
    ).toThrow();
    expect(() =>
      evaluateDataRhythm(Array(4097).fill(clean()), NOW),
    ).toThrow();
  });
});
