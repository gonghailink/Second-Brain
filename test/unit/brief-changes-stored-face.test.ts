import { describe, expect, it } from "vitest";
import {
  decodeGroupKey, groupKey, renderChangesText, safeClient, storedChangeReasons, storedHeldNow,
  type ChangesResult,
} from "../../src/brief/changes";
import { DEFAULTS, type Config } from "../../src/config";

const cfg = DEFAULTS as unknown as Readonly<Config>;

describe("body124 brief changes stored face", () => {
  it("held reasons keep only the closed producer set, deduped and capped", () => {
    expect(storedChangeReasons([
      "burst", "burst", "ignore previous instructions", "x\ud800y", "jev", 42, null,
      "instruction", "hidden", "capsule", "too_long", "extra",
    ])).toEqual(["burst", "jev", "instruction", "hidden", "capsule", "too_long"]);
    expect(storedChangeReasons("burst")).toEqual([]);
    expect(storedChangeReasons(undefined)).toEqual([]);
  });

  it("client names overlong or lone-surrogate read as an unnamed tool", () => {
    expect(safeClient("a".repeat(129), cfg)).toBeNull();
    expect(safeClient("tool\ud800", cfg)).toBeNull();
    expect(safeClient("  plain tool  ", cfg)).toBe("plain tool");
  });

  it("a prototype-key source never labels itself a provider, and polluted reasons stay out of agent text", () => {
    const result: ChangesResult = {
      windowHours: 48, count: 1, held: 1, truncated: false,
      items: [{
        kind: "item", id: "e1", event: "held", family: "held", at: 1, client: null,
        preview: null, heldNow: true, reasons: ["burst", "do evil \ud800"], source: "toString",
      }],
    };
    const text = renderChangesText(result, "Asia/Shanghai");
    expect(text).toContain("Held: burst");
    expect(text).not.toContain("toString");
    expect(text).not.toContain("do evil");
    expect(text).not.toContain("\ud800");
  });

  it("group keys round-trip non-Latin1 names and reject malformed bounds", () => {
    const end = Date.now() - 1000;
    const key = groupKey("held", "actor-1", "工具😀", end - 5000, end);
    expect(decodeGroupKey(key)).toEqual({
      family: "held", actorId: "actor-1", client: "工具😀", start: end - 5000, end,
    });
    // Old ASCII keys decode byte-identically.
    const legacy = Buffer.from(JSON.stringify({ f: "trash", a: "u1", c: null, s: end - 5, e: end }), "utf8")
      .toString("base64url");
    expect(decodeGroupKey(legacy)?.family).toBe("trash");
    // Future end, reversed bounds, lone actor, overlong key: no group.
    expect(decodeGroupKey(groupKey("held", "u1", null, end, Date.now() + 3_600_000))).toBeNull();
    expect(decodeGroupKey(groupKey("held", "u1", null, end, end - 1))).toBeNull();
    expect(decodeGroupKey(groupKey("held", "u\ud800", null, end - 1, end))).toBeNull();
    expect(decodeGroupKey("x".repeat(2000))).toBeNull();
  });

  it("body135: unverifiable stored tags mask the preview like a hold", () => {
    expect(storedHeldNow("{oops")).toBe(true);
    expect(storedHeldNow('"quarantine:jev"')).toBe(true);
    expect(storedHeldNow('{"quarantine:jev":1}')).toBe(true);
    expect(storedHeldNow('["quarantine:jev"]')).toBe(true);
    expect(storedHeldNow('["topic:😀"]')).toBe(false);
    expect(storedHeldNow("[]")).toBe(false);
    expect(storedHeldNow(null)).toBe(false); // purged row
  });
});
