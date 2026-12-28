import { describe, expect, it } from "vitest";
import { parseStoredVapidKeys } from "../../src/push/vapid";
import {
  parseStoredDailyKvWriteCount,
  parseStoredDeliveryMap,
  parseStoredPushLease,
  parseStoredPushSubscription,
} from "../../src/push/send";

const NOW = Date.UTC(2026, 11, 28, 2, 0, 0);
const nest = (depth: number) => "[".repeat(depth) + "]".repeat(depth);

describe("brain231 push depth face", () => {
  it("clean producer shapes pass, brackets inside strings do not count", () => {
    const lease = JSON.stringify({ token: "tok-[[[{{{\"\\", until: NOW + 60_000 });
    expect(parseStoredPushLease(lease, NOW)).toEqual({ token: "tok-[[[{{{\"\\", until: NOW + 60_000 });
    const today = new Date(NOW).toISOString().slice(0, 10);
    expect(parseStoredDailyKvWriteCount(JSON.stringify({ date: today, count: 7 }), NOW)).toBe(7);
    expect(parseStoredDeliveryMap(JSON.stringify({ e1: { w: NOW - 1, s: ["h[[["] } }), NOW))
      .toEqual({ e1: { w: NOW - 1, s: ["h[[["] } });
    const sub = JSON.stringify({
      endpoint: "https://push.example.com/send/abc",
      keys: { p256dh: "B" + "A".repeat(86), auth: "A".repeat(22) },
    });
    expect(parseStoredPushSubscription(sub)?.endpoint).toBe("https://push.example.com/send/abc");
  });

  it("depth bombs read absent on every push face", () => {
    expect(parseStoredVapidKeys(`{"publicKey":"${"B" + "A".repeat(86)}","privateKey":"${"A".repeat(43)}","x":${nest(60)}}`)).toBeNull();
    expect(parseStoredPushLease(`{"token":"t","until":${NOW},"x":${nest(200)}}`, NOW)).toBeNull();
    const today = new Date(NOW).toISOString().slice(0, 10);
    expect(parseStoredDailyKvWriteCount(`{"date":"${today}","count":7,"x":${nest(200)}}`, NOW)).toBe(0);
    expect(parseStoredDeliveryMap(`{"e1":{"w":${NOW - 1},"s":${nest(2000)}}}`, NOW)).toEqual({});
    expect(parseStoredPushSubscription(
      `{"endpoint":"https://push.example.com/x","keys":{"p256dh":"${"B" + "A".repeat(86)}","auth":"${"A".repeat(22)}"},"x":${nest(500)}}`,
    )).toBeNull();
  });
});
