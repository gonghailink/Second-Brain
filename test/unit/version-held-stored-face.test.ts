import { describe, expect, it } from "vitest";
import { isHoldVersion, textHeldAt, wasReleasedContent } from "../../src/memory/versions";

const clean = { reason: "update" as const, meta: "{}", tags: '["topic:x"]' };

describe("brain187 version held stored face", () => {
  it("clean shapes keep their verdicts", () => {
    expect(textHeldAt(clean)).toBe(false);
    expect(textHeldAt({ ...clean, tags: '["quarantine:hidden"]' })).toBe(true);
    expect(textHeldAt({ reason: "status", meta: '{"hold":{"reason":"hidden"}}', tags: "[]" })).toBe(true);
    expect(isHoldVersion({ reason: "status", meta: "" })).toBe(false);
    expect(isHoldVersion({ reason: "update", meta: '{"hold":1}' })).toBe(false);
    const chain = {
      rows: [{ seq: 2, reason: "status" as const, meta: '{"release":1}' }] as never[],
      text: () => "vouched \u{1F600}",
    };
    expect(wasReleasedContent(chain, "vouched \u{1F600}")).toBe(true);
    expect(wasReleasedContent(chain, "other")).toBe(false);
  });

  it("unverifiable tags/meta fail closed, never expose", () => {
    // Corrupt / string-form / oversized / padded-hold tags: held.
    for (const tags of ["{bad", '"quarantine:hidden"', '{"a":1}', JSON.stringify(["x".repeat(600)]), JSON.stringify(["a".repeat(300 * 1024)])]) {
      expect(textHeldAt({ ...clean, tags })).toBe(true);
    }
    // Corrupt / non-object / oversized status meta: hold transition.
    for (const meta of ["{bad", '"hold"', '["hold"]', JSON.stringify({ hold: "x".repeat(70000) })]) {
      expect(isHoldVersion({ reason: "status", meta })).toBe(true);
      expect(textHeldAt({ reason: "status", meta, tags: "[]" })).toBe(true);
    }
    // Unverifiable meta never vouches a release.
    const chain = {
      rows: [{ seq: 2, reason: "status" as const, meta: "{bad" }] as never[],
      text: () => "secret",
    };
    expect(wasReleasedContent(chain, "secret")).toBe(false);
  });
});
