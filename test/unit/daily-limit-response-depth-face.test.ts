import { describe, expect, it } from "vitest";
import { rewriteDailyLimitToolErrors } from "../../src/mcp/daily-limit-response";

// Brain233: daily-limit rewrite faces (JSON body + SSE data line) had
// an 8MiB byte cap but unbounded nesting depth before JSON.parse.
const ERR = "free tier daily row read limit exceeded [[[[ \"quoted ]]]]";

function payload(extra = ""): string {
  return `{"jsonrpc":"2.0","id":1,"result":{"isError":true,"content":[{"type":"text","text":${JSON.stringify(ERR)}${extra}}]}}`;
}
const jsonRes = (body: string) =>
  new Response(body, { headers: { "content-type": "application/json" } });
const sseRes = (body: string) =>
  new Response(body, { headers: { "content-type": "text/event-stream" } });

describe("daily-limit response depth face (brain233)", () => {
  it("producer shape with brackets inside strings still rewrites (JSON + SSE)", async () => {
    const out = await (await rewriteDailyLimitToolErrors(jsonRes(payload()))).text();
    expect(out).toContain("Could not load memories");
    expect(out).not.toContain("free tier daily");
    const sse = await (await rewriteDailyLimitToolErrors(sseRes(`data: ${payload()}\n\n`))).text();
    expect(sse).toContain("Could not load memories");
  });

  it("depth bombs pass through byte-intact on both faces", async () => {
    const bomb = "[".repeat(5000) + "]".repeat(5000);
    expect(await (await rewriteDailyLimitToolErrors(jsonRes(bomb))).text()).toBe(bomb);
    const line = `data: ${bomb}\n\n`;
    expect(await (await rewriteDailyLimitToolErrors(sseRes(line))).text()).toBe(line);
    // A rewritable error buried past the depth cap is not mined.
    const buried = payload(`,"x":${"[".repeat(40)}1${"]".repeat(40)}`);
    expect(await (await rewriteDailyLimitToolErrors(jsonRes(buried))).text()).toBe(buried);
  });

  it("at-cap depth 32 rewrites, 33 passes intact", async () => {
    // Root/result/content/item = depth 4; nested arrays add the rest.
    const atCap = payload(`,"x":${"[".repeat(28)}1${"]".repeat(28)}`);
    expect(await (await rewriteDailyLimitToolErrors(jsonRes(atCap))).text())
      .toContain("Could not load memories");
    const overCap = payload(`,"x":${"[".repeat(29)}1${"]".repeat(29)}`);
    expect(await (await rewriteDailyLimitToolErrors(jsonRes(overCap))).text()).toBe(overCap);
  });
});
