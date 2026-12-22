/**
 * Connections brake (registry: docs/firewall-registry/README.md).
 *
 * GET /connections and the MCP `connections` tool walk one hop via
 * expandGraph, whose edge scan has no LIMIT: every edge touching the
 * seed is read back and sorted by weight, then all but the fanout
 * cap of 8 are discarded. A hub entry with tens of thousands of
 * edges therefore costs that many D1 rows read per call, and neither
 * face had a brake — GET /graph was braked and its 1-hop twin was
 * left, so one member token looping a hub id burns D1 reads — the
 * survival line — at reconnect rate. It rides the graph-view bucket
 * so rotating graph faces cannot multiply the allowance.
 */
import { describe, it, expect, beforeEach } from "vitest";
import worker from "../../src/index";
import { makeTestEnv, makeTestDb } from "../helpers/make-env";
import { req } from "../helpers/make-request";
import type { Env } from "../../src/env";
import type { D1Mock } from "../helpers/d1-mock";

const ctx = { waitUntil: (_: Promise<any>) => {} } as any;

describe("GET /connections brake (graph twin, shared bucket)", () => {
  let env: Env;
  let db: D1Mock;

  beforeEach(() => {
    db = makeTestDb();
    env = makeTestEnv(db);
  });

  it("unauthenticated/bad params burn nothing; looping /connections gets 429 and /graph shares the bucket", async () => {
    // Unauthenticated calls are refused before the brake and must not
    // burn the allowance (distinct IPs so the per-IP failure brake
    // does not mask the result).
    for (let i = 0; i < 70; i++) {
      const res = await worker.fetch(
        new Request("http://localhost/connections?id=hub", { headers: { "cf-connecting-ip": `203.0.113.${i + 1}` } }),
        env, ctx,
      );
      expect(res.status).toBe(401);
    }

    // Bad params are refused before the brake and do not burn allowance.
    for (let i = 0; i < 70; i++) {
      const res = await worker.fetch(req("GET", "/connections"), env, ctx);
      expect(res.status).toBe(400);
    }

    let deny: Response | null = null;
    let ok = 0;
    for (let i = 0; i < 75; i++) {
      const res = await worker.fetch(req("GET", "/connections?id=hub"), env, ctx);
      if (res.status === 429) { deny = res; break; }
      expect(res.status).toBe(200);
      ok++;
    }
    expect(deny, "/connections loop never braked").not.toBeNull();
    expect(ok).toBeLessThanOrEqual(60);
    expect(deny!.headers.get("Cache-Control")).toBe("private, no-store");
    expect(deny!.headers.get("Retry-After")).toBe("60");
    expect(deny!.headers.get("Access-Control-Allow-Origin")).toBeNull();

    // The graph view shares the bucket: rotating cannot multiply it.
    expect((await worker.fetch(req("GET", "/graph"), env, ctx)).status).toBe(429);
  });
});
