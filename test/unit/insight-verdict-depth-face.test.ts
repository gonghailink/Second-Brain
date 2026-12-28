import { describe, it, expect } from "vitest";
import { parseInsightResponse, parseRelationship } from "../../src/insight/reason";

const TEXT = "In March you chose flat pricing; in July you chose usage-based pricing instead.";

describe("brain225 insight verdict depth face", () => {
  it("flat verdicts and brackets inside strings pass intact", () => {
    const good = parseInsightResponse(JSON.stringify({
      insight: true, shape: "connection", text: `${TEXT} [[[[[[[[[[ "quoted"`,
    }));
    expect(good?.shape).toBe("connection");
    expect(parseRelationship(JSON.stringify({ relationship: "follows", source: "b", target: "a" })))
      .toEqual({ type: "follows", source: "B" });
  });

  it("depth bombs in unknown fields decline on both verdict faces", () => {
    const bomb = "[".repeat(5000) + "]".repeat(5000);
    expect(parseInsightResponse(
      `{"insight":true,"shape":"connection","text":${JSON.stringify(TEXT)},"x":${bomb}}`,
    )).toBeNull();
    expect(parseRelationship(
      `{"relationship":"follows","source":"B","target":"A","x":${bomb}}`,
    )).toBeNull();
    const objBomb = '{"a":'.repeat(100) + "1" + "}".repeat(100);
    expect(parseRelationship(
      `{"relationship":"follows","source":"B","target":"A","x":${objBomb}}`,
    )).toBeNull();
  });

  it("at-cap depth passes the scan, one over declines", () => {
    // Root object is depth 1; 7 nested arrays reach exactly 8.
    const atCap = "[".repeat(7) + "1" + "]".repeat(7);
    expect(parseRelationship(
      `{"relationship":"follows","source":"B","target":"A","x":${atCap}}`,
    )).toEqual({ type: "follows", source: "B" });
    const overCap = "[".repeat(8) + "1" + "]".repeat(8);
    expect(parseRelationship(
      `{"relationship":"follows","source":"B","target":"A","x":${overCap}}`,
    )).toBeNull();
  });
});
