import { describe, it, expect, vi, afterEach } from "vitest";
import {
  parseStoredPushCursor, pushDueItemsAllWorkspaces, storedPushRingIds, PUSH_CURSOR_KV_KEY,
} from "../../src/push/send";
import { makeSqliteD1, type SqliteD1 } from "../helpers/sqlite-d1";
import { makeTestEnv, makeMemoryKV } from "../helpers/make-env";
import { initializeDatabase, resetDatabaseInit } from "../../src/db/init";
import type { Config } from "../../src/config";
import type { Env } from "../../src/env";

// RFC 8291 Appendix A's user-agent key, as in push-subscription-stored-face.
const VALID_P256DH = "BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4";
const VALID_AUTH = "BTBZMqHH6r4Tts7J_aSIgg";
const cfg = { TIMEZONE: "UTC" } as Config;

let sq: SqliteD1 | null = null;
afterEach(() => { sq?.close(); sq = null; resetDatabaseInit(); vi.restoreAllMocks(); });

describe("brain182 push ring stored face", () => {
  it("keeps producer-shaped ring ids and cursors, astral and legacy included", () => {
    expect(storedPushRingIds([
      { workspace_id: "" },
      { workspace_id: "ws-😀" },
      { workspace_id: "x".repeat(128) },
    ])).toEqual(["", "ws-😀", "x".repeat(128)]);
    expect(parseStoredPushCursor("")).toBe("");
    expect(parseStoredPushCursor("ws-😀")).toBe("ws-😀");
    expect(JSON.stringify(storedPushRingIds([{ workspace_id: "ws-😀" }]))).not.toContain("�");
  });

  it("drops planted ring ids and cursors instead of giving them a turn", () => {
    expect(storedPushRingIds([
      { workspace_id: "x".repeat(129) },
      { workspace_id: "ws-\ud800" },
      { workspace_id: 42 },
      { workspace_id: null },
      { workspace_id: new Uint8Array([0, 255]) },
    ])).toEqual([]);
    for (const raw of [null, 42, "x".repeat(5000), "ws-\ud800"]) {
      expect(parseStoredPushCursor(raw)).toBeNull();
    }
  });

  it("never sends for a planted workspace row, and rewrites a planted cursor clean", async () => {
    sq = makeSqliteD1();
    resetDatabaseInit();
    const db = {
      prepare: (sql: string) => sq!.db.prepare(sql),
      exec: (sql: string) => sq!.db.exec(sql),
      batch: (stmts: any[]) => sq!.db.batch(stmts),
    };
    await initializeDatabase({ DB: db } as unknown as Env);
    const seedDue = (id: string, workspaceId: string) => {
      sq!.seed({ id, content: id, createdAt: 1, tags: ["task"] });
      sq!.db.prepare("UPDATE entries SET workspace_id = ?, when_at = ?, when_kind = 'due', when_source = 'explicit' WHERE id = ?")
        .bind(workspaceId, Date.now() - 60_000, id).run();
    };
    const seedSub = (id: string, workspaceId: string) => sq!.db.prepare(
      `INSERT INTO push_subscriptions (id, workspace_id, endpoint_hash, subscription_json, content_free, created_at, fail_count)
       VALUES (?, ?, ?, ?, 0, ?, 0)`,
    ).bind(id, workspaceId, `hash-${id}`, JSON.stringify({
      endpoint: `https://push.example.com/${id}`, keys: { p256dh: VALID_P256DH, auth: VALID_AUTH },
    }), Date.now()).run();

    const plantedWs = "p".repeat(200);
    seedDue("due-clean", "ws-clean");
    seedSub("clean", "ws-clean");
    seedDue("due-planted", plantedWs);
    seedSub("planted", plantedWs);
    // A blob-typed workspace_id, as a polluted/legacy row could carry.
    sq.db.prepare(
      `INSERT INTO push_subscriptions (id, workspace_id, endpoint_hash, subscription_json, content_free, created_at, fail_count)
       VALUES ('blob', X'00FF', 'hash-blob', ?, 0, ?, 0)`,
    ).bind(JSON.stringify({
      endpoint: "https://push.example.com/blob", keys: { p256dh: VALID_P256DH, auth: VALID_AUTH },
    }), Date.now()).run();

    const kv = makeMemoryKV();
    await kv.put(PUSH_CURSOR_KV_KEY, "z".repeat(5000));
    const env = makeTestEnv(db as any, { OAUTH_KV: kv });
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(null, { status: 201 }));

    const result = await pushDueItemsAllWorkspaces(env, cfg);

    expect(result.sent).toBe(1);
    expect(fetchSpy.mock.calls.map(([url]) => url)).toEqual(["https://push.example.com/clean"]);
    const cursor = await kv.get(PUSH_CURSOR_KV_KEY);
    expect(cursor).toBe("ws-clean");
  });
});
