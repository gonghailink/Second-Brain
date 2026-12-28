import { describe, expect, it } from "vitest";
import {
  parseStoredDailyKvWriteCount,
  parseStoredDeliveryMap,
  parseStoredPushLease,
} from "../../src/push/send";

const NOW = Date.UTC(2026, 11, 28, 2, 0, 0);

describe("brain166 push stored faces", () => {
  it("lease: clean producer shape passes, planted future/Infinity/ghost reads absent", () => {
    const clean = JSON.stringify({ token: "tok-😀", until: NOW + 60_000 });
    expect(parseStoredPushLease(clean, NOW)).toEqual({ token: "tok-😀", until: NOW + 60_000 });
    expect(parseStoredPushLease(JSON.stringify({ token: "t", until: NOW - 1000 }), NOW))
      .toEqual({ token: "t", until: NOW - 1000 }); // expired still parses; caller judges
    for (const raw of [
      '{"token":"t","until":1e999}',
      JSON.stringify({ token: "t", until: NOW + 86_400_000 }),
      JSON.stringify({ token: "t", until: NOW + 60_000, sellable: 1 }),
      JSON.stringify({ token: "", until: NOW }),
      JSON.stringify({ token: "t", until: NOW + 0.5 }),
      JSON.stringify({ token: "t\ud800", until: NOW }),
      '"lease"', "[]", "{bad", "x".repeat(2000),
    ]) expect(parseStoredPushLease(raw, NOW)).toBeNull();
    expect(parseStoredPushLease(null, NOW)).toBeNull();
  });

  it("daily count: bounded safe integer today only, plants read recoverable 0", () => {
    const today = new Date(NOW).toISOString().slice(0, 10);
    expect(parseStoredDailyKvWriteCount(JSON.stringify({ date: today, count: 342 }), NOW)).toBe(342);
    expect(parseStoredDailyKvWriteCount(JSON.stringify({ date: "2026-12-27", count: 342 }), NOW)).toBe(0);
    for (const count of [-1, 1.5, 1e999, 10001, "5"]) {
      expect(parseStoredDailyKvWriteCount(`{"date":"${today}","count":${JSON.stringify(count)}}`, NOW)).toBe(0);
    }
    expect(parseStoredDailyKvWriteCount(`{"date":"${today}","count":5,"x":1}`, NOW)).toBe(0);
    expect(parseStoredDailyKvWriteCount(null, NOW)).toBe(0);
  });

  it("delivery map: future w drops only that entry, clean and legacy shapes pass", () => {
    const raw = JSON.stringify({
      "entry-😀": { w: NOW - 1000, s: ["hash-a", "hash-a", "*"] },
      legacy: NOW - 2000,
      future: { w: NOW + 86_400_000, s: ["*"] },
      infinity: { w: 1e999, s: ["*"] },
      ghost: { w: NOW, s: [], sellable: 1 },
      badhash: { w: NOW, s: ["ok", 7] },
      toomany: { w: NOW, s: Array.from({ length: 257 }, (_, i) => `h${i}`) },
    });
    const map = parseStoredDeliveryMap(raw, NOW);
    expect(map).toEqual({
      "entry-😀": { w: NOW - 1000, s: ["hash-a", "*"] },
      legacy: { w: NOW - 2000, s: ["*"] },
    });
    expect(JSON.stringify(map)).not.toContain("\ufffd");
    expect(parseStoredDeliveryMap('"map"', NOW)).toEqual({});
    expect(parseStoredDeliveryMap("x".repeat(8 * 1024 * 1024 + 1), NOW)).toEqual({});
    expect(parseStoredDeliveryMap(null, NOW)).toEqual({});
  });
});
