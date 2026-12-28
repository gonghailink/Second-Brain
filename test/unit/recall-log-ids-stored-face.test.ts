import { afterEach, describe, expect, it } from "vitest";
import { DEFAULTS } from "../../src/config";
import { maybeMarkFollowed, parseStoredRecallIds } from "../../src/recall/log";
import { makeMemoryKV, makeTestEnv } from "../helpers/make-env";
import { makeSqliteD1, type SqliteD1 } from "../helpers/sqlite-d1";
import type { Env } from "../../src/env";

const cfgOn = { ...DEFAULTS, RECALL_LOG: "on" as const };

describe("brain179 recall log ids stored face", () => {
  let sqlite: SqliteD1 | undefined;
  afterEach(() => sqlite?.close());

  function setup() {
    sqlite = makeSqliteD1();
    const env: Env = makeTestEnv(undefined, { DB: sqlite.db as unknown as D1Database, OAUTH_KV: makeMemoryKV() });
    return { env, sqlite };
  }

  async function seedRaw(sqlite: SqliteD1, returned: string, followed: string) {
    await sqlite.db.prepare(
      `INSERT INTO recall_log (id, workspace_id, created_at, channel, query, params, returned_ids, followed_ids) VALUES ('log1', 'ws1', 1000000, 'mcp', 'q', '{}', ?, ?)`,
    ).bind(returned, followed).run();
  }

  async function followedIds(sqlite: SqliteD1): Promise<string> {
    const row = await sqlite.db.prepare(`SELECT followed_ids FROM recall_log WHERE id = 'log1'`).first() as { followed_ids: string };
    return row.followed_ids;
  }

  it("clean producer shape and astral ids pass, duplicates fold", () => {
    expect(parseStoredRecallIds(JSON.stringify(["e1", "e-\u{1F600}", "e1"]))).toEqual(["e1", "e-\u{1F600}"]);
    expect(parseStoredRecallIds("[]")).toEqual([]);
  });

  it("planted shapes read absent", () => {
    const bad = [
      "x".repeat(70000),
      JSON.stringify(Array.from({ length: 1025 }, (_, i) => `e${i}`)),
      JSON.stringify(["e1", 42]),
      JSON.stringify(["e1", "x".repeat(129)]),
      JSON.stringify(["e1", "bad\ud800"]),
      JSON.stringify(["e1", "bad\uFFFD"]),
      JSON.stringify(["e1", ""]),
      JSON.stringify({ e1: true }),
      '"e1"',
      "not json",
      "",
      null,
      42,
    ];
    for (const raw of bad) expect(parseStoredRecallIds(raw)).toBeNull();
  });

  it("planted returned_ids never marks; planted followed_ids rewrites clean", async () => {
    const a = setup();
    await seedRaw(a.sqlite, JSON.stringify(["e1", 42]), "[]");
    await maybeMarkFollowed(a.env, "ws1", "e1", 1_001_000, cfgOn);
    expect(await followedIds(a.sqlite)).toBe("[]");
    a.sqlite.close();

    const b = setup();
    await seedRaw(b.sqlite, JSON.stringify(["e1", "e-\u{1F600}"]), JSON.stringify([{ ghost: true }, "x".repeat(5000)]));
    await maybeMarkFollowed(b.env, "ws1", "e-\u{1F600}", 1_001_000, cfgOn);
    const after = await followedIds(b.sqlite);
    expect(JSON.parse(after)).toEqual(["e-\u{1F600}"]);
    expect(after).not.toContain("\uFFFD");
  });
});
