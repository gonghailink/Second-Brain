import { describe, it, expect } from "vitest";
import { parseStoredTags, parseStoredTagsStrict, storedTagsMayInclude } from "../../src/quarantine/tags";

// Brain221: quarantine stored-tags depth face. The 256KiB cap left
// nesting depth unbounded; a corrupt column could nest thousands deep
// inside the byte budget and hand JSON.parse a depth bomb on every
// held-gate read. Producer shape is one flat string array.
describe("quarantine stored tags depth face", () => {
  it("flat tags and brackets inside strings stay intact", () => {
    const raw = JSON.stringify(["quarantine:jev", "a[b]{c}", 'quote"inside', "back\\slash", "星平面😀"]);
    expect(parseStoredTags(raw)).toEqual(["quarantine:jev", "a[b]{c}", 'quote"inside', "back\\slash", "星平面😀"]);
    expect(parseStoredTagsStrict(raw)).toEqual(["quarantine:jev", "a[b]{c}", 'quote"inside', "back\\slash", "星平面😀"]);
  });

  it("depth bomb reads unverifiable on both faces, never not-held", () => {
    const bomb = "[".repeat(5000) + "]".repeat(5000);
    expect(parseStoredTags(bomb)).toBeNull();
    expect(parseStoredTagsStrict(bomb)).toBeNull();
    // may-include stays fail-closed: unverifiable means MAY include
    expect(storedTagsMayInclude(bomb, "quarantine:jev")).toBe(true);
    const nested = JSON.stringify(["ok", [[[[[[[[["deep"]]]]]]]]]]);
    expect(parseStoredTags(nested)).toBeNull();
    expect(parseStoredTagsStrict(nested)).toBeNull();
  });

  it("at-cap depth passes the scan, one past reads unverifiable", () => {
    // outer array + 7 nested = depth 8 at cap; lenient face filters the
    // non-string element, strict face rejects it as unverifiable either way
    const atCap = JSON.stringify(["ok", [[[[[[["x"]]]]]]]]);
    expect(parseStoredTags(atCap)).toEqual(["ok"]);
    const pastCap = JSON.stringify(["ok", [[[[[[[["x"]]]]]]]]]);
    expect(parseStoredTags(pastCap)).toBeNull();
    expect(parseStoredTagsStrict(pastCap)).toBeNull();
  });
});
