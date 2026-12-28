import { describe, expect, it } from "vitest";
import { parseFetchedSeries, fetchChartSource } from "../../src/lib/chart-source-fetch-core";

const today = new Date().toISOString().slice(0, 10);

describe("chart-source-fetch own face", () => {
  it("clean wrapper/array/point unchanged, fetch carries sellable=0", async () => {
    expect(parseFetchedSeries({ data: [{ day: today, value: 2 }] }))
      .toEqual([{ day: today, entries: 2 }]);
    const ok = async () => new Response(JSON.stringify([{ day: today, entries: 3 }]),
      { status: 200, headers: { "content-type": "application/json" } });
    const r = await fetchChartSource("https://api.example.com/series", ok as never);
    expect(r.points).toEqual([{ day: today, entries: 3 }]);
    expect(r.sellable).toBe(0);
  });

  it("inherited/accessor/hidden/symbol/ghost/sparse refused, getter zero calls", () => {
    let calls = 0;
    const getter = () => { calls++; return [{ day: today, value: 1 }]; };
    const inheritedWrapper = Object.create({ series: [{ day: today, value: 1 }] });
    const accessorWrapper: Record<string, unknown> = {};
    Object.defineProperty(accessorWrapper, "series", { enumerable: true, get: getter });
    const hiddenWrapper: Record<string, unknown> = { series: [{ day: today, value: 1 }] };
    Object.defineProperty(hiddenWrapper, "meta", { enumerable: false, value: 1 });
    const symbolWrapper: Record<string, unknown> = { series: [{ day: today, value: 1 }] };
    Object.defineProperty(symbolWrapper, Symbol("x"), { enumerable: true, value: 1 });
    const ghostList = [{ day: today, value: 1 }] as unknown[] & Record<string, unknown>;
    ghostList.extra = 1;
    const sparse: unknown[] = [];
    sparse.length = 1;
    const accessorList: unknown[] = [];
    Object.defineProperty(accessorList, "0", {
      enumerable: true, get: () => { calls++; return { day: today, value: 1 }; },
    });
    accessorList.length = 1;
    const inheritedPoint = Object.create({ day: today, value: 1 });
    const accessorPoint: Record<string, unknown> = { day: today };
    Object.defineProperty(accessorPoint, "value", {
      enumerable: true, get: () => { calls++; return 1; },
    });
    for (const b of [inheritedWrapper, accessorWrapper, hiddenWrapper, symbolWrapper,
      ghostList, sparse, accessorList, [inheritedPoint], [accessorPoint]])
      expect(() => parseFetchedSeries(b)).toThrow("bad_source_response");
    expect(calls).toBe(0);
  });
});
