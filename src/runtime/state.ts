import type { Env } from "../env";
import { initializeDatabase } from "../db/init";

let dbReady = false;

/**
 * Firewall (registry: DB-init retry backoff): ensureDbReady fires on
 * every request — unauthenticated ones included — until the schema
 * pass succeeds, and the pass is single-flight only while in flight.
 * When it fails fast (D1 down, daily cap spent) the memo clears, so
 * without a backoff an unauthenticated flood drives full probe+DDL
 * attempts at reconnect rate against an already failing database.
 * After a failed attempt this isolate waits out the window before
 * the waitUntil path tries again. Awaited callers (identity, nightly
 * jobs) call initializeDatabase directly and keep their
 * immediate-retry contract; this bounds only the background path.
 */
export const DB_INIT_RETRY_BACKOFF_MS = 30_000;
let retryAfter = 0;

export function isDbReady(): boolean {
  return dbReady;
}

export function setDbReady(ready: boolean): void {
  dbReady = ready;
  if (!ready) retryAfter = 0;
}

export function ensureDbReady(ctx: ExecutionContext, env: Env): void {
  if (!dbReady && Date.now() >= retryAfter) {
    ctx.waitUntil(
      initializeDatabase(env)
        .then(() => { dbReady = true; })
        // Leave dbReady false so a later request tries again, but not
        // the very next one — see the backoff note above. Latching
        // ready after a failed init would leave this isolate serving
        // a database whose schema never got applied.
        .catch(() => {
          retryAfter = Date.now() + DB_INIT_RETRY_BACKOFF_MS;
          console.error("Database initialization failed; will retry after backoff");
        }),
    );
  }
}
