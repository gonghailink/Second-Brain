import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  CONTENT_SECURITY_POLICY,
  HSTS_HEADER_VALUE,
  SECURITY_HEADERS,
  withSecurityHeaders,
} from "../../src/lib/security-headers";

const HTTPS = "https://brain.example.test/cockpit/";
const HTTP = "http://localhost:8787/cockpit/";

describe("security headers", () => {
  it("adds the full header set on https, preserving route headers", async () => {
    const res = withSecurityHeaders(
      new Response("ok", {
        status: 201,
        headers: {
          "content-type": "text/plain",
          "cache-control": "private, no-cache",
          "set-cookie": "session=abc; HttpOnly",
          "access-control-allow-origin": "*",
        },
      }),
      HTTPS,
    );
    expect(res.status).toBe(201);
    expect(await res.text()).toBe("ok");
    for (const [name, value] of Object.entries(SECURITY_HEADERS)) {
      expect(res.headers.get(name)).toBe(value);
    }
    expect(res.headers.get("strict-transport-security")).toBe(HSTS_HEADER_VALUE);
    expect(res.headers.get("cache-control")).toBe("private, no-cache");
    expect(res.headers.get("set-cookie")).toContain("session=abc");
    expect(res.headers.get("access-control-allow-origin")).toBe("*");
  });

  it("defaults cache-control to private, no-store when a route set none", () => {
    // /chat SSE stream, MCP JSON/SSE, OAuth token/register and the
    // authorize page never pass through the shared json() helper, so
    // authenticated brain data and issued tokens left the Worker with
    // no Cache-Control at all — heuristic browser/shared-cache storage.
    for (const headers of [
      { "content-type": "text/event-stream" },
      { "content-type": "application/json" },
      { "content-type": "text/html; charset=utf-8" },
    ]) {
      const res = withSecurityHeaders(new Response("ok", { headers }), HTTPS);
      expect(res.headers.get("cache-control")).toBe("private, no-store");
    }
  });

  it("omits HSTS on http so local dev never pins itself to https", () => {
    const res = withSecurityHeaders(new Response("ok"), HTTP);
    expect(res.headers.get("strict-transport-security")).toBeNull();
    expect(res.headers.get("x-frame-options")).toBe("DENY");
  });

  it("security headers win over anything a route set", () => {
    const res = withSecurityHeaders(
      new Response("ok", { headers: { "x-frame-options": "SAMEORIGIN" } }),
      HTTPS,
    );
    expect(res.headers.get("x-frame-options")).toBe("DENY");
  });

  it("CSP forbids framing/objects but fits the panel's real loads", () => {
    expect(CONTENT_SECURITY_POLICY).toContain("frame-ancestors 'none'");
    expect(CONTENT_SECURITY_POLICY).toContain("object-src 'none'");
    expect(CONTENT_SECURITY_POLICY).toContain("base-uri 'self'");
    // Tabler icons + inline handlers/styles are panel reality today.
    expect(CONTENT_SECURITY_POLICY).toContain("https://cdn.jsdelivr.net");
    expect(CONTENT_SECURITY_POLICY).toContain("script-src 'self' 'unsafe-inline'");
    // gw bus ticket calls are cross-origin https; plain http stays blocked.
    expect(CONTENT_SECURITY_POLICY).toContain("connect-src 'self' https: wss:");
    // OAuth authorize redirects to the client callback — form-action would
    // block that chain, so it must stay absent.
    expect(CONTENT_SECURITY_POLICY).not.toContain("form-action");
  });

  it("public/_headers mirrors the Worker headers exactly (no drift)", () => {
    const raw = readFileSync(resolve(process.cwd(), "public/_headers"), "utf8");
    const declared = new Map<string, string>();
    for (const line of raw.split("\n")) {
      const match = line.match(/^ {2}([^:]+): (.+)$/);
      if (match) declared.set(match[1].trim().toLowerCase(), match[2].trim());
    }
    for (const [name, value] of Object.entries(SECURITY_HEADERS)) {
      expect(declared.get(name.toLowerCase()), name).toBe(value);
    }
    expect(declared.get("strict-transport-security")).toBe(HSTS_HEADER_VALUE);
    expect(declared.size).toBe(Object.keys(SECURITY_HEADERS).length + 1);
  });
});
