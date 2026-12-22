/**
 * TEAM_MODE "off" refusal brake (registry: docs/firewall-registry/README.md).
 *
 * PATCH /config { TEAM_MODE: "off" } pays a countActiveMembers D1
 * headcount BEFORE the entry-write brake, and the refusal (400 while
 * colleagues remain) returns before the brake is ever checked — so
 * the refusal counts nothing and looping it burns a D1 read per call
 * at reconnect rate, unbounded: the bucket never spends because the
 * refusing branch never reaches it. Every other no-work answer that
 * pays a read ahead of its brake now counts or peeks (integration
 * miss brakes, brake-spent config/parse-read prechecks); this branch
 * was left.
 *
 * The headcount-paying branch counts against the shared entry-write
 * bucket before the D1 read: an honest refusal still gets its 400
 * naming the headcount, a loop is capped at the bucket limit, and
 * once spent the refusal is 429 with zero headcount reads. A
 * successful "off" patch counts once, not twice.
 */
import { describe, it, expect, beforeEach, afterEach } from "vitest";
import worker from "../../src/index";
import { makeSqliteD1, type SqliteD1 } from "../helpers/sqlite-d1";
import { makeTestEnv, makeMemoryKV } from "../helpers/make-env";
import { resetDatabaseInit, initializeDatabase } from "../../src/db/init";
import { ensureTenantBootstrap } from "../../src/lib/tenancy";
import { createMember } from "../../src/lib/team-admin";
import type { Env } from "../../src/env";

const ctx = { waitUntil: (_: Promise<any>) => {} } as ExecutionContext;
const ADMIN = "test-token";

let sqlite: SqliteD1;
let env: Env;
let headcountReads = 0;

function patchConfig(body: Record<string, unknown>, token: string | null = ADMIN): Promise<Response> {
  return worker.fetch(
    new Request("http://localhost/config", {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(body),
    }),
    env,
    ctx,
  );
}

beforeEach(async () => {
  resetDatabaseInit();
  sqlite = makeSqliteD1();
  const rawPrepare = sqlite.db.prepare.bind(sqlite.db);
  (sqlite.db as any).prepare = (sql: string) => {
    if (/COUNT\(\*\) AS n FROM users/.test(sql)) headcountReads++;
    return rawPrepare(sql);
  };
  headcountReads = 0;
  env = makeTestEnv(undefined, {
    DB: sqlite.db as unknown as Env["DB"],
    OAUTH_KV: makeMemoryKV(),
  });
  await initializeDatabase(env);
  await ensureTenantBootstrap(env);
  await createMember(env, { name: "Bob", email: "bob@example.com" });
  headcountReads = 0;
});

afterEach(() => {
  sqlite?.close();
});

describe("TEAM_MODE off refusal counts against the entry-write brake", () => {
  it("looping the refused patch is capped: 400s up to the bucket, then 429 with zero headcount reads", async () => {
    // Unauthenticated burns nothing and never reaches the headcount.
    expect((await patchConfig({ TEAM_MODE: "off" }, null)).status).toBe(401);
    expect(headcountReads).toBe(0);

    // Honest refusal first: 400 naming the headcount, one D1 read.
    const first = await patchConfig({ TEAM_MODE: "off" });
    expect(first.status).toBe(400);
    expect(((await first.json()) as any).error).toContain("2");
    expect(headcountReads).toBe(1);

    // Keep looping: refusals count, so the shared 120/min bucket
    // spends and the answer turns 429 instead of paying a headcount
    // per call forever.
    let refusals = 1;
    let deny: Response | undefined;
    for (let i = 0; i < 200; i++) {
      const res = await patchConfig({ TEAM_MODE: "off" });
      if (res.status === 429) { deny = res; break; }
      expect(res.status).toBe(400);
      refusals++;
    }
    expect(deny).toBeDefined();
    expect(refusals).toBe(120);
    expect(headcountReads).toBe(120);
    expect(deny!.headers.get("cache-control")).toContain("private");
    expect(deny!.headers.get("cache-control")).toContain("no-store");
    expect(deny!.headers.get("retry-after")).toBe("60");
    expect(deny!.headers.get("access-control-allow-origin")).toBeNull();

    // Spent: further refusals pay zero headcount reads.
    headcountReads = 0;
    expect((await patchConfig({ TEAM_MODE: "off" })).status).toBe(429);
    expect(headcountReads).toBe(0);
  }, 120_000);
});
