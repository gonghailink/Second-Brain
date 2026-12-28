import { describe, it, expect } from "vitest";
import { parseStoredEventPayload } from "../../src/memory/history";

// Brain215: entry_events.payload had a 64Ki cap but no nesting bound --
// a planted unknown field nested thousands deep reached JSON.parse and
// the recursive clean walk whole, though producer payloads are shallow.
describe("history event payload depth face (brain215)", () => {
  it("shallow payloads and brackets inside strings parse whole", () => {
    expect(parseStoredEventPayload('{"trash":true,"note":"[[[{\\"x"}'))
      .toEqual({ trash: true, note: '[[[{"x' });
    expect(parseStoredEventPayload("")).toEqual({});
  });

  it("over-deep payloads read absent, at-cap still parses", () => {
    const nest = (n: number) => `{"trash":true,"junk":${"[".repeat(n)}1${"]".repeat(n)}}`;
    expect(parseStoredEventPayload(nest(31))).toEqual({ trash: true, junk: JSON.parse("[".repeat(31) + "1" + "]".repeat(31)) });
    expect(parseStoredEventPayload(nest(32))).toEqual({});
    expect(parseStoredEventPayload(nest(5000))).toEqual({});
  });
});
