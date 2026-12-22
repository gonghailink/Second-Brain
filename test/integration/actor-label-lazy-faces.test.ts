/**
 * Actor-label lookup laziness, remaining faces (registry:
 * docs/firewall-registry/README.md).
 *
 * b0e026b5 made the unbraked MCP get / list and REST /list skip the
 * users label read for own/system/legacy rows. The same waste stayed
 * on the braked faces that share lookupActorLabels: GET /standing,
 * GET /entry (timeline label map), GET /entry/version, GET /trash,
 * GET /patterns and recall's company-match labelling all passed
 * every actor id to the lookup, so a page of only own/system/legacy
 * rows still paid one users D1 read per call inside the brake
 * allowance. Only ids whose label actually comes from the map
 * (actorLabelNeedsLookup) are looked up now, on every face.
 */
import { describe, it, expect, beforeEach, afterEach } from "vitest";
import worker from "../../src/index";
import { makeSqliteD1, type SqliteD1 } from "../helpers/sqlite-d1";
import { makeTestEnv, makeMemoryKV } from "../helpers/make-env";
import { resetDatabaseInit, initializeDatabase } from "../../src/db/init";
import { ensureTenantBootstrap } from "../../src/lib/tenancy";
import { resolveIdentityFromToken, type Identity } from "../../src/lib/identity";
import { createMember } from "../../src/lib/team-admin";
import type { Env } from "../../src/env";

let sqlite: SqliteD1;
let env: Env;
let identity: Identity;
const ctx = { waitUntil: (_: Promise<unknown>) => {} } as ExecutionContext;

const labelLookups = () =>
  sqlite.issued.filter((sql) => /SELECT id, name\s+FROM users WHERE id IN/.test(sql)).length;

async function seedCompany(id: string, actorId: string, source = "api", tags: string[] = []) {
  sqlite.seed({ id, content: `${id} text`, createdAt: 1000, source, tags });
  await sqlite.db
    .prepare(`UPDATE entries SET workspace_id = ?, actor_id = ? WHERE id = ?`)
    .bind(identity.companyWorkspaceIds[0], actorId, id)
    .run();
}

async function get(path: string) {
  const res = await worker.fetch(
    new Request(`http://localhost${path}`, { headers: { Authorization: "Bearer test-token" } }),
    env,
    ctx,
  );
  return { status: res.status, body: (await res.json()) as any };
}

beforeEach(async () => {
  resetDatabaseInit();
  sqlite = makeSqliteD1();
  env = makeTestEnv(undefined, { DB: sqlite.db as unknown as Env["DB"], OAUTH_KV: makeMemoryKV() });
  await initializeDatabase(env);
  await ensureTenantBootstrap(env);
  identity = (await resolveIdentityFromToken("test-token", env))!;
});
afterEach(() => sqlite.close());

describe("actor label lazy lookup, remaining faces", () => {
  it("own company standing row pays zero label lookups on GET /standing", async () => {
    await seedCompany("mine", identity.userId, "api", ["standing:active"]);
    await seedCompany("legacy", "", "api", ["standing:active"]);

    sqlite.issued.length = 0;
    const { status, body } = await get("/standing");
    expect(status).toBe(200);
    const byId = new Map(body.standing.map((r: any) => [r.id, r.actor_name]));
    expect(byId.get("mine")).toBe("You");
    expect(byId.get("legacy")).toBe("Owner");
    expect(labelLookups()).toBe(0);
  }, 120_000);

  it("own entry pays zero label lookups on GET /entry", async () => {
    await seedCompany("mine", identity.userId);

    sqlite.issued.length = 0;
    const { status, body } = await get("/entry?id=mine");
    expect(status).toBe(200);
    expect(body.entry.actor_name).toBe("You");
    expect(labelLookups()).toBe(0);
  }, 120_000);

  it("a colleague's standing row still resolves its name through the lookup", async () => {
    const { member } = await createMember(env, { name: "Bob" });
    await seedCompany("bobs", member.userId, "api", ["standing:active"]);

    sqlite.issued.length = 0;
    const { status, body } = await get("/standing");
    expect(status).toBe(200);
    expect(body.standing[0].actor_name).toBe("Bob");
    expect(labelLookups()).toBe(1);
  }, 120_000);
});
