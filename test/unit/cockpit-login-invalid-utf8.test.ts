import { describe, expect, it } from "vitest";
import { handleCockpitRoutes } from "../../src/routes/cockpit-auth";

// Login body was lossy-decoded: 0xff / 0xfe / truncated UTF-8 all
// collapsed to the same U+FFFD token and reached hashing + D1.
// Fatal decode refuses uniformly before any identity lookup, while
// a literally-sent replacement-char token still goes through.
const makeEnv = (counter: { db: number }) => ({
  DB: {
    async exec() {},
    async batch() { return []; },
    prepare: () => {
      counter.db++;
      return {
        bind() { return this; },
        async first() { return null; },
        async all() { return { results: [] }; },
        async run() { return {}; },
      };
    },
  },
  OAUTH_KV: { async get() { return null; }, async put() {}, async delete() {} },
  ASSETS: { fetch: async () => new Response("asset") },
}) as any;

const login = (body: Uint8Array) =>
  new Request("https://mother.example/cockpit/login", {
    method: "POST",
    headers: {
      origin: "https://mother.example",
      "content-type": "application/json",
      "cf-connecting-ip": `192.0.2.${Math.floor(Math.random() * 200) + 1}`,
    },
    body,
  });

const wrap = (mid: number[]) =>
  new Uint8Array([
    ...new TextEncoder().encode('{"token":"'),
    ...mid,
    ...new TextEncoder().encode('"}'),
  ]);

describe("cockpit login invalid utf8", () => {
  it("bad bytes 401 uniform, zero identity lookup", async () => {
    for (const mid of [[0xff], [0xfe], [0xc3]]) {
      const counter = { db: 0 };
      const req = login(wrap(mid));
      const r = await handleCockpitRoutes(req, new URL(req.url), makeEnv(counter));
      expect(r?.status).toBe(401);
      expect(await r!.json()).toEqual({ error: "invalid_token" });
      expect(counter.db).toBe(0);
    }
  });

  it("literal replacement-char token still reaches lookup", async () => {
    const counter = { db: 0 };
    const req = login(new TextEncoder().encode(JSON.stringify({ token: "�" })));
    const r = await handleCockpitRoutes(req, new URL(req.url), makeEnv(counter));
    expect(r?.status).toBe(401);
    expect(counter.db).toBeGreaterThan(0);
  });
});
