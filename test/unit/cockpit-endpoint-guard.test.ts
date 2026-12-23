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
