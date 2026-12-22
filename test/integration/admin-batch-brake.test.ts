import { describe, it, expect, beforeEach } from "vitest";
import worker from "../../src/index";
import { makeTestEnv, makeTestDb } from "../helpers/make-env";
import { req } from "../helpers/make-request";
import type { Env } from "../../src/env";
import type { D1Mock } from "../helpers/d1-mock";

const ctx = { waitUntil: (_: Promise<any>) => {} } as any;

// Firewall (registry: expensive-read brake): the admin batch-AI faces
// (POST /vectorize-pending, /classify-pending, /insights/accrue,
// GET /insights/dry-run, POST /jev/run) each run up to ~25 model calls
// per request and had no brake — a looping admin token (or a runaway
// priming script) burns embedding/LLM quota at reconnect rate. One
// shared bucket: rotating faces must not multiply the allowance.
// GET /extract/dry-run is the sixth face of the same shape (up to 10
// judgeCommitment LLM calls per request) and was left unbraked when
// the other five were braked.
describe("admin batch-AI brake", () => {
  let env: Env;
  let db: D1Mock;

  beforeEach(() => {
    db = makeTestDb();
    env = makeTestEnv(db);
  });

  it("brakes a looping identity: 429 private no-store no CORS", async () => {
    let deny: Response | null = null;
    let ok = 0;
    for (let i = 0; i < 15; i++) {
      const res = await worker.fetch(req("POST", "/vectorize-pending"), env, ctx);
      if (res.status === 429) { deny = res; break; }
      expect(res.status).toBe(200);
      ok++;
    }
    expect(deny).not.toBeNull();
    expect(ok).toBeLessThanOrEqual(10);
    expect(deny!.headers.get("Cache-Control")).toBe("private, no-store");
    expect(deny!.headers.get("Retry-After")).toBe("60");
    expect(deny!.headers.get("Access-Control-Allow-Origin")).toBeNull();
  });

  it("rotating to a sibling batch face does not reset the allowance", async () => {
    for (let i = 0; i < 10; i++) {
      const res = await worker.fetch(req("POST", "/vectorize-pending"), env, ctx);
      expect(res.status).toBe(200);
    }
    const res = await worker.fetch(req("POST", "/classify-pending"), env, ctx);
    expect(res.status).toBe(429);
  });

  it("extract dry-run shares the bucket: rotating to it does not reset the allowance", async () => {
    for (let i = 0; i < 10; i++) {
      const res = await worker.fetch(req("POST", "/vectorize-pending"), env, ctx);
      expect(res.status).toBe(200);
    }
    const res = await worker.fetch(req("GET", "/extract/dry-run"), env, ctx);
    expect(res.status).toBe(429);
    expect(res.headers.get("Cache-Control")).toBe("private, no-store");
    expect(res.headers.get("Retry-After")).toBe("60");
    expect(res.headers.get("Access-Control-Allow-Origin")).toBeNull();
  });

  it("bad params on extract dry-run are refused before the brake", async () => {
    for (let i = 0; i < 15; i++) {
      const res = await worker.fetch(req("GET", "/extract/dry-run?limit=abc"), env, ctx);
      expect(res.status).toBe(400);
    }
    const res = await worker.fetch(req("POST", "/vectorize-pending"), env, ctx);
    expect(res.status).toBe(200);
  });

  it("bad params on dry-run are refused before the brake", async () => {
    for (let i = 0; i < 15; i++) {
      const res = await worker.fetch(req("GET", "/insights/dry-run?limit=abc"), env, ctx);
      expect(res.status).toBe(400);
    }
    const res = await worker.fetch(req("POST", "/vectorize-pending"), env, ctx);
    expect(res.status).toBe(200);
  });
});
