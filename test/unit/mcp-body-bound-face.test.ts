import { describe, it, expect } from "vitest";
import { probeToolsListRequest, sanitizeToolsListResponse } from "../../src/mcp/sanitize";
import { rewriteDailyLimitToolErrors } from "../../src/mcp/daily-limit-response";

// Brain154: the MCP probe cloned the whole request body to check
// method === "tools/list", and both response rewrites buffered the
// whole tool result. Oversize now passes through untouched.
describe("mcp body bound face", () => {
  it("oversize probe answers false without consuming the request", async () => {
    const body = JSON.stringify({ method: "tools/list", pad: "x".repeat(200_000) });
    const req = new Request("https://example.com/mcp", { method: "POST", body });
    const probe = await probeToolsListRequest(req);
    expect(probe.isToolsList).toBe(false);
    expect(await probe.request.text()).toBe(body);
    const small = new Request("https://example.com/mcp", {
      method: "POST",
      body: JSON.stringify({ method: "tools/list", note: "🧠" }),
    });
    expect((await probeToolsListRequest(small)).isToolsList).toBe(true);
  });

  it("oversize responses pass through identical and intact; in-bound still rewrites", async () => {
    const big = "y".repeat(9 * 1024 * 1024);
    const sse = new Response(`data: ${big}\n`, { headers: { "content-type": "text/event-stream" } });
    expect((await (await sanitizeToolsListResponse(sse)).text()).length).toBe(big.length + 7);

    const json = new Response(JSON.stringify({ result: { tools: [], pad: big } }), {
      headers: { "content-type": "application/json" },
    });
    expect(await (await rewriteDailyLimitToolErrors(json)).text()).toContain(big);

    const broken = new Response("not json", { headers: { "content-type": "application/json" } });
    const out = await sanitizeToolsListResponse(broken);
    expect(await out.text()).toBe("not json"); // no longer already-consumed

    const tool = { name: "remember", execution: { taskSupport: "optional" } };
    const ok = new Response(JSON.stringify({ result: { tools: [tool] } }), {
      headers: { "content-type": "application/json" },
    });
    const payload = (await (await sanitizeToolsListResponse(ok)).json()) as any;
    expect(payload.result.tools[0].execution).toBeUndefined();
  });
});
