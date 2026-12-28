import { describe, it, expect } from "vitest";
import { parseInsightResponse, parseRelationship } from "../../src/insight/reason";

const TEXT = "In March you chose flat pricing; in July you chose usage-based pricing instead.";

describe("brain138 insight verdict face", () => {
  it("array/object fields no longer masquerade via String() coercion", () => {
    expect(parseInsightResponse(JSON.stringify({ insight: true, shape: ["connection"], text: TEXT }))).toBeNull();
    expect(parseInsightResponse(JSON.stringify({ insight: true, shape: "connection", text: [TEXT] }))).toBeNull();
    expect(parseRelationship(JSON.stringify({ relationship: ["caused_by"], source: "A", target: "B" }))).toBeNull();
    expect(parseRelationship(JSON.stringify({ relationship: "caused_by", source: ["A"], target: "B" }))).toBeNull();
    expect(parseRelationship(JSON.stringify({ relationship: "caused_by", source: "A", target: ["B"] }))).toBeNull();
  });

  it("lone-surrogate insight text declines; whole astral text publishes intact", () => {
    const bad = `{"insight":true,"shape":"connection","text":"${TEXT} \\ud800 tail padding here"}`;
    expect(parseInsightResponse(bad)).toBeNull();
    const good = parseInsightResponse(JSON.stringify({ insight: true, shape: "connection", text: `${TEXT} 😀` }));
    expect(good?.text.endsWith("😀")).toBe(true);
    expect(good?.text).not.toContain("�");
  });

  it("oversized raw reply is not parsed; well-formed verdicts still pass", () => {
    const big = " ".repeat(64 * 1024) + JSON.stringify({ insight: true, shape: "connection", text: TEXT });
    expect(parseInsightResponse(big)).toBeNull();
    expect(parseInsightResponse(JSON.stringify({ insight: true, shape: "connection", text: TEXT }))?.shape).toBe("connection");
    expect(parseRelationship(JSON.stringify({ relationship: "follows", source: "b", target: "a" })))
      .toEqual({ type: "follows", source: "B" });
  });
});
