import { describe, it, expect } from "vitest";
import { parseAndExpand } from "../../src/integrations";

const ms = (iso: string) => Date.parse(iso);
const W: [number, number] = [ms("2026-07-01T00:00:00Z"), ms("2026-07-31T00:00:00Z")];

function calendar(...veventBlocks: string[]): string {
  return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Test//Test//EN", ...veventBlocks, "END:VCALENDAR"].join("\r\n");
}
function vevent(lines: string[]): string {
  return ["BEGIN:VEVENT", ...lines, "END:VEVENT"].join("\r\n");
}
const base = (uid: string, extra: string[] = []) => vevent([
  `UID:${uid}`,
  "DTSTAMP:20260101T000000Z",
  "DTSTART:20260710T140000Z",
  "DTEND:20260710T150000Z",
  ...extra,
]);

describe("brain145 calendar occurrence face", () => {
  it("caps summary/location whole-char and keeps astral pairs intact", () => {
    const summary = "x".repeat(999) + "\u{1F600}" + "y".repeat(5000);
    const location = "L".repeat(5000);
    const occs = parseAndExpand(
      calendar(base("big@test", [`SUMMARY:${summary}`, `LOCATION:${location}`])),
      ...W,
    );
    expect(occs).toHaveLength(1);
    // 999 x + the emoji would split at the 1000 cap: pair pulled back whole.
    expect(occs[0].summary).toBe("x".repeat(999));
    expect(occs[0].location).toBe("L".repeat(1000));
    expect(JSON.stringify(occs)).not.toContain("\uFFFD");
  });

  it("rejects out-of-shape uids instead of truncating them into another key", () => {
    const longUid = "u".repeat(600) + "@test";
    const occs = parseAndExpand(
      calendar(
        base(longUid, ["SUMMARY:Huge uid"]),
        base("has space@test", ["SUMMARY:Space uid"]),
        base("good@test", ["SUMMARY:Good \u{1F600} title", "LOCATION:Room 1"]),
      ),
      ...W,
    );
    expect(occs.map((o) => o.uid)).toEqual(["good@test"]);
    expect(occs[0].summary).toBe("Good \u{1F600} title");
    expect(occs[0].location).toBe("Room 1");
  });

  it("bounds version and description while a clean event rides through", () => {
    const occs = parseAndExpand(
      calendar(base("desc@test", [
        "SUMMARY:Desc",
        `DESCRIPTION:${"d".repeat(200_000)}`,
        `SEQUENCE:${"9".repeat(50)}`,
      ])),
      ...W,
    );
    expect(occs).toHaveLength(1);
    expect(occs[0].description.length).toBeLessThanOrEqual(4000);
    expect(occs[0].version.length).toBeLessThanOrEqual(128);
  });
});
