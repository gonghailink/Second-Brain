import { describe, it, expect, beforeEach } from "vitest";
import worker from "../../src/index";
import { makeTestEnv, makeTestDb } from "../helpers/make-env";
import { req } from "../helpers/make-request";
import type { Env } from "../../src/env";

const ctx = { waitUntil: (_: Promise<any>) => {} } as any;

describe("recall/digest inference brakes", () => {
  let env: Env;
  beforeEach(() => { env = makeTestEnv(makeTestDb()); });

  it("brakes a looping identity on GET /recall: 429 private no-store no CORS", async () => {
    let deny: Response | undefined;
    let ok = 0;
    for (let i = 0; i < 70; i++) {
      const res = await worker.fetch(req("GET", "/recall?query=loop"), env, ctx);
      if (res.status === 429) { deny = res; break; }
      expect(res.status).toBe(200);
      ok++;
    }
    expect(deny).toBeDefined();
    expect(ok).toBeLessThanOrEqual(60);
    expect(deny!.headers.get("Cache-Control")).toBe("private, no-store");
    expect(deny!.headers.get("Retry-After")).toBe("60");
    expect(deny!.headers.get("Access-Control-Allow-Origin")).toBeNull();
  });

  it("brakes a looping identity on GET /digest tighter: 429 private no-store no CORS", async () => {
    let deny: Response | undefined;
    let ok = 0;
    for (let i = 0; i < 15; i++) {
      const res = await worker.fetch(req("GET", "/digest?tag=loop"), env, ctx);
      if (res.status === 429) { deny = res; break; }
      expect(res.status).toBe(200);
      ok++;
    }
    expect(deny).toBeDefined();
    expect(ok).toBeLessThanOrEqual(10);
    expect(deny!.headers.get("Cache-Control")).toBe("private, no-store");
    expect(deny!.headers.get("Retry-After")).toBe("60");
    expect(deny!.headers.get("Access-Control-Allow-Origin")).toBeNull();
  });
});
