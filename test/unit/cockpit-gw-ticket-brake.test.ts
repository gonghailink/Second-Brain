import { describe, expect, it } from "vitest";
import { handleCockpitRoutes } from "../../src/routes/cockpit-auth";
import { COCKPIT_CALL_LIMIT_PER_MINUTE } from "../../src/lib/cockpit-ui-api-core";

// gw-ticket minting bypassed the per-user brake every other data
// face checks; one session could mint unbounded tickets.
const SID = "c".repeat(64);
const exp = Math.floor(Date.now() / 1000) + 3600;
const env: any = {
  DB: { prepare: () => ({ bind() { return this; }, async first() { return { role: "member", suspended: 0, removed_at: null }; } }) },
  OAUTH_KV: {
    async get(key: string) {
      return key === `cockpit-session:${SID}`
        ? JSON.stringify({ userId: "ticket-brake-user-s4", role: "member", exp })
        : null;
    },
    async put() {}, async delete() {},
  },
  ASSETS: { fetch: async () => new Response("asset") },
};
const req = () => new Request("https://mother.example/cockpit/api/gw-ticket", {
  method: "POST",
  headers: { cookie: `sb_cockpit=${SID}` },
});

describe("cockpit gw-ticket brake", () => {
  it("429s after the per-user call limit", async () => {
    let last = 0;
    for (let i = 0; i <= COCKPIT_CALL_LIMIT_PER_MINUTE; i++) {
      const r = await handleCockpitRoutes(req(), new URL(req().url), env);
      last = r?.status ?? 0;
      if (i === 0) expect(last).not.toBe(429);
    }
    expect(last).toBe(429);
  });
});
