import { describe, expect, it } from "vitest";
import { parseStoredVersionMeta, parseStoredVersionState } from "../../src/memory/undo";

describe("brain178 undo version meta/state stored face", () => {
  it("clean producer shapes pass through, astral text intact", () => {
    const meta = parseStoredVersionMeta(JSON.stringify({
      hold: { reasons: ["instruction", "jev", "instruction"] },
      recreated_incoming: [{ id: "abc-🌟", merge_seq: 3 }],
      when: true, validity: true, incoming: "fact 🌟", incomingTags: ["kind:fact"],
      incomingSource: "mcp", event_id: "evt-1",
    }));
    expect(meta.hold?.reasons).toEqual(["instruction", "jev"]);
    expect(meta.recreated_incoming).toEqual([{ id: "abc-🌟", merge_seq: 3 }]);
    expect(meta.incoming).toBe("fact 🌟");
    expect(meta.event_id).toBe("evt-1");
    expect(parseStoredVersionState(JSON.stringify({
      when_at: 1767225600000, when_kind: "due", when_source: "user", when_label: "🌟",
      valid_from: null, valid_until: 1767312000000, ghost: 1,
    }))).toEqual({
      when_at: 1767225600000, when_kind: "due", when_source: "user", when_label: "🌟",
      valid_from: null, valid_until: 1767312000000,
    });
  });
  it("corrupt/oversized/non-object meta and state read absent, never throw", () => {
    for (const raw of ["{bad", '"str"', "[1]", "42", "x".repeat(2_000_001), null, undefined]) {
      expect(parseStoredVersionMeta(raw as never)).toEqual({});
    }
    for (const raw of ["{bad", '"str"', "[1]", "x".repeat(8193), null, undefined]) {
      expect(parseStoredVersionState(raw as never)).toEqual({});
    }
  });
  it("planted hold still holds with a verifiable reason; planted fields drop", () => {
    expect(parseStoredVersionMeta(JSON.stringify({ hold: { reasons: ["bogus", 7] } })).hold)
      .toEqual({ reasons: ["jev"] });
    expect(parseStoredVersionMeta(JSON.stringify({ hold: true })).hold).toEqual({ reasons: ["jev"] });
    const meta = parseStoredVersionMeta(JSON.stringify({
      when: "yes", validity: 1, incomingTruncated: "true",
      recreated_incoming: [{ id: "x".repeat(129), merge_seq: 1 }, { id: "ok", merge_seq: -1 },
        { id: "ok2", merge_seq: 1.5 }, { id: "ok3", merge_seq: 2 }],
      incoming: "bad\ud800", incomingSource: "s".repeat(513), event_id: 42,
    }));
    expect(meta.when).toBeUndefined();
    expect(meta.validity).toBeUndefined();
    expect(meta.incomingTruncated).toBeUndefined();
    expect(meta.recreated_incoming).toEqual([{ id: "ok3", merge_seq: 2 }]);
    expect(meta.incoming).toBeUndefined();
    expect(meta.incomingSource).toBeUndefined();
    expect(meta.event_id).toBeUndefined();
    expect(JSON.stringify(meta)).not.toContain("\uFFFD");
  });
  it("planted state values drop key-wise, clean keys survive", () => {
    expect(parseStoredVersionState(
      '{"when_at":"1767225600000","when_kind":7,"when_label":"bad\\udfff","valid_from":1e999,"valid_until":1767312000000}',
    )).toEqual({ valid_until: 1767312000000 });
  });
});
