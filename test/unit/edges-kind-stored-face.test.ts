import { describe, expect, it } from "vitest";
import { kindOfRow } from "../../src/graph/edges";

// Body132: kindOfRow/kindById bare JSON.parse casts — string-form or
// non-string-element tags threw inside getKind (uncaught in the
// edge-insert batch). Stored face rebuilds by producer shape.
describe("edges kind stored face", () => {
  it("corrupt shapes read as no kind, never throw", () => {
    expect(kindOfRow({ tags: '"kind:semantic"' })).toBeNull();
    expect(kindOfRow({ tags: '{"kind":"semantic"}' })).toBeNull();
    expect(kindOfRow({ tags: "not json" })).toBeNull();
    expect(kindOfRow({ tags: null })).toBeNull();
    expect(kindOfRow({})).toBeNull();
    expect(kindOfRow({ tags: "x".repeat(300 * 1024) })).toBeNull();
  });

  it("non-string elements dropped, real kind still read", () => {
    expect(kindOfRow({ tags: '[1,null,{"x":1},"kind:episodic"]' })).toBe("episodic");
    expect(kindOfRow({ tags: '["kind:semantic","topic:😀"]' })).toBe("semantic");
    expect(kindOfRow({ tags: '["kind:bogus"]' })).toBeNull();
    expect(kindOfRow({ tags: '["topic:x"]' })).toBeNull();
  });
});
