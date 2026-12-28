import { describe, expect, it } from "vitest";
import { decodeGroupKey, groupKey } from "../../src/brief/changes";

const b64 = (s: string) => Buffer.from(s, "utf8").toString("base64url");

describe("brain218 group key depth face", () => {
  it("flat producer key and brackets inside strings decode intact", () => {
    const end = Date.now() - 1000;
    expect(decodeGroupKey(groupKey("held", "actor-1", "a[b]{c}", end - 5, end))).toEqual({
      family: "held", actorId: "actor-1", client: "a[b]{c}", start: end - 5, end,
    });
    const esc = b64(JSON.stringify({ f: "trash", a: "u1", c: 'x\\"[[[', s: end - 5, e: end }));
    expect(decodeGroupKey(esc)?.family).toBe("trash");
  });

  it("unknown field nested past cap reads as no group, at-cap passes", () => {
    const end = Date.now() - 1000;
    const nest = (n: number) => "[".repeat(n) + "]".repeat(n);
    // root object depth 1 + 7 nested arrays = 8, at cap
    const atCap = b64(`{"f":"held","a":"u1","c":null,"s":${end - 5},"e":${end},"x":${nest(7)}}`);
    expect(decodeGroupKey(atCap)?.family).toBe("held");
    const over = b64(`{"f":"held","a":"u1","c":null,"s":${end - 5},"e":${end},"x":${nest(8)}}`);
    expect(decodeGroupKey(over)).toBeNull();
    const bomb = b64(`{"f":"held","a":"u1","c":null,"s":${end - 5},"e":${end},"x":${nest(300)}}`);
    expect(bomb.length).toBeLessThanOrEqual(1024);
    expect(decodeGroupKey(bomb)).toBeNull();
  });
});
