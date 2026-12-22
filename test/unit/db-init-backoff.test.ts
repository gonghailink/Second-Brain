/**
 * DB-init retry backoff (registry: docs/firewall-registry/README.md).
 *
 * ensureDbReady fires under waitUntil on every request — including
 * unauthenticated ones — until the schema pass succeeds. The pass is
 * single-flight only while in flight: when it fails fast (D1 down,
 * daily cap spent), the memo clears and the very next request pays
 * the whole probe+DDL attempt again, so an unauthenticated flood
 * drives schema-init attempts at reconnect rate against an already
 * failing database. A short per-isolate backoff after a failed
 * attempt bounds that; awaited callers (identity, nightly jobs) call
 * initializeDatabase directly and keep their immediate-retry contract.
 */
import { describe, it, expect, beforeEach } from "vitest";
import { ensureDbReady, setDbReady } from "../../src/runtime/state";
import { resetDatabaseInit } from "../../src/db/init";
import type { Env } from "../../src/env";

function failingEnv(counter: { attempts: number }) {
  const fail = () => { throw new Error("D1_ERROR: Network connection lost."); };
  return {
    DB: {
      exec: async () => { counter.attempts++; fail(); },
      prepare: () => ({
        bind: () => ({
          all: async () => { counter.attempts++; fail(); },
          run: async () => fail(),
          first: async () => fail(),
        }),
      }),
      batch: async () => fail(),
    },
    OAUTH_KV: { get: async () => null, put: async () => {}, delete: async () => {} },
  } as unknown as Env;
}

function ctxCapturing() {
  const pending: Promise<unknown>[] = [];
  const ctx = { waitUntil: (p: Promise<unknown>) => { pending.push(p); } } as unknown as ExecutionContext;
  return { ctx, pending };
}

describe("ensureDbReady failure backoff", () => {
  beforeEach(() => { setDbReady(false); resetDatabaseInit(); });

  it("a failed init attempt is not retried on the very next request", async () => {
    const counter = { attempts: 0 };
    const env = failingEnv(counter);
    const first = ctxCapturing();
    ensureDbReady(first.ctx, env);
    await Promise.allSettled(first.pending);
    const afterFirst = counter.attempts;
    expect(afterFirst).toBeGreaterThan(0);

    const second = ctxCapturing();
    ensureDbReady(second.ctx, env);
    await Promise.allSettled(second.pending);
    // Backoff: no new schema-init attempt inside the window.
    expect(counter.attempts).toBe(afterFirst);
  });
});
