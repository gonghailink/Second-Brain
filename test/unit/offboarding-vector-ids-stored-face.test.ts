import { describe, expect, it } from "vitest";
import { offboardingOwnedVectors } from "../../src/lib/team-admin";

describe("brain204 offboarding vector_ids stored face", () => {
  it("keeps clean producer ids, astral included", () => {
    expect(offboardingOwnedVectors([
      { id: "e1", vector_ids: JSON.stringify(["v1", "v-\u{10000}"]) },
      { id: "e2", vector_ids: "[]" },
    ])).toEqual([
      { entryId: "e1", vectorIds: ["v1", "v-\u{10000}"] },
      { entryId: "e2", vectorIds: [] },
    ]);
  });

  it("string-form, number, object and corrupt columns read empty, never characters or a crash", () => {
    const out = offboardingOwnedVectors([
      { id: "e1", vector_ids: '"abc"' },
      { id: "e2", vector_ids: "123" },
      { id: "e3", vector_ids: '{"v":1}' },
      { id: "e4", vector_ids: "{broken" },
      { id: "e5", vector_ids: "x".repeat(300 * 1024) },
    ]);
    expect(out.every((o) => o.vectorIds.length === 0)).toBe(true);
  });

  it("dirty elements drop, clean neighbours stay, no replacement char echoes", () => {
    const out = offboardingOwnedVectors([
      { id: "e1", vector_ids: JSON.stringify(["ok", "", "bad\uFFFDid", "lone\ud800", 42, null, "x".repeat(600)]) },
    ]);
    expect(out).toEqual([{ entryId: "e1", vectorIds: ["ok"] }]);
    expect(JSON.stringify(out)).not.toContain("\uFFFD");
  });
});
