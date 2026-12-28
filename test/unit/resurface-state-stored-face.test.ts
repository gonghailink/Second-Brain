import { describe, it, expect } from "vitest";
import { excludedIds, parseStoredResurfaceState } from "../../src/runtime/resurface-state";

const NOW = Date.UTC(2026, 11, 28);
const TODAY = Math.floor(NOW / 86400000);

describe("parseStoredResurfaceState (brain165)", () => {
  it("keeps a clean producer shape, astral id intact, zero U+FFFD", () => {
    const raw = JSON.stringify({
      day: TODAY, shownId: "m-😀", recent: [{ id: "m-😀", day: TODAY }], dismissed: ["gone"],
    });
    const state = parseStoredResurfaceState(raw, NOW);
    expect(state).toEqual({ day: TODAY, shownId: "m-😀", recent: [{ id: "m-😀", day: TODAY }], dismissed: ["gone"] });
    expect(JSON.stringify(state)).not.toContain("�");
  });

  it("future/Infinity day drops the pinned pick but keeps dismissed", () => {
    for (const day of [String(TODAY + 3650), "1e999", "-2", "1.5", '"5"']) {
      const raw = `{"day":${day},"shownId":"pinned","recent":[],"dismissed":["gone"]}`;
      const state = parseStoredResurfaceState(raw, NOW);
      expect(state.day).toBe(-1);
      expect(state.shownId).toBeNull();
      expect(state.dismissed).toEqual(["gone"]);
    }
  });

  it("future-dated recent rows no longer exclude forever; caps and dedup re-applied", () => {
    const recent = [
      { id: "future", day: TODAY + 3650 },
      { id: "dup", day: TODAY - 5 },
      ...Array.from({ length: 40 }, (_, i) => ({ id: `r${i}`, day: TODAY - 1 })),
      { id: "dup", day: TODAY },
      { id: "bad", day: TODAY, extra: 1 },
      { id: "lone\ud800", day: TODAY },
    ];
    const dismissed = [...Array.from({ length: 80 }, (_, i) => `d${i}`), "d79", 42, " padded "];
    const state = parseStoredResurfaceState(JSON.stringify({ day: TODAY, shownId: null, recent, dismissed }), NOW);
    expect(state.recent).toHaveLength(30);
    expect(state.recent.at(-1)).toEqual({ id: "dup", day: TODAY });
    expect(state.recent.map(r => r.id)).not.toContain("future");
    expect(state.dismissed).toHaveLength(60);
    expect(state.dismissed.at(-1)).toBe("d79");
    expect(excludedIds(state, TODAY, 30)).not.toContain("future");
  });

  it("oversized / non-record / ghost-only blobs read empty without throwing", () => {
    expect(parseStoredResurfaceState("x".repeat(64 * 1024 + 1), NOW).day).toBe(-1);
    expect(parseStoredResurfaceState('"resurface"', NOW)).toEqual({ day: -1, shownId: null, recent: [], dismissed: [] });
    expect(parseStoredResurfaceState('{"sellable":1}', NOW)).toEqual({ day: -1, shownId: null, recent: [], dismissed: [] });
    expect(parseStoredResurfaceState(null, NOW).dismissed).toEqual([]);
  });
});
