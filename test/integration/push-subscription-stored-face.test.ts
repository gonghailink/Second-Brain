import { describe, it, expect, vi, afterEach } from "vitest";
import { parseStoredPushSubscription, sendTestNotification } from "../../src/push/send";
import { makeSqliteD1, type SqliteD1 } from "../helpers/sqlite-d1";
import { makeTestEnv, makeMemoryKV } from "../helpers/make-env";
import { initializeDatabase, resetDatabaseInit } from "../../src/db/init";
import type { Env } from "../../src/env";

// RFC 8291 Appendix A's user-agent key: a real 65-byte uncompressed P-256
// point and a real 16-byte auth secret, as a browser subscription stores.
const VALID_P256DH = "BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4";
const VALID_AUTH = "BTBZMqHH6r4Tts7J_aSIgg";
const clean = (endpoint = "https://push.example.com/s1") => ({
  endpoint,
  keys: { p256dh: VALID_P256DH, auth: VALID_AUTH },
});

let sq: SqliteD1 | null = null;
afterEach(() => { sq?.close(); sq = null; resetDatabaseInit(); vi.restoreAllMocks(); });

describe("brain176 push subscription stored face", () => {
  it("keeps a clean producer-shaped subscription, astral endpoint and padded keys included", () => {
    const endpoint = "https://push.example.com/😀";
    expect(parseStoredPushSubscription(JSON.stringify(clean(endpoint)))).toEqual(clean(endpoint));
    const padded = { endpoint, keys: { p256dh: `${VALID_P256DH}=`, auth: `${VALID_AUTH}==` } };
    expect(parseStoredPushSubscription(JSON.stringify(padded))).toEqual(padded);
    expect(JSON.stringify(parseStoredPushSubscription(JSON.stringify(clean(endpoint))))).not.toContain("\uFFFD");
  });

  it("rejects planted shapes instead of whole-parsing or decoding them", () => {
    const planted: unknown[] = [
      null,
      42,
      "not json",
      JSON.stringify("a string"),
      JSON.stringify([clean()]),
      JSON.stringify({ ...clean(), pad: "x".repeat(5000) }),
      JSON.stringify({ ...clean(), extra: 1 }),
      JSON.stringify({ endpoint: clean().endpoint }),
      JSON.stringify({ ...clean(), keys: { ...clean().keys, extra: 1 } }),
      JSON.stringify({ ...clean(), keys: { p256dh: VALID_P256DH } }),
      JSON.stringify(clean("http://push.example.com/s1")),
      JSON.stringify(clean("https://user:pass@push.example.com/s1")),
      JSON.stringify(clean("https://169.254.169.254/latest/meta-data")),
      JSON.stringify(clean(`https://push.example.com/${"a".repeat(2048)}`)),
      JSON.stringify(clean("https://push.example.com/\ud800")),
      JSON.stringify(clean("https://push.example.com/\uFFFD")),
      JSON.stringify({ ...clean(), keys: { p256dh: 42, auth: VALID_AUTH } }),
      JSON.stringify({ ...clean(), keys: { p256dh: "A".repeat(5000), auth: VALID_AUTH } }),
      JSON.stringify({ ...clean(), keys: { p256dh: VALID_P256DH.slice(0, -1), auth: VALID_AUTH } }),
      JSON.stringify({ ...clean(), keys: { p256dh: `C${VALID_P256DH.slice(1)}`, auth: VALID_AUTH } }),
      JSON.stringify({ ...clean(), keys: { p256dh: `${VALID_P256DH.slice(0, -1)}5`, auth: VALID_AUTH } }),
      JSON.stringify({ ...clean(), keys: { p256dh: VALID_P256DH, auth: VALID_AUTH.slice(0, -1) } }),
      JSON.stringify({ ...clean(), keys: { p256dh: VALID_P256DH, auth: `${VALID_AUTH.slice(0, -1)}h` } }),
      JSON.stringify({ ...clean(), keys: { p256dh: VALID_P256DH, auth: "not+base64url!" } }),
    ];
    for (const raw of planted) expect(parseStoredPushSubscription(raw)).toBeNull();
  });

  it("never fetches a planted subscription row, and still sends the clean one", async () => {
    sq = makeSqliteD1();
    resetDatabaseInit();
    const db = {
      prepare: (sql: string) => sq!.db.prepare(sql),
      exec: (sql: string) => sq!.db.exec(sql),
      batch: (stmts: any[]) => sq!.db.batch(stmts),
    };
    await initializeDatabase({ DB: db } as unknown as Env);
    const seed = (id: string, raw: string) => sq!.db.prepare(
      `INSERT INTO push_subscriptions (id, workspace_id, endpoint_hash, subscription_json, content_free, created_at, fail_count)
       VALUES (?, '', ?, ?, 0, ?, 0)`,
    ).bind(id, `hash-${id}`, raw, Date.now()).run();
    seed("ghost", JSON.stringify({ ...clean("https://push.example.com/ghost"), extra: "x".repeat(5000) }));
    seed("bad-key", JSON.stringify({ ...clean("https://push.example.com/bad"), keys: { p256dh: "AA", auth: "AA" } }));
    seed("clean", JSON.stringify(clean("https://push.example.com/clean")));
    const env = makeTestEnv(db as any, { OAUTH_KV: makeMemoryKV() });
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(null, { status: 201 }));

    const result = await sendTestNotification(env, "");

    expect(result.sent).toBe(1);
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(fetchSpy.mock.calls[0][0]).toBe("https://push.example.com/clean");
  });
});
