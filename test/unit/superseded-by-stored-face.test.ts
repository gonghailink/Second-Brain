import { describe, expect, it } from "vitest";
import { parseSupersededBy } from "../../src/recall/validity-view";

describe("brain191 superseded_by_json stored face", () => {
  it("clean producer shape stays, astral preview intact", () => {
    expect(parseSupersededBy(JSON.stringify({ id: "e-1", preview: "newer 🧠 fact" })))
      .toEqual({ id: "e-1", preview: "newer 🧠 fact" });
    expect(parseSupersededBy(null)).toBeNull();
    expect(parseSupersededBy(undefined)).toBeNull();
  });
  it("planted shapes read absent, no closer invented", () => {
    const bad = [
      "x".repeat(5000),
      JSON.stringify({ id: "e-1" }),
      JSON.stringify({ id: "e-1", preview: "p", sellable: 1 }),
      JSON.stringify({ id: "", preview: "p" }),
      JSON.stringify({ id: "e".repeat(129), preview: "p" }),
      JSON.stringify({ id: "e\uD800", preview: "p" }),
      JSON.stringify({ id: "e-1", preview: "p".repeat(241) }),
      JSON.stringify({ id: "e-1", preview: "bad\uFFFD" }),
      JSON.stringify(["e-1", "p"]),
      JSON.stringify("e-1"),
      "not json",
    ];
    for (const raw of bad) expect(parseSupersededBy(raw)).toBeNull();
  });
});
