/**
 * Brain234: announce watermark depth face. The 4096-char cap alone let a
 * planted KV blob nest ~2000 brackets deep and hand JSON.parse a depth
 * bomb on every poke; producer shape is depth 2. Over-depth reads fresh.
 */
import { describe, it, expect } from "vitest";
import { parseStoredAnnounceWm } from "../../src/routes/announce";

const NOW = 1_798_423_200_000;
const good = { rt: [NOW - 1000, "event-rt-1"], dg: [NOW - 2000, "event-dg-1"] };

describe("announce watermark depth face", () => {
  it("clean producer shape + brackets inside id strings pass intact", () => {
    const wm = parseStoredAnnounceWm(
      JSON.stringify({ rt: [NOW - 1000, 'ev-[[[{"x"'], dg: good.dg }), NOW);
    expect(wm).toEqual({ rt: [NOW - 1000, 'ev-[[[{"x"'], dg: good.dg });
  });

  it("depth bomb inside char cap reads fresh, healthy tiers not mined", () => {
    const bomb = `{"rt":${"[".repeat(1500)}${"]".repeat(1500)},"dg":${JSON.stringify(good.dg)}}`;
    expect(bomb.length).toBeLessThan(4096);
    expect(parseStoredAnnounceWm(bomb, NOW)).toEqual({ rt: [0, ""], dg: [0, ""] });
    const objBomb = `{"x":${'{"x":'.repeat(100)}1${"}".repeat(100)}}`;
    expect(parseStoredAnnounceWm(objBomb, NOW)).toEqual({ rt: [0, ""], dg: [0, ""] });
  });

  it("at-cap depth 8 passes the scan, 9 refused", () => {
    const nest = (n: number) => `{"rt":${"[".repeat(n)}${"]".repeat(n)},"dg":${JSON.stringify(good.dg)}}`;
    // outer object depth1 + n arrays; n=7 -> depth8 scan passes, rt shape invalid alone
    expect(parseStoredAnnounceWm(nest(7), NOW)).toEqual({ rt: [0, ""], dg: good.dg });
    expect(parseStoredAnnounceWm(nest(8), NOW)).toEqual({ rt: [0, ""], dg: [0, ""] });
  });
});
