import { describe, expect, it } from "vitest";
import { handleCockpitRoutes } from "../../src/routes/cockpit-auth";
import { COCKPIT_READ_LIMIT_PER_MINUTE } from "../../src/lib/cockpit-ui-api-core";

// Weather/groups/organs faces burn external/gw calls; they bypassed
// the per-user brake every other data face checks. One session must
// not fetch weather unbounded.
const SID = "b".repeat(64);
const exp = Math.floor(Date.now() / 1000) + 3600;
const env: any = {
  DB: { prepare: () => ({ bind() { return this; }, async first() { return { role: "member", suspended: 0, removed_at: null }; } }) },
  OAUTH_KV: {
    async get(key: string) {
      return key === `cockpit-session:${SID}`
        ? JSON.stringify({ userId: "brake-user-s4-night", role: "member", exp })
        : null;
    },
    async put() {}, async delete() {},
  },
  ASSETS: { fetch: async () => new Response("asset") },
};
const req = () => new Request("https://mother.example/cockpit/api/groups/messages", {
  headers: { cookie: `sb_cockpit=${SID}` },
});

describe("cockpit face brake", () => {
  it("groups face 429s after the per-user read limit", async () => {
    let last = 0;
    for (let i = 0; i <= COCKPIT_READ_LIMIT_PER_MINUTE; i++) {
      const r = await handleCockpitRoutes(req(), new URL(req().url), env);
      last = r?.status ?? 0;
      if (i === 0) expect(last).not.toBe(429);
    }
    expect(last).toBe(429);
  });
});
