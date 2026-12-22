import { describe, it, expect, beforeEach } from "vitest";
import worker from "../../src/index";
import { makeTestEnv, makeTestDb } from "../helpers/make-env";
import { req } from "../helpers/make-request";
import type { Env } from "../../src/env";
import type { D1Mock } from "../helpers/d1-mock";

const ctx = { waitUntil: (_: Promise<any>) => {} } as any;

// Firewall (registry: expensive-read brake): unseeded GET /graph full-scans
// and sorts the whole edges table (weight has no index) then hydrates up to
// 1,500 nodes. The /stats/graph histogram was braked; the graph view itself
// was left — one member token looping it burns D1 reads at reconnect rate.
describe("GET /graph brake", () => {
  let env: Env;
  let db: D1Mock;

  beforeEach(() => {
    db = makeTestDb();
    env = makeTestEnv(db);
  });

  it("brakes a looping identity: 429 private no-store no CORS", async () => {
    let deny: Response | null = null;
    let ok = 0;
    for (let i = 0; i < 70; i++) {
      const res = await worker.fetch(req("GET", "/graph"), env, ctx);
      if (res.status === 429) { deny = res; break; }
      expect(res.status).toBe(200);
      ok++;
    }
    expect(deny).not.toBeNull();
    expect(ok).toBeLessThanOrEqual(60);
    expect(deny!.headers.get("Cache-Control")).toBe("private, no-store");
    expect(deny!.headers.get("Retry-After")).toBe("60");
    expect(deny!.headers.get("Access-Control-Allow-Origin")).toBeNull();
  });

  it("bad params are refused before the brake and do not burn allowance", async () => {
    for (let i = 0; i < 70; i++) {
      const res = await worker.fetch(req("GET", "/graph?workspace=bogus"), env, ctx);
      expect(res.status).toBe(400);
    }
    const res = await worker.fetch(req("GET", "/graph"), env, ctx);
    expect(res.status).toBe(200);
  });
});
