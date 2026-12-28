import { describe, it, expect } from "vitest";
import { parseDeletedEventFace } from "../../src/memory/trash-list";

const absent = { client: null, channel: null };

describe("brain224 deleted event depth face", () => {
  it("keeps the flat producer shape, brackets inside strings intact", () => {
    expect(parseDeletedEventFace(JSON.stringify({ client: "claude[[[[", channel: "web\"}]]" })))
      .toEqual({ client: "claude[[[[", channel: "web\"}]]" });
    expect(parseDeletedEventFace(null)).toEqual(absent);
    expect(parseDeletedEventFace("not json")).toEqual(absent);
  });

  it("rejects depth bombs in unknown fields instead of parsing them", () => {
    const bomb = `{"client":"claude","channel":"web","x":${"[".repeat(2000)}${"]".repeat(2000)}}`;
    expect(bomb.length).toBeLessThanOrEqual(16_384);
    expect(parseDeletedEventFace(bomb)).toEqual(absent);
    const objectBomb = `{"client":"claude","x":${'{"a":'.repeat(100)}1${"}".repeat(100)}}`;
    expect(parseDeletedEventFace(objectBomb)).toEqual(absent);
  });

  it("at-cap depth 8 passes the scan, 9 is refused", () => {
    const atCap = `{"client":"claude","channel":"web","x":${"[".repeat(7)}1${"]".repeat(7)}}`;
    expect(parseDeletedEventFace(atCap)).toEqual({ client: "claude", channel: "web" });
    const overCap = `{"client":"claude","channel":"web","x":${"[".repeat(8)}1${"]".repeat(8)}}`;
    expect(parseDeletedEventFace(overCap)).toEqual(absent);
  });
});
