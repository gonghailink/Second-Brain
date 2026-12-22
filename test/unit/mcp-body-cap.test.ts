/**
 * MCP body-cap firewall (registry: docs/firewall-registry/README.md).
 *
 * The REST write face got a 2MiB body cap in the default handler, but
 * /mcp never reaches that handler — the OAuth provider dispatches it
 * straight to the MCP apiHandler, which parses the JSON-RPC body
 * unbounded. A member token could stream an arbitrarily large body
 * into isolate memory before the per-note content limit (128KB) ever
 * runs. The cap sits ahead of the provider, measured on the actual
 * byte stream, POST only (GET is the SSE stream, DELETE terminates a
 * session — neither carries a body worth capping).
 */
import { describe, it, expect } from "vitest";
import { capMcpRequestBody, isMcpApiPath, MCP_MAX_BODY_BYTES } from "../../src/lib/oauth-firewall";

function mcpPost(body: BodyInit): Request {
  return new Request("http://localhost/mcp", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: "Bearer x" },
    body,
    ...(body instanceof ReadableStream ? { duplex: "half" } : {}),
  } as RequestInit);
}

describe("MCP body cap", () => {
  it("refuses an oversize POST body before the provider runs", async () => {
    const big = "x".repeat(MCP_MAX_BODY_BYTES + 1);
    expect(await capMcpRequestBody(mcpPost(big))).toBeNull();
  });

  it("measures the actual stream, not content-length (chunked oversize refused)", async () => {
    const chunk = new Uint8Array(MCP_MAX_BODY_BYTES / 2 + 1);
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(chunk);
        controller.enqueue(chunk);
        controller.close();
      },
    });
    expect(await capMcpRequestBody(mcpPost(stream))).toBeNull();
  });

  it("passes an under-cap body through byte-faithfully with headers intact", async () => {
    const raw = new Uint8Array([0x7b, 0x22, 0x61, 0x22, 0x3a, 0xff, 0x7d]);
    const capped = await capMcpRequestBody(mcpPost(raw));
    expect(capped).not.toBeNull();
    expect(capped!.method).toBe("POST");
    expect(capped!.headers.get("Authorization")).toBe("Bearer x");
    expect(new Uint8Array(await capped!.arrayBuffer())).toEqual(raw);
  });

  it("leaves GET (SSE) and DELETE (session) untouched", async () => {
    for (const method of ["GET", "DELETE"]) {
      const req = new Request("http://localhost/mcp", { method });
      expect(await capMcpRequestBody(req)).toBe(req);
    }
  });

  it("path gate mirrors the provider's prefix match (suffix paths are MCP too)", () => {
    // The provider's matchApiRoute is pathname.startsWith("/mcp"), so
    // /mcp/anything and /mcpfoo dispatch to the MCP handler exactly like
    // /mcp. A cap gated on the exact path alone is bypassed by suffix.
    expect(isMcpApiPath("/mcp")).toBe(true);
    expect(isMcpApiPath("/mcp/")).toBe(true);
    expect(isMcpApiPath("/mcp/session")).toBe(true);
    expect(isMcpApiPath("/mcpfoo")).toBe(true);
    expect(isMcpApiPath("/mc")).toBe(false);
    expect(isMcpApiPath("/oauth/token")).toBe(false);
    expect(isMcpApiPath("/")).toBe(false);
  });

  it("empty POST body passes (provider answers its own protocol error)", async () => {
    const capped = await capMcpRequestBody(
      new Request("http://localhost/mcp", { method: "POST" }),
    );
    expect(capped).not.toBeNull();
  });
});
