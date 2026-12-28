/**
 * Brain161: announce watermark KV stored face. The blob was a bare
 * JSON.parse cast checked only with Array.isArray — a future or
 * string timestamp stuck that tier's announcer forever (SQLite type
 * ordering ranks text above every integer created_at), a bad id did
 * the same at equal timestamps, and the blob parsed unbounded.
 * Producer shape only, rebuilt per tier: one poisoned tier restarts
 * from zero without dragging the healthy tier back.
 */
import { describe, it, expect } from "vitest";
import { parseStoredAnnounceWm } from "../../src/routes/announce";

const NOW = 1_798_423_200_000;
const good = { rt: [NOW - 1000, "event-rt-1"], dg: [NOW - 2000, "event-dg-1"] };

describe("announce watermark stored face", () => {
  it("clean producer shape passes, astral id intact, ghost keys dropped", () => {
    const wm = parseStoredAnnounceWm(
      JSON.stringify({ ...good, rt: [NOW - 1000, "ev-🧠-1"], sellable: 1 }), NOW);
    expect(wm).toEqual({ rt: [NOW - 1000, "ev-🧠-1"], dg: [NOW - 2000, "event-dg-1"] });
    expect(JSON.stringify(wm)).not.toContain("\uFFFD");
    expect(parseStoredAnnounceWm(JSON.stringify({ rt: [0, ""], dg: [0, ""] }), NOW))
      .toEqual({ rt: [0, ""], dg: [0, ""] });
  });

  it("poisoned tier restarts alone; healthy tier kept", () => {
    for (const bad of [
      [NOW + 86_400_000, "ev"], ["9999999999999", "ev"], [9e15, "ev"],
      [-1, "ev"], [NOW - 1.5, "ev"], [NOW, 42], [NOW, "x".repeat(129)],
      [NOW, "bad\u0001id"], [NOW, "lone\ud800"], [0, "ev"], [NOW],
      [NOW, "ev", "extra"], "not-a-pair", null,
    ]) {
      const wm = parseStoredAnnounceWm(JSON.stringify({ rt: bad, dg: good.dg }), NOW);
      expect(wm.rt).toEqual([0, ""]);
      expect(wm.dg).toEqual(good.dg);
    }
  });

  it("unverifiable blob reads fresh, never throws", () => {
    for (const raw of [null, "", "not json", '"string"', "[1,2]", "42",
      JSON.stringify({ rt: good.rt, dg: good.dg, pad: "x".repeat(5000) })]) {
      expect(parseStoredAnnounceWm(raw, NOW)).toEqual({ rt: [0, ""], dg: [0, ""] });
    }
  });
});
