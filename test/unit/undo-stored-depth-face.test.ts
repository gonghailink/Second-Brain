import { describe, expect, it } from "vitest";
import {
  parseGoneEventPayload,
  parseMirrorRowSource,
  parseStoredVersionMeta,
  parseStoredVersionState,
} from "../../src/memory/undo";

// Brain227: undo's four stored reads capped chars (up to 2M) but not
// nesting depth; producer shapes are depth <= 3.
const nest = (depth: number, leaf: string) =>
  "[".repeat(depth) + leaf + "]".repeat(depth);
const nestObj = (depth: number, leaf: string) =>
  '{"x":'.repeat(depth) + leaf + "}".repeat(depth);

describe("brain227 undo stored depth face", () => {
  it("clean producer shapes and brackets inside strings pass intact", () => {
    const meta = parseStoredVersionMeta(JSON.stringify({
      hold: { reasons: ["jev"] },
      recreated_incoming: [{ id: "a[{\"🌟", merge_seq: 1 }],
      incoming: 'fact [{"\\"}]',
      incomingTags: ["kind:fact"],
      event_id: "evt-1",
    }));
    expect(meta.hold?.reasons).toEqual(["jev"]);
    expect(meta.recreated_incoming).toEqual([{ id: 'a[{"🌟', merge_seq: 1 }]);
    expect(meta.incoming).toBe('fact [{"\\"}]');
    expect(parseStoredVersionState(JSON.stringify({ when_at: 1, when_label: "[[{{" })))
      .toEqual({ when_at: 1, when_label: "[[{{" });
    expect(parseGoneEventPayload(JSON.stringify({ reason: "permanent", trash: true })))
      .toEqual({ reason: "permanent", trash: true });
    expect(parseMirrorRowSource(JSON.stringify({ id: "e1", source: "notion-[{🌟" })))
      .toBe("notion-[{🌟");
  });

  it("depth bombs read absent on all four faces, valid fields beside them dropped", () => {
    for (const bomb of [nest(5000, "1"), nestObj(100, "1")]) {
      expect(parseStoredVersionMeta(`{"event_id":"evt-1","x":${bomb}}`)).toEqual({});
      expect(parseStoredVersionState(`{"when_at":1,"x":${bomb}}`)).toEqual({});
      expect(parseGoneEventPayload(`{"reason":"permanent","x":${bomb}}`)).toEqual({});
      expect(parseMirrorRowSource(`{"source":"notion","x":${bomb}}`)).toBeUndefined();
    }
  });

  it("at-cap depth 8 passes the scan, 9 reads absent", () => {
    // Root object is depth 1, so 7 nested arrays reach exactly 8.
    expect(parseStoredVersionMeta(`{"event_id":"evt-1","x":${nest(7, "1")}}`).event_id)
      .toBe("evt-1");
    expect(parseStoredVersionMeta(`{"event_id":"evt-1","x":${nest(8, "1")}}`)).toEqual({});
    expect(parseMirrorRowSource(`{"source":"notion","x":${nest(7, "1")}}`)).toBe("notion");
    expect(parseMirrorRowSource(`{"source":"notion","x":${nest(8, "1")}}`)).toBeUndefined();
  });
});
