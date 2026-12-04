/**
 * AUTH_TOKEN passthrough on the REST identity path (fork patch #6).
 *
 * The MCP edge (resolveExternalToken) and the legacy http.ts guard have always
 * accepted the deployment AUTH_TOKEN as the owner. resolveIdentityFromToken
 * only ever consulted the users table, whose owner row is seeded from
 * AUTH_TOKEN once at tenant bootstrap — so rotating the owner's member token
 * (which rewrites that row's hash) silently broke the deployment password on
 * every REST and web surface while it kept working over MCP. These tests pin
 * the aligned behaviour: after a simulated rotation, AUTH_TOKEN still resolves
 * to the owner, the rotated member token still resolves, and anything else
 * still resolves to nothing.
 */
import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { makeSqliteD1, type SqliteD1 } from "../helpers/sqlite-d1";
import { makeTestEnv, makeMemoryKV } from "../helpers/make-env";
import { resetDatabaseInit, initializeDatabase } from "../../src/db/init";
import { ensureTenantBootstrap } from "../../src/lib/tenancy";
import { hashToken, resolveIdentityFromToken } from "../../src/lib/identity";
import type { Env } from "../../src/env";

const DEPLOYMENT_TOKEN = "test-token"; // makeTestEnv's AUTH_TOKEN
const ROTATED_MEMBER_TOKEN = "rotated-owner-member-token";

let sqlite: SqliteD1;
let env: Env;
let ownerUserId: string;

beforeEach(async () => {
  resetDatabaseInit();
  sqlite = makeSqliteD1();
  env = makeTestEnv(undefined, {
    DB: sqlite.db as unknown as Env["DB"],
    OAUTH_KV: makeMemoryKV(),
  });
  await initializeDatabase(env);
  const roots = await ensureTenantBootstrap(env);
  ownerUserId = roots.ownerUserId;
  // Simulate a member-token rotation: the owner row's hash now belongs to a
  // new token, and no users row hashes to AUTH_TOKEN any more.
  await env.DB.prepare(`UPDATE users SET token_hash = ? WHERE id = ?`)
    .bind(await hashToken(ROTATED_MEMBER_TOKEN), ownerUserId)
    .run();
});

afterEach(() => sqlite?.close());

describe("AUTH_TOKEN passthrough after owner token rotation", () => {
  it("still resolves the deployment token to the owner", async () => {
    const identity = await resolveIdentityFromToken(DEPLOYMENT_TOKEN, env);
    expect(identity).not.toBeNull();
    expect(identity!.userId).toBe(ownerUserId);
    expect(identity!.role).toBe("admin");
  });

  it("still resolves the rotated member token to the owner", async () => {
    const identity = await resolveIdentityFromToken(ROTATED_MEMBER_TOKEN, env);
    expect(identity).not.toBeNull();
    expect(identity!.userId).toBe(ownerUserId);
  });

  it("resolves an unknown token to nothing", async () => {
    expect(await resolveIdentityFromToken("not-a-real-token", env)).toBeNull();
  });

  it("does not widen the gate to near-miss values", async () => {
    expect(await resolveIdentityFromToken(`${DEPLOYMENT_TOKEN}x`, env)).toBeNull();
    expect(await resolveIdentityFromToken(DEPLOYMENT_TOKEN.slice(0, -1), env)).toBeNull();
  });
});
