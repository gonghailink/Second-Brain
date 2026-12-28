import { describe, expect, it } from "vitest";
import { isHoldVersion, textHeldAt, wasReleasedContent } from "../../src/memory/versions";

// Brain221: parseMetaStored had a 64Ki char cap but unbounded nesting
// depth. Producer meta is shallow (depth 2); over-depth meta must read
// unverifiable (null) -- fail closed as held, never a release vouch.
describe("brain221 version meta depth face", () => {
  it("shallow producer shapes and brackets inside strings keep verdicts", () => {
    expect(isHoldVersion({ reason: "status", meta: '{"hold":{"reason":"hidden"}}' })).toBe(true);
    expect(isHoldVersion({ reason: "status", meta: '{"note":"[[[[{{{{ \\" ]]]]" }' })).toBe(false);
    expect(textHeldAt({ reason: "status", meta: '{"release":{"of_seq":1},"event_id":"e1"}', tags: "[]" })).toBe(false);
    const chain = {
      rows: [{ seq: 2, reason: "status" as const, meta: '{"release":{"of_seq":1}}' }] as never[],
      text: () => "vouched",
    };
    expect(wasReleasedContent(chain, "vouched")).toBe(true);
  });

  it("over-depth meta fails closed: held, never a release vouch", () => {
    const nest = (n: number) => `{"x":${"[".repeat(n)}1${"]".repeat(n)}}`;
    // At cap (object + 7 arrays = depth 8) still parses; one more refuses.
    expect(isHoldVersion({ reason: "status", meta: nest(7) })).toBe(false);
    for (const meta of [nest(8), nest(5000), `{"release":1,"x":${"[".repeat(100)}1${"]".repeat(100)}}`]) {
      expect(isHoldVersion({ reason: "status", meta })).toBe(true);
      expect(textHeldAt({ reason: "status", meta, tags: "[]" })).toBe(true);
      const chain = {
        rows: [{ seq: 2, reason: "status" as const, meta }] as never[],
        text: () => "secret",
      };
      expect(wasReleasedContent(chain, "secret")).toBe(false);
    }
  });
});
