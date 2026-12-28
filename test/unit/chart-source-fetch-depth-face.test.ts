import { describe, expect, it } from "vitest";
import { fetchChartSource, SOURCE_FETCH_MAX_JSON_DEPTH } from "../../src/lib/chart-source-fetch-core";

const today = new Date().toISOString().slice(0, 10);
const ok = (body: string) => (async () =>
  new Response(body, { status: 200, headers: { "content-type": "application/json" } })) as never;

describe("brain217 chart source fetch depth face", () => {
  it("shallow series and brackets inside strings pass intact", async () => {
    const r = await fetchChartSource("https://api.example.com/series",
      ok(JSON.stringify({ series: [{ day: today, value: 4 }] })));
    expect(r.points).toEqual([{ day: today, entries: 4 }]);
    // Brackets/escaped quotes inside a string are not depth: the body is
    // refused for shape (wrapper key), never for depth miscounting.
    const inString = JSON.stringify({ nope: "[[[[{{{{\\\" ]]]]" });
    await expect(fetchChartSource("https://api.example.com/series", ok(inString)))
      .rejects.toThrow("bad_source_response");
  });

  it("depth bomb inside byte budget refused before parse", async () => {
    const bomb = "[".repeat(5000) + "]".repeat(5000);
    await expect(fetchChartSource("https://api.example.com/series", ok(bomb)))
      .rejects.toThrow("bad_source_response");
    const objBomb = '{"a":'.repeat(2000) + "1" + "}".repeat(2000);
    await expect(fetchChartSource("https://api.example.com/series", ok(objBomb)))
      .rejects.toThrow("bad_source_response");
  });

  it("at-cap depth passes the scan, one over refuses", async () => {
    // At-cap nested array reaches shape validation (still bad shape),
    // over-cap is refused by the depth scan — both bad_source_response,
    // and neither crashes nor fabricates points.
    const atCap = "[".repeat(SOURCE_FETCH_MAX_JSON_DEPTH) + "]".repeat(SOURCE_FETCH_MAX_JSON_DEPTH);
    await expect(fetchChartSource("https://api.example.com/series", ok(atCap)))
      .rejects.toThrow("bad_source_response");
    const over = "[".repeat(SOURCE_FETCH_MAX_JSON_DEPTH + 1) + "]".repeat(SOURCE_FETCH_MAX_JSON_DEPTH + 1);
    await expect(fetchChartSource("https://api.example.com/series", ok(over)))
      .rejects.toThrow("bad_source_response");
  });
});
