import { describe, expect, it } from "vitest";
import { dataSourceBatchLedger } from "../../src/lib/data-source-batch-ledger-core";

const T0 = 1798430400000;
const WIN = 30 * 60 * 1000;

describe("批次账截断面 (超界/脏条目具名, 不冒充 complete, sellable=0)", () => {
  it("expected 超 1024: 前段全到也不 complete, 截断具名", () => {
    const expected = Array.from({ length: 1025 }, (_, i) => `s${i}`);
    const r = dataSourceBatchLedger({
      roundId: "r-over",
      scheduledAtMs: T0,
      windowMs: WIN,
      expected,
      arrivals: expected
        .slice(0, 1024)
        .map((sourceId) => ({ sourceId, status: "ok", arrivedAtMs: T0 + 1 })),
    });
    expect(r.expected).toBe(1024);
    expect(r.arrived).toBe(1024);
    expect(r.missing).toEqual([]);
    expect(r.complete).toBe(false);
    expect(r.onTime).toBe(false);
    expect(r.rejected).toContain("expected_over_cap");
    expect(r.sellable).toBe(0);
  });

  it("元素 accessor 零调用: expected 脏槽挡 complete, arrival 脏槽具名", () => {
    let calls = 0;
    const expected: unknown[] = ["a"];
    Object.defineProperty(expected, "1", {
      enumerable: true,
      get() {
        calls++;
        return "b";
      },
    });
    expected.length = 2;
    const arrivals: unknown[] = [
      { sourceId: "a", status: "ok", arrivedAtMs: T0 + 1 },
    ];
    Object.defineProperty(arrivals, "1", {
      enumerable: true,
      get() {
        calls++;
        return { sourceId: "b", status: "ok", arrivedAtMs: T0 + 1 };
      },
    });
    arrivals.length = 2;
    const r = dataSourceBatchLedger({
      roundId: "r-acc",
      scheduledAtMs: T0,
      windowMs: WIN,
      expected,
      arrivals,
    });
    expect(calls).toBe(0);
    expect(r.arrived).toBe(1);
    expect(r.complete).toBe(false);
    expect(r.rejected).toContain("invalid_expected_id");
    expect(r.rejected).toContain("invalid_arrival_id");
  });

  it("expected 脏 id/数组污染具名: 有效源全到也不 complete", () => {
    const expected: unknown[] = ["a", "\uD800"];
    (expected as unknown as Record<string, unknown>).ghost = "x";
    const r = dataSourceBatchLedger({
      roundId: "r-dirty",
      scheduledAtMs: T0,
      windowMs: WIN,
      expected,
      arrivals: [{ sourceId: "a", status: "ok", arrivedAtMs: T0 + 1 }],
    });
    expect(r.missing).toEqual([]);
    expect(r.complete).toBe(false);
    expect(r.rejected).toContain("invalid_expected_id");
    expect(r.rejected).toContain("expected_extra_key");
  });

  it("时刻脏: 全到可 complete 但 onTime 不冒充; arrivals 超界具名", () => {
    const arrivals = Array.from({ length: 4097 }, () => ({
      sourceId: "a",
      status: "ok",
      arrivedAtMs: T0 + 1,
    }));
    const r = dataSourceBatchLedger({
      roundId: "r-time",
      scheduledAtMs: "soon",
      windowMs: -1,
      expected: ["a"],
      arrivals,
    });
    expect(r.complete).toBe(true);
    expect(r.onTime).toBe(false);
    expect(r.rejected).toContain("invalid_scheduled_at");
    expect(r.rejected).toContain("invalid_window");
    expect(r.rejected).toContain("arrivals_over_cap");
    expect(r.sellable).toBe(0);
  });
});
