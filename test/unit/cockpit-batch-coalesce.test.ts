import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import {
  COCKPIT_BATCH_MAX_CALLS,
  handleCockpitApi,
  handleDegradedCockpitApi,
} from "../../src/lib/cockpit-ui-api-core";

const session = { userId: "usr-m", role: "member" as const, exp: 1_900_000_000 };
const backends = {
  health: { check: async () => ({ ok: true }) },
  "membership-switch": {
    cockpit_glow_brain: async () => ({ plan: "brain" }),
    place_order: async () => ({ ok: true }),
  },
};
function batch(calls: unknown): Request {
  return new Request("https://brain.example/cockpit/api/batch", {
    method: "POST",
    headers: { "content-type": "application/json", origin: "https://brain.example" },
    body: JSON.stringify({ calls }),
  });
}
const url = new URL("https://brain.example/cockpit/api/batch");

describe("one-page call coalescing (rate-limit page block fix)", () => {
  it("batch runs many calls in one request, per-item status preserved", async () => {
    const r = await handleCockpitApi(batch([
      { column: "health", method: "check" },
      { column: "membership-switch", method: "cockpit_glow_brain" },
      { column: "nope", method: "check" },
      { column: "health", method: "not_whitelisted" },
    ]), url, session, backends);
    expect(r!.status).toBe(200);
    const d = (await r!.json()) as { results: { status: number }[] };
    expect(d.results.map((x) => x.status)).toEqual([200, 200, 404, 403]);
  });

  it("batch rejects empty/oversized/cross-origin", async () => {
    expect((await handleCockpitApi(batch([]), url, session, backends))!.status).toBe(400);
    const many = Array.from({ length: COCKPIT_BATCH_MAX_CALLS + 1 },
      () => ({ column: "health", method: "check" }));
    expect((await handleCockpitApi(batch(many), url, session, backends))!.status).toBe(400);
    const xo = new Request("https://brain.example/cockpit/api/batch", {
      method: "POST",
      headers: { "content-type": "application/json", origin: "https://evil.example" },
      body: JSON.stringify({ calls: [{ column: "health", method: "check" }] }),
    });
    expect((await handleCockpitApi(xo, url, session, backends))!.status).toBe(403);
  });

  it("degraded batch: visual plans mount, data methods stay 401 per item", async () => {
    const r = await handleDegradedCockpitApi(batch([
      { column: "membership-switch", method: "cockpit_glow_brain" },
      { column: "membership-switch", method: "place_order" },
    ]), url, backends);
    expect(r!.status).toBe(200);
    const d = (await r!.json()) as {
      results: { status: number; body: Record<string, unknown> }[];
    };
    expect(d.results[0].status).toBe(200);
    expect(d.results[0].body.degraded).toBe(true);
    expect(d.results[0].body.plan).toBe("brain");
    expect(d.results[1].status).toBe(401);
  });

  it("client coalesces + caches visual config, never caches writes", () => {
    const js = readFileSync("public/js/cockpit-config-call.js", "utf8");
    expect(js).toContain("/cockpit/api/batch");
    expect(js).toContain("WINDOW_MS = 30");
    expect(js).toContain("CACHE_TTL_MS = 60000");
    expect(js).toContain('indexOf("cockpit_") === 0');
    expect(js).toContain("inflight");
  });
});
