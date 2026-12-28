import { describe, it, expect } from "vitest";
import { probeToolsListRequest, sanitizeToolsListResponse } from "../../src/mcp/sanitize";

// Brain232: byte caps bound size, not nesting. Over-cap (>64) bodies must
// pass through byte-intact, never parsed; brackets inside strings do not
// count toward depth.
const nest = (depth: number) => "[".repeat(depth) + "1" + "]".repeat(depth);
const post = (body: string) => new Request("https://example.com/mcp", { method: "POST", body });

describe("mcp sanitize depth face", () => {
  it("producer shape and string brackets still work", async () => {
    const body = JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list", note: "[[[[{{{{\\\"[[" });
    expect((await probeToolsListRequest(post(body))).isToolsList).toBe(true);

    const payload = JSON.stringify({
      jsonrpc: "2.0",
      id: 1,
      result: { tools: [{ name: "remember", description: "[[[[", execution: { taskSupport: "optional" } }] },
    });
    const out = await sanitizeToolsListResponse(
      new Response(payload, { headers: { "content-type": "application/json" } }),
    );
    const parsed = (await out.json()) as any;
    expect(parsed.result.tools[0].execution).toBeUndefined();
    expect(parsed.result.tools[0].description).toBe("[[[[");
  });

  it("depth bombs pass intact on probe, JSON and SSE faces", async () => {
    const bomb = `{"jsonrpc":"2.0","method":"tools/list","x":${nest(5000)}}`;
    const probe = await probeToolsListRequest(post(bomb));
    expect(probe.isToolsList).toBe(false);
    expect(await probe.request.text()).toBe(bomb);

    const jsonOut = await sanitizeToolsListResponse(
      new Response(bomb, { headers: { "content-type": "application/json" } }),
    );
    expect(await jsonOut.text()).toBe(bomb);

    const sse = `event: message\ndata: ${bomb}\n`;
    const sseOut = await sanitizeToolsListResponse(
      new Response(sse, { headers: { "content-type": "text/event-stream" } }),
    );
    expect(await sseOut.text()).toBe(sse);
  });

  it("at-cap depth 64 parses, 65 does not", async () => {
    // Outer object adds one level: nest(63) reaches exactly 64.
    const atCap = `{"method":"tools/list","x":${nest(63)}}`;
    expect((await probeToolsListRequest(post(atCap))).isToolsList).toBe(true);
    const overCap = `{"method":"tools/list","x":${nest(64)}}`;
    expect((await probeToolsListRequest(post(overCap))).isToolsList).toBe(false);
  });
});
