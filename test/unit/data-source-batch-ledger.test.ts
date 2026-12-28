import { describe, expect, it } from "vitest";
import { dataSourceBatchLedger } from "../../src/lib/data-source-batch-ledger-core";

const T0 = 1798430400000; // planned beat
const WIN = 30 * 60 * 1000;

describe("批次账 round_id 账本核 (应到实到缺谁迟到, sellable=0)", () => {
  it("全到准时: complete+onTime, 零偏差", () => {
    const r = dataSourceBatchLedger({
      roundId: "20261228T0800+08",
      scheduledAtMs: T0,
      windowMs: WIN,
      expected: ["land_registry", "coingecko", "adsb"],
      arrivals: [
        { sourceId: "land_registry", status: "ok", arrivedAtMs: T0 + 60_000 },
        { sourceId: "coingecko", status: "ok", arrivedAtMs: T0 + WIN },
        { sourceId: "adsb", status: "ok", arrivedAtMs: T0 + 1 },
      ],
    });
    expect(r).toMatchObject({
      roundId: "20261228T0800+08",
      expected: 3,
      arrived: 3,
      missing: [],
      late: [],
      complete: true,
      onTime: true,
      deviations: [],
      sellable: 0,
    });
  });

  it("缺谁/迟到/失败逐项具名: 失败不算到, 迟到标 late 不冒充准时", () => {
    const r = dataSourceBatchLedger({
      roundId: "20261228T2000+08",
      scheduledAtMs: T0,
      windowMs: WIN,
      expected: ["a", "b", "c", "d"],
      arrivals: [
        { sourceId: "a", status: "ok", arrivedAtMs: T0 + WIN + 5000 },
        { sourceId: "b", status: "fail", arrivedAtMs: T0 + 1000 },
        { sourceId: "d", status: "ok", arrivedAtMs: T0 + 1000 },
      ],
    });
    expect(r.complete).toBe(false);
    expect(r.onTime).toBe(false);
    expect(r.arrived).toBe(2);
    expect(r.missing).toEqual(["b", "c"]);
    expect(r.failed).toEqual(["b"]);
    expect(r.late).toEqual(["a"]);
    expect(r.deviations).toContainEqual({
      sourceId: "a",
      kind: "late",
      lateByMs: 5000,
    });
    expect(r.deviations).toContainEqual({ sourceId: "b", kind: "failed" });
    expect(r.deviations).toContainEqual({ sourceId: "c", kind: "missing" });
  });

  it("幂等: 重复到达只计一次取最早并具名, 意外源具名不吸收", () => {
    const r = dataSourceBatchLedger({
      roundId: "r1",
      scheduledAtMs: T0,
      windowMs: WIN,
      expected: ["a", "a", "b"],
      arrivals: [
        { sourceId: "a", status: "ok", arrivedAtMs: T0 + WIN + 9999 },
        { sourceId: "a", status: "ok", arrivedAtMs: T0 + 1000 },
        { sourceId: "b", status: "ok", arrivedAtMs: T0 + 1000 },
        { sourceId: "stray", status: "ok", arrivedAtMs: T0 + 1000 },
      ],
    });
    expect(r.expected).toBe(2);
    expect(r.arrived).toBe(2);
    expect(r.duplicates).toEqual(["a"]);
    expect(r.unexpected).toEqual(["stray"]);
    expect(r.late).toEqual([]);
    expect(r.complete).toBe(true);
    expect(r.onTime).toBe(true);
  });

  it("失败后重试成功: 不再缺, 坏时刻/脏 id 不算到", () => {
    const r = dataSourceBatchLedger({
      roundId: "r2",
      scheduledAtMs: T0,
      windowMs: WIN,
      expected: ["a", "b"],
      arrivals: [
        { sourceId: "a", status: "fail", arrivedAtMs: T0 },
        { sourceId: "a", status: "ok", arrivedAtMs: T0 + 2000 },
        { sourceId: "b", status: "ok", arrivedAtMs: "soon" },
        { sourceId: "\uD800", status: "ok", arrivedAtMs: T0 },
      ],
    });
    expect(r.missing).toEqual(["b"]);
    expect(r.failed).toEqual(["b"]);
    expect(r.arrived).toBe(1);
  });

  it("继承/accessor 不冒充整轮, getter 零调用, 无 round_id 不 complete", () => {
    let calls = 0;
    const inherited = Object.create({
      roundId: "fake",
      expected: ["a"],
      arrivals: [{ sourceId: "a", status: "ok", arrivedAtMs: T0 }],
    });
    const r1 = dataSourceBatchLedger(inherited);
    expect(r1.roundId).toBeNull();
    expect(r1.expected).toBe(0);
    expect(r1.complete).toBe(false);

    const evil: Record<string, unknown> = {
      scheduledAtMs: T0,
      windowMs: WIN,
      expected: ["a"],
    };
    Object.defineProperty(evil, "arrivals", {
      enumerable: true,
      get() {
        calls++;
        return [{ sourceId: "a", status: "ok", arrivedAtMs: T0 }];
      },
    });
    const r2 = dataSourceBatchLedger(evil);
    expect(calls).toBe(0);
    expect(r2.missing).toEqual(["a"]);
    expect(r2.complete).toBe(false);
    expect(dataSourceBatchLedger(null).complete).toBe(false);
  });

  it("星平面 id 照常, 超界 expected 封顶不崩", () => {
    const many = Array.from({ length: 2000 }, (_, i) => `s${i}`);
    const r = dataSourceBatchLedger({
      roundId: "r3",
      scheduledAtMs: T0,
      windowMs: WIN,
      expected: ["源𐀀", ...many],
      arrivals: [
        { sourceId: "源𐀀", status: "ok", arrivedAtMs: T0 + 1 },
      ],
    });
    expect(r.expected).toBe(1024);
    expect(r.arrived).toBe(1);
    expect(r.missing).not.toContain("源𐀀");
    expect(JSON.stringify(r)).not.toContain("\uFFFD");
  });
});
