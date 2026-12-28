import { describe, it, expect } from "vitest";
import { parseInsightResponse, parseRelationship } from "../../src/insight/reason";

const TEXT = "In March you chose flat pricing; in July you chose usage-based pricing instead.";

describe("brain225 insight verdict depth face", () => {
  it("flat verdicts and brackets inside strings pass intact", () => {
    const insight = parseInsightResponse(JSON.stringify({
      insight: true, shape: "connection", text: `${TEXT} [[[[[[[[[ "quoted"`,
    }));
    expect(insight?.shape).toBe("connection");
    expect(insight?.text).toContain("[[[[[[[[[");
    expect(parseRelationship(JSON.stringify({ relationship: "caused_by", source: "A", target: "B" })))
      .toEqual({ type: "caused_by", source: "A" });
  });

  it("deep-nested unknown fields decline both verdicts; at-cap depth passes the scan", () => {
    const bomb = "[".repeat(2000) + "]".repeat(2000);
    expect(parseInsightResponse(
      `{"insight":true,"shape":"connection","text":${JSON.stringify(TEXT)},"x":${bomb}}`,
    )).toBeNull();
    expect(parseRelationship(
      `{"relationship":"caused_by","source":"A","target":"B","x":${bomb}}`,
    )).toBeNull();
    const objBomb = '{"x":'.repeat(100) + "1" + "}".repeat(100);
    expect(parseRelationship(
      `{"relationship":"caused_by","source":"A","target":"B","x":${objBomb}}`,
    )).toBeNull();
    // Root object + 7 nested arrays = depth 8, at cap: scan passes and
    // the flat fields still read.
    const atCap = "[".repeat(7) + "]".repeat(7);
    expect(parseRelationship(
      `{"relationship":"follows","source":"B","target":"A","x":${atCap}}`,
    )).toEqual({ type: "follows", source: "B" });
    // One more level is over cap and declines.
    const overCap = "[".repeat(8) + "]".repeat(8);
    expect(parseRelationship(
      `{"relationship":"follows","source":"B","target":"A","x":${overCap}}`,
    )).toBeNull();
  });
});
