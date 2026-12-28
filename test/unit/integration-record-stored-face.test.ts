import { describe, it, expect } from "vitest";
import { makeMemoryKV } from "../helpers/make-env";
import { loadIntegration } from "../../src/integrations/framework";

// Brain136: stored integration blob producer-shape rebuild.
async function load(raw: string) {
  const env = { OAUTH_KV: makeMemoryKV() };
  await env.OAUTH_KV.put("integrations:notion", raw);
  return loadIntegration(env, "notion");
}

const clean = {
  provider: "notion", authKind: "token", credentials: { token: "secret" },
  config: { mirrorWorkspace: "company" }, status: "connected",
  workspaceName: "ws 😀", lastSyncedAt: 10, lastSyncError: null,
  itemMap: { pg1: { entryId: "m1", version: "v1" } }, createdAt: 1, updatedAt: 2,
};

describe("stored integration record face", () => {
  it("non-object and foreign-provider blobs are not records", async () => {
    for (const raw of ['"x"', "[]", "null", "42", "{bad", JSON.stringify({ ...clean, provider: "email-gmail" })]) {
      expect(await load(raw)).toBeNull();
    }
    expect(await load(" ".repeat(16 * 1024 * 1024 + 1))).toBeNull();
  });

  it("corrupt pieces fall to empty/error form, valid mirrors survive", async () => {
    const rec = await load(JSON.stringify({
      ...clean,
      credentials: null, status: "connected", workspaceName: "bad\ud800name",
      lastSyncedAt: "yesterday", lastSyncError: "x".repeat(5_000),
      config: { note: "bad\ud800" },
      itemMap: {
        pg1: { entryId: "m1", version: "v1" },
        "bad\ud800id": { entryId: "m2", version: "v2" },
        pg3: null, pg4: { entryId: 7, version: "v4" }, pg5: { entryId: "m5" },
        ["__proto__"]: { entryId: "m6", version: "v6" },
      },
      disconnecting: { purged: -1, skipped: 0 },
      createdAt: Number.NaN, updatedAt: "now",
    }));
    expect(rec).not.toBeNull();
    expect(rec!.credentials.token).toBe("");
    expect(rec!.status).toBe("error"); // no token, never masquerades connected
    expect(rec!.workspaceName).toBeNull();
    expect(rec!.lastSyncedAt).toBeNull();
    expect(rec!.lastSyncError).toHaveLength(2_000);
    expect(rec!.config).toEqual({});
    expect(rec!.itemMap.pg1).toEqual({ entryId: "m1", version: "v1" });
    expect(Object.keys(rec!.itemMap).sort()).toEqual(["__proto__", "pg1"]);
    expect(rec!.itemMap["__proto__"]).toEqual({ entryId: "m6", version: "v6" });
    expect(rec!.disconnecting).toBeUndefined();
    expect(rec!.createdAt).toBe(0);
    expect(JSON.stringify(rec)).not.toContain("\ufffd");
  });

  it("legacy pageMap migrates valid entries only; clean record round-trips", async () => {
    const legacy = await load(JSON.stringify({
      ...clean, itemMap: "abc",
      pageMap: { pg1: { entryId: "m1", lastEdited: "2026-01-01" }, pg2: null, pg3: { entryId: "m3", version: 7 } },
    }));
    expect(legacy!.itemMap).toEqual({
      pg1: { entryId: "m1", version: "2026-01-01" },
      pg3: { entryId: "m3", version: "7" },
    });
    expect(await load(JSON.stringify(clean))).toEqual(clean);
  });
});
