import { describe, expect, it } from "vitest";
import { parseCursor } from "../../src/insight/candidates";
import { parseWhenCursor } from "../../src/when/pass";

const NOW = Date.now();

describe("brain142 cursor stored face", () => {
  it("accrual: future/Infinity/negative positions and bad ids restart from top", () => {
    for (const raw of [
      `{"createdAt":1e999,"id":"e1"}`,
      JSON.stringify({ createdAt: NOW + 400 * 86_400_000, id: "e1" }),
      JSON.stringify({ createdAt: -5, id: "e1" }),
      JSON.stringify({ createdAt: 0, id: "e1" }),
      JSON.stringify({ createdAt: NOW + 0.5, id: "e1" }),
      JSON.stringify({ createdAt: NOW, id: "" }),
      JSON.stringify({ createdAt: NOW, id: "x".repeat(129) }),
      `{"createdAt":${NOW},"id":"\\ud800"}`,
      `{"createdAt":${NOW},"id":"e1","pad":"${"x".repeat(5000)}"}`,
      JSON.stringify([{ createdAt: NOW, id: "e1" }]),
      JSON.stringify("cursor"),
    ]) expect(parseCursor(raw)).toBeNull();
    expect(parseCursor(JSON.stringify({ createdAt: NOW, id: "e1-😀" })))
      .toEqual({ createdAt: NOW, id: "e1-😀" });
  });

  it("when: bad position/streak halves drop, clean halves survive", () => {
    // Future position drops; a clean failure streak still carries.
    expect(parseWhenCursor(JSON.stringify({
      createdAt: NOW + 400 * 86_400_000, id: "e1", failedId: "e2", failCount: 2,
    }))).toEqual({ failedId: "e2", failCount: 2 });
    // Negative/huge/at-bar/fractional streaks are not producer shape.
    for (const failCount of [-1, 0, 3, 99, 1.5]) {
      expect(parseWhenCursor(JSON.stringify({ failedId: "e2", failCount }))).toBeNull();
    }
    expect(parseWhenCursor(`{"createdAt":1e999,"id":"e1"}`)).toBeNull();
    expect(parseWhenCursor(`{"failedId":"\\ud800","failCount":1}`)).toBeNull();
    expect(parseWhenCursor(JSON.stringify({ createdAt: NOW, id: "e1-😀", failedId: "e2", failCount: 1 })))
      .toEqual({ createdAt: NOW, id: "e1-😀", failedId: "e2", failCount: 1 });
  });
});
