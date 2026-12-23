import { describe, it, expect, beforeEach } from "vitest";
import worker from "../../src/index";
import { makeTestEnv, makeTestDb } from "../helpers/make-env";
import { req } from "../helpers/make-request";
import type { Env } from "../../src/env";

const ctx = { waitUntil: (_: Promise<any>) => {} } as any;

describe("POST /chat input validation (firewall)", () => {
  let env: Env;
  beforeEach(() => { env = makeTestEnv(makeTestDb()); });

  it("garbage types and oversize fields 400 before brake/AI, legit still 200", async () => {
    const badBodies: unknown[] = [
      { query: 123, memories: "m" },
      { query: "q", memories: { x: 1 } },
      { query: "x".repeat(4001), memories: "m" },
      { query: "q", memories: "m".repeat(700_001) },
    ];
    for (let round = 0; round < 10; round++) {
      for (const body of badBodies) {
        const res = await worker.fetch(req("POST", "/chat", { body }), env, ctx);
        expect(res.status).toBe(400);
      }
    }
    const aiMock = env.AI.run as ReturnType<typeof import("vitest").vi.fn>;
    expect(aiMock.mock.calls.length).toBe(0);
    const ok = await worker.fetch(req("POST", "/chat", { body: { query: "q", memories: "m" } }), env, ctx);
    expect(ok.status).toBe(200);
  });
});
