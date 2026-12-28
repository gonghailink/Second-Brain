import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { ALLOWED_ENDPOINTS, BANNED_ENDPOINTS, judgeEndpoint, planCockpitEndpointGuard } from "../../src/lib/cockpit-endpoint-guard-core";

describe("cockpit endpoint guard", () => {
  it("registry plan: wrong zero, silent forbidden, price null", () => {
    const p = planCockpitEndpointGuard();
    expect(p.wrong_count).toBe(0);
    expect(p.allowed_count).toBe(ALLOWED_ENDPOINTS.length);
    expect(p.price).toBeNull();
    expect(() => planCockpitEndpointGuard({ silent: true })).toThrow();
  });
  it("judge: allowed ok, banned rewritten, unknown named", () => {
    expect(judgeEndpoint("/cockpit/api/call").ok).toBe(true);
    const bad = judgeEndpoint("/api/cockpit-ui");
    expect(bad.ok).toBe(false);
    expect(bad.rewrite).toBe("/cockpit/api/call");
    expect(judgeEndpoint("/api/nope").named).toContain("endpoint_unknown");
    expect(judgeEndpoint(42).ok).toBe(false);
  });
  it("traversal tails, malformed shapes and echoes are gated", () => {
    // Dynamic tail must not escape its registered prefix.
    for (const p of ["/health/../api/ui", "/cockpit/api/call/%2e%2e/batch",
      "/health//../api/ui", "/health/%2e/api", "/health/a%2fb",
      "/health\\..\\api", "/health/a b", "/health/\ud800", "/health/%zz"])
      expect(judgeEndpoint(p).ok, p).toBe(false);
    // Clean dynamic tails and query/fragment still pass.
    expect(judgeEndpoint("/entry/abc-123").ok).toBe(true);
    expect(judgeEndpoint("/health?x=1").ok).toBe(true);
    expect(judgeEndpoint("/health#frag").ok).toBe(true);
    // Echoes bounded, no lone surrogate reflected, no raw object echo.
    const long = judgeEndpoint("/nope/" + "x".repeat(5000));
    expect(long.ok).toBe(false);
    expect((long.named ?? "").length).toBeLessThan(200);
    expect(judgeEndpoint({ toString() { throw new Error("boom"); } }).ok).toBe(false);
    expect(judgeEndpoint("/\ud800").named).not.toContain("\ud800");
    // Plan hands out copies: mutating them cannot poison the registry.
    const p = planCockpitEndpointGuard();
    p.allowed.push("/api/ui");
    (p.banned as Record<string, string>)["/health"] = "/api/ui";
    expect(judgeEndpoint("/api/ui").ok).toBe(false);
    expect(judgeEndpoint("/health").ok).toBe(true);
  });
  it("full audit: every client endpoint is registered, banned zero", () => {
    const dir = join(process.cwd(), "public/js");
    const found = new Set<string>();
    for (const f of readdirSync(dir)) {
      if (!f.endsWith(".js") || f === "cockpit-endpoint-guard.js") continue;
      const t = readFileSync(join(dir, f), "utf8");
      for (const m of t.matchAll(/\$\{WORKER_URL\}(\/[a-zA-Z0-9_./-]+)/g)) found.add(m[1].replace(/\/$/, ""));
      for (const m of t.matchAll(/['"](\/(?:cockpit|team|stats|prompt-capsules|count|projects|integrations)[a-zA-Z0-9_./-]*)['"]/g)) found.add(m[1]);
      for (const b of Object.keys(BANNED_ENDPOINTS)) expect(t).not.toContain('"' + b + '"');
    }
    expect(found.size).toBeGreaterThan(50);
    for (const e of found) expect(judgeEndpoint(e).ok, e).toBe(true);
  });
  it("wiring: batch10 handler, whitelist, index client", () => {
    const b10 = readFileSync(join(process.cwd(), "src/lib/cockpit-ui-backends-batch10.ts"), "utf8");
    const api = readFileSync(join(process.cwd(), "src/lib/cockpit-ui-api-core.ts"), "utf8");
    const idx = readFileSync(join(process.cwd(), "public/index.html"), "utf8");
    expect(b10).toContain("cockpit_endpoint_guard");
    expect(api).toContain('"cockpit_endpoint_guard"');
    expect(idx).toContain("cockpit-endpoint-guard.js");
  });
});
