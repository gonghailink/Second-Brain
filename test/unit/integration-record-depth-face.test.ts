/**
 * Brain211: the stored integration record capped bytes (16Mi) but not
 * nesting -- a corrupt/hand-edited KV blob could nest an unknown field
 * thousands deep inside the byte budget and hand JSON.parse a depth
 * bomb. Over-deep now reads as no record; brackets inside strings do
 * not count, astral text intact.
 */
import { describe, it, expect } from "vitest";
import { makeMemoryKV } from "../helpers/make-env";
import { loadIntegration } from "../../src/integrations/framework";

async function load(raw: string) {
  const env = { OAUTH_KV: makeMemoryKV() };
  await env.OAUTH_KV.put("integrations:notion", raw);
  return loadIntegration(env, "notion");
}

const clean = {
  provider: "notion", authKind: "token", credentials: { token: "secret" },
  config: {}, status: "connected", workspaceName: "ws 😀 {{{[[[",
  lastSyncedAt: 10, lastSyncError: null,
  itemMap: { pg1: { entryId: "m1", version: "v1" } }, createdAt: 1, updatedAt: 2,
};

describe("integration record depth face", () => {
  it("brackets inside strings do not count; astral text intact", async () => {
    const rec = await load(JSON.stringify(clean));
    expect(rec).not.toBeNull();
    expect(rec!.workspaceName).toBe("ws 😀 {{{[[[");
    expect(rec!.itemMap.pg1).toEqual({ entryId: "m1", version: "v1" });
  });

  it("over-deep unknown field reads as no record, moderate nesting survives", async () => {
    const deep = (n: number) => {
      let v: unknown = 1;
      for (let i = 0; i < n; i++) v = { x: v };
      return JSON.stringify({ ...clean, junk: v });
    };
    expect(await load(deep(100))).toBeNull();
    expect(await load(deep(10))).not.toBeNull();
  });

  it("escaped quotes inside strings do not end the string scan", async () => {
    const rec = await load(JSON.stringify({ ...clean, workspaceName: 'a\\"{{{{' }));
    expect(rec).not.toBeNull();
    expect(rec!.workspaceName).toBe('a\\"{{{{');
  });
});
