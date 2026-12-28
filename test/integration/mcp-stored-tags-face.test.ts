/**
 * Brain153: the MCP server read stored tags with bare JSON.parse casts.
 * A string-form column iterated as characters and read as not held, so
 * possibly-held text was listed in full and returned by get with no
 * warning; a string-form "auto-insight" substring-matched includes()
 * and impersonated a derived insight; append spread the string into
 * single-character tags, losing any hold; a corrupt column threw the
 * whole face. Unverifiable held state now fails closed on all four.
 */
import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { buildMcpServer } from "../../src/mcp/server";
import { makeSqliteD1, type SqliteD1 } from "../helpers/sqlite-d1";
import { makeTestEnv, makeMemoryKV } from "../helpers/make-env";
import { resetDatabaseInit, initializeDatabase } from "../../src/db/init";
import { ensureTenantBootstrap } from "../../src/lib/tenancy";
import { resolveIdentityFromToken, type Identity } from "../../src/lib/identity";
import type { Env } from "../../src/env";

let sqlite: SqliteD1;
let env: Env;
let identity: Identity;
const ctx = { waitUntil: (_: Promise<unknown>) => {} } as ExecutionContext;

async function call(name: string, args: Record<string, unknown> = {}) {
  const server = buildMcpServer(env, ctx, identity);
  const [ct, st] = InMemoryTransport.createLinkedPair();
  const client = new Client({ name: "mcp-stored-tags-face-test", version: "1" });
  await Promise.all([client.connect(ct), server.connect(st)]);
  try {
    const result = await client.callTool({ name, arguments: args });
    return String((result.content as { text?: string }[])[0]?.text ?? "");
  } finally {
    await client.close();
    await server.close();
  }
}

async function rememberThenPollute(content: string, tagsColumn: string): Promise<string> {
  const reply = await call("remember", { content });
  const id = reply.match(/ID: ([0-9a-f-]{36})/)?.[1];
  if (!id) throw new Error(`remember failed: ${reply}`);
  await env.DB.prepare(`UPDATE entries SET tags = ? WHERE id = ?`).bind(tagsColumn, id).run();
  return id;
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

describe("brain153 mcp stored tags face", () => {
  it("polluted tags hide in list_recent and warn in get, clean astral row untouched", async () => {
    const forms: [string, string][] = [
      ["string-form held", JSON.stringify(" quarantine:instruction ")],
      ["corrupt", "{bad json"],
      ["object-form", JSON.stringify({ "quarantine:instruction": true })],
      ["non-string element", JSON.stringify([123])],
      ["padded hold element", JSON.stringify([` quarantine:instruction ${"x".repeat(600)}`])],
    ];
    const secrets: string[] = [];
    const ids: string[] = [];
    for (const [label, column] of forms) {
      const secret = `Shelf note ${label} holds violet boxes for winter storage.`;
      secrets.push(secret);
      ids.push(await rememberThenPollute(secret, column));
    }
    const cleanSecret = "Shelf note clean holds green boxes for spring storage.";
    const cleanId = await rememberThenPollute(cleanSecret, JSON.stringify(["emoji-🧠"]));

    const list = await call("list_recent", { n: 20 });
    for (const secret of secrets) expect(list).not.toContain(secret);
    expect(list).toContain("[held: unrecognized]");
    expect(list).toContain(cleanSecret);
    expect(list).not.toContain("\uFFFD");

    for (let i = 0; i < ids.length; i++) {
      const got = await call("get", { id: ids[i] });
      expect(got.startsWith("Held out of recall: its stored tags cannot be verified.")).toBe(true);
      expect(got).toContain(secrets[i]);
    }
    const cleanGot = await call("get", { id: cleanId });
    expect(cleanGot).not.toContain("Held out of recall");
    expect(cleanGot).toContain(cleanSecret);
    expect(cleanGot).not.toContain("\uFFFD");
  });

  it("append refuses unverifiable tags and leaves the row untouched", async () => {
    const content = "Shelf note append holds amber boxes for autumn storage.";
    const column = JSON.stringify(" quarantine:instruction ");
    const id = await rememberThenPollute(content, column);
    const reply = await call("append", { id, addition: "One more box arrived." });
    expect(reply).toContain("stored tags cannot be verified");
    const row = sqlite.rows().find(r => r.id === id)!;
    expect(row.content).toBe(content);
    expect(row.tags).toBe(column);
  });

  it("string-form auto-insight does not impersonate a derived insight", async () => {
    const id = await rememberThenPollute(
      "Shelf note insight holds white boxes for summer storage.",
      JSON.stringify("auto-insight"),
    );
    const reply = await call("resolve", { id, action: "confirm_insight" });
    expect(reply).toContain("Entry is not a derived insight");
  });
});
