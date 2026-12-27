import { describe, expect, it } from "vitest";
import { dueContentPreview, dueLabel } from "../../src/when/input";

describe("brain body123 due label/content surrogate rebuild", () => {
  it("drops an astral character straddling the 80-char fallback and 200-char preview cuts", () => {
    const content = "a".repeat(79) + "\u{1F600}tail";
    expect(dueLabel(null, content)).toBe("a".repeat(79));
    expect(dueContentPreview("b".repeat(199) + "\u{1F600}tail", 200)).toBe("b".repeat(199));
  });

  it("keeps whole pairs inside the budget and strips stored lone halves", () => {
    expect(dueLabel(null, "a".repeat(78) + "\u{1F600}tail")).toBe("a".repeat(78) + "\u{1F600}");
    expect(dueLabel("pay \ud800now \udc00please", "fallback")).toBe("pay now please");
    expect(dueContentPreview("x\ud800y\udc00z", 200)).toBe("xyz");
  });

  it("caps a polluted stored label at the producer's 120 chars without splitting a pair", () => {
    expect(dueLabel("c".repeat(119) + "\u{1F600}tail", "fallback")).toBe("c".repeat(119));
    expect(dueLabel("\ud800", "fallback \u{1F600}")).toBe("fallback \u{1F600}");
    expect(dueLabel(null, null)).toBe("");
    expect(dueContentPreview(undefined, 200)).toBe("");
  });
});
