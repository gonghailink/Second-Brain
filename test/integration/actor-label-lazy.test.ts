/**
 * Actor-label lookup laziness (registry:
 * docs/firewall-registry/README.md).
 *
 * Company rows print who wrote them, resolved through
 * lookupActorLabels — but three labels never read that map:
 * the viewer's own row prints "You", a system-source row prints
 * "Second Brain", and an empty actor prints "Owner"
 * (resolveActorLabel decides all three before touching the map).
 * Both label callers on unbraked faces — MCP plain `get` /
 * unfiltered `list_recent` (labelsForRows) and REST `GET /list` —
 * still passed every company row's actor id to the lookup, so a
 * page of only own/system/legacy rows paid a users D1 read per
 * call at reconnect rate with no brake on those faces. Only ids
 * whose label actually comes from the map are looked up now.
 */
import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import worker from "../../src/index";
import { buildMcpServer } from "../../src/mcp/server";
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

async function seedCompany(id: string, actorId: string, source = "api") {
  sqlite.seed({ id, content: `${id} text`, createdAt: 1000, source });
  await sqlite.db
    .prepare(`UPDATE entries SET workspace_id = ?, actor_id = ? WHERE id = ?`)
    .bind(identity.companyWorkspaceIds[0], actorId, id)
    .run();
}

async function mcpGet(id: string): Promise<string> {
  const server = buildMcpServer(env, ctx, identity);
  const [ct, st] = InMemoryTransport.createLinkedPair();
  const client = new Client({ name: "actor-label-lazy-test", version: "1" });
  await Promise.all([client.connect(ct), server.connect(st)]);
  try {
    const result = await client.callTool({ name: "get", arguments: { id } });
    return String((result.content as { text?: string }[])[0]?.text ?? "");
  } finally {
    await client.close();
    await server.close();
  }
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

describe("actor label lazy lookup", () => {
  it("own/system/legacy company rows pay zero label lookups on MCP get and REST /list", async () => {
    await seedCompany("mine", identity.userId);
    await seedCompany("sys", identity.userId, "system");
    await seedCompany("legacy", "");

    sqlite.issued.length = 0;
    const got = await mcpGet("mine");
    expect(got).toContain("mine text");
    expect(got).toContain("You");
    expect(labelLookups()).toBe(0);

    sqlite.issued.length = 0;
    const res = await worker.fetch(
      new Request("http://localhost/list", { headers: { Authorization: "Bearer test-token" } }),
      env,
      ctx,
    );
    expect(res.status).toBe(200);
    const rows = (await res.json()) as any[];
    const byId = new Map(rows.map((r) => [r.id, r.actor_name]));
    expect(byId.get("mine")).toBe("You");
    expect(byId.get("sys")).toBe("Second Brain");
    expect(byId.get("legacy")).toBe("Owner");
    expect(labelLookups()).toBe(0);
  }, 120_000);

  it("a colleague's company row still resolves its name through the lookup", async () => {
    const { member } = await createMember(env, { name: "Bob" });
    await seedCompany("bobs", member.userId);

    sqlite.issued.length = 0;
    const got = await mcpGet("bobs");
    expect(got).toContain("bobs text");
    expect(got).toContain("Bob");
    expect(labelLookups()).toBe(1);
  }, 120_000);
});
