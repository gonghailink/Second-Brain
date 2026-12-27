import { describe, expect, it } from "vitest";
import { handleCockpitRoutes } from "../../src/routes/cockpit-auth";

// Internal groups (mesh_publish write) and organs (audit rows) used
// the 7-day login snapshot: a frozen account, or a demoted admin,
// kept access until session expiry. Both faces now re-read the
// users row like ticket/API faces.
const SID = "c".repeat(64);
const exp = Math.floor(Date.now() / 1000) + 3600;
const envWith = (row: unknown, userId: string): any => ({
  DB: {
    prepare: () => ({
      bind() { return this; },
      async first() { return row; },
    }),
  },
  OAUTH_KV: {
    async get(key: string) {
      return key === `cockpit-session:${SID}`
        ? JSON.stringify({ userId, role: "admin", exp })
        : null;
    },
    async put() {}, async delete() {},
  },
  ASSETS: { fetch: async () => new Response("asset") },
});
const req = (path: string) =>
  new Request(`https://mother.example${path}`, {
    headers: { cookie: `sb_cockpit=${SID}` },
  });

describe("cockpit internal effective session", () => {
  it("frozen admin snapshot is refused on groups and organs", async () => {
    const env = envWith(
      { role: "admin", suspended: 1, removed_at: null },
      "frozen-user-s4-night",
    );
    for (const path of ["/cockpit/api/groups/messages", "/cockpit/api/internal/audit"]) {
      const r = await handleCockpitRoutes(req(path), new URL(req(path).url), env);
      expect(r?.status).toBe(403);
      expect(await r?.json()).toMatchObject({ error: "account_frozen" });
    }
  });

  it("demoted admin snapshot loses internal faces", async () => {
    const env = envWith(
      { role: "member", suspended: 0, removed_at: null },
      "demoted-user-s4-night",
    );
    const r = await handleCockpitRoutes(
      req("/cockpit/api/groups/messages"),
      new URL(req("/cockpit/api/groups/messages").url),
      env,
    );
    expect(r?.status).toBe(403);
  });

  it("frozen snapshot is refused on weather, active passes to city check", async () => {
    const frozen = envWith(
      { role: "member", suspended: 1, removed_at: null },
      "frozen-weather-s4-night",
    );
    const r1 = await handleCockpitRoutes(
      req("/cockpit/api/weather?city=beijing"),
      new URL(req("/cockpit/api/weather?city=beijing").url),
      frozen,
    );
    expect(r1?.status).toBe(403);
    expect(await r1?.json()).toMatchObject({ error: "account_frozen" });
    const active = envWith(
      { role: "member", suspended: 0, removed_at: null },
      "active-weather-s4-night",
    );
    const r2 = await handleCockpitRoutes(
      req("/cockpit/api/weather"),
      new URL(req("/cockpit/api/weather").url),
      active,
    );
    expect(r2?.status).toBe(400);
  });

  it("encoded API spellings dispatch to the face, not the asset layer", async () => {
    const env = envWith(
      { role: "admin", suspended: 1, removed_at: null },
      "frozen-encoded-s4-night",
    );
    for (const path of [
      "/%63ockpit/api/groups/messages",
      "/cockpit/%61pi/weather?city=beijing",
      "/cockpit/api/../api/internal/audit",
    ]) {
      const r = await handleCockpitRoutes(req(path), new URL(req(path).url), env);
      expect(r?.status).toBe(403);
      expect(await r?.json()).toMatchObject({ error: "account_frozen" });
    }
  });

  it("active admin passes the gate (gw absent fails closed, not frozen)", async () => {
    const env = envWith(
      { role: "admin", suspended: 0, removed_at: null },
      "active-user-s4-night",
    );
    const r = await handleCockpitRoutes(
      req("/cockpit/api/groups/messages"),
      new URL(req("/cockpit/api/groups/messages").url),
      env,
    );
    expect(r?.status).not.toBe(403);
  });
});
