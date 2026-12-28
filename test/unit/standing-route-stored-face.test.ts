import { describe, expect, it } from "vitest";
import { standingRowFace } from "../../src/routes/standing";

// Brain158: GET /standing bare-parsed stored tags/vector_ids — string-form
// and padded hold tags read as not held (content preview exposed, firing
// possible), a corrupt column threw the whole face, string-form
// vector_ids faked indexed, and the 200-char preview split astral pairs.
describe("standing route stored face (brain158)", () => {
  it("reads every unverifiable tags column as held, never throws", () => {
    const polluted = [
      '" quarantine:instruction "', // string-form: iterated as chars before
      JSON.stringify(["standing:active", `quarantine:instruction${"x".repeat(600)}`]), // padded hold
      '["standing:active",', // corrupt: threw the whole face before
      JSON.stringify({ "standing:active": true }), // object form
      JSON.stringify(["standing:active", 42]), // non-string element
      JSON.stringify(["standing:active", "quarantine:instruction"]),
    ];
    for (const tags of polluted) {
      const face = standingRowFace({ tags, vector_ids: '["v1"]', content: "secret" });
      expect(face.held).toBe(true);
      expect(face.project).toBeNull();
    }
  });

  it("only a strict vector_ids list counts as indexed", () => {
    const base = { tags: '["standing:active"]', content: "memory" };
    expect(standingRowFace({ ...base, vector_ids: '"v1"' }).indexed).toBe(false);
    expect(standingRowFace({ ...base, vector_ids: "not json" }).indexed).toBe(false);
    expect(standingRowFace({ ...base, vector_ids: "[]" }).indexed).toBe(false);
    expect(standingRowFace({ ...base, vector_ids: null }).indexed).toBe(false);
    expect(standingRowFace({ ...base, vector_ids: '["v1"]' }).indexed).toBe(true);
  });

  it("clean producer shape reads normally, preview whole-char, zero U+FFFD", () => {
    const face = standingRowFace({
      tags: JSON.stringify(["standing:active", "project:Alpha"]),
      vector_ids: '["v1"]',
      content: `${"a".repeat(199)}😀tail`,
    });
    expect(face.held).toBe(false);
    expect(face.indexed).toBe(true);
    expect(face.project).toBe("Alpha");
    // Astral pair straddling the 200 cut pulls back whole, no lone half.
    expect(face.contentPreview).toBe("a".repeat(199));
    expect(face.contentPreview).not.toContain("�");

    const inside = standingRowFace({
      tags: '["standing:active"]', vector_ids: "[]", content: `hi 😀\ud800there`,
    });
    expect(inside.contentPreview).toBe("hi 😀there");
    expect(inside.contentPreview).not.toContain("�");
  });
});
