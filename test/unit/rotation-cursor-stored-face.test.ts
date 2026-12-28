import { describe, expect, it } from "vitest";
import { makeSqliteD1 } from "../helpers/sqlite-d1";
import { makeTestEnv } from "../helpers/make-env";
import { D1Mock } from "../helpers/d1-mock";
import { initializeDatabase, resetDatabaseInit } from "../../src/db/init";
import type { Env } from "../../src/env";
import { nextWorkspace } from "../../src/runtime/rotation";

async function makeEnv() {
  const d1 = makeSqliteD1();
  const env = makeTestEnv(d1.db as unknown as D1Mock);
  resetDatabaseInit();
  await initializeDatabase(env);
  return env;
}
async function seed(env: Env, id: string, ws: unknown) {
  await env.DB.prepare(
    `INSERT INTO entries (id, content, tags, source, created_at, workspace_id) VALUES (?, 'x', '[]', 'api', ?, ?)`,
  ).bind(id, Date.now(), ws).run();
}

describe("brain177 rotation cursor stored face", () => {
  it("planted oversized/non-text ring values never take a turn; clean astral id does", async () => {
    const env = await makeEnv();
    await seed(env, "a", "ws-a");
    await seed(env, "big", "z".repeat(500));
    await env.DB.prepare(`INSERT INTO entries (id, content, tags, source, created_at, workspace_id) VALUES ('blob','x','[]','api',?, X'FFFE')`).bind(Date.now()).run();
    await seed(env, "astro", "ws-\u{1F600}");
    expect(await nextWorkspace(env)).toBe("ws-a");
    expect(await nextWorkspace(env)).toBe("ws-\u{1F600}");
    expect(await nextWorkspace(env)).toBe("ws-a"); // wrap, planted values skipped
    const row = await env.DB.prepare(`SELECT workspace_id FROM maintenance_cursor WHERE id=1`).first<{ workspace_id: string }>();
    expect(row!.workspace_id).toBe("ws-a");
    expect(row!.workspace_id.includes("\uFFFD")).toBe(false);
  });

  it("unverifiable stored cursor wraps to smallest and rewrites clean", async () => {
    const env = await makeEnv();
    await seed(env, "a", "ws-a");
    await seed(env, "b", "ws-b");
    await env.DB.prepare(`UPDATE maintenance_cursor SET workspace_id=? WHERE id=1`).bind("x".repeat(5000)).run();
    expect(await nextWorkspace(env)).toBe("ws-a");
    const row = await env.DB.prepare(`SELECT workspace_id FROM maintenance_cursor WHERE id=1`).first<{ workspace_id: string }>();
    expect(row!.workspace_id).toBe("ws-a");
    expect(await nextWorkspace(env)).toBe("ws-b");
  });
});
