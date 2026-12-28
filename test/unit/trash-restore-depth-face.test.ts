/**
 * Brain224: trash restore depth face. The 2Mi caps on row_json/edges_json
 * bounded size, not nesting -- a corrupt column could nest thousands deep
 * inside the char budget and hand JSON.parse a depth bomb on every
 * restore attempt, though the producer shapes are flat (row depth 1,
 * edges an array of flat rows, depth 2). Over-deep reads unverifiable:
 * conflict before any DB/embed work, trash row untouched.
 */
import { describe, it, expect } from "vitest";
import { restoreEntry, type TrashedEntryRow } from "../../src/memory/trash";
import { DEFAULTS, type Config } from "../../src/config";
import type { Env } from "../../src/env";

// Fake env whose DB reports a live row, so a restore that passes the
// stored-column gates stops at the live-id conflict. Counting prepare
// calls proves over-deep columns never reach the DB.
function fakeEnv() {
  let prepares = 0;
  const env = {
    DB: {
      prepare: () => {
        prepares++;
        return { bind: () => ({ first: async () => ({ 1: 1 }) }) };
      },
    },
  } as unknown as Env;
  return { env, prepares: () => prepares };
}

const row = (rowJson: string, edgesJson = "[]"): TrashedEntryRow => ({
  id: "entry-1", workspace_id: "ws-1", actor_id: "actor-1",
  content: "hello", row_json: rowJson, edges_json: edgesJson,
  vector_ids: "[]", deleted_at: 1_798_423_200_000,
  reason: "forget", nonce: "nonce-1",
});
const change = { actorId: "actor-1", channel: "rest" as const };
const cfg = DEFAULTS as unknown as Readonly<Config>;

describe("trash restore depth face", () => {
  it("producer shape passes the gates, brackets/escapes inside strings intact", async () => {
    const { env, prepares } = fakeEnv();
    const good = JSON.stringify({
      id: "entry-1", content: '[[[[{"x":"🧠 \\" ]]]]',
      tags: '["standing:active"]', source: "api",
    });
    const edges = JSON.stringify([{ from_id: "entry-1", to_id: "entry-2", kind: "fact" }]);
    expect(await restoreEntry(env, row(good, edges), change, cfg))
      .toEqual({ status: "conflict" }); // live-id conflict, past the gates
    expect(prepares()).toBe(1);
  });

  it("depth bombs in either column conflict with zero DB calls", async () => {
    const bomb = (n: number) => `{"x":${"[".repeat(n)}1${"]".repeat(n)}}`;
    const objBomb = (n: number) => `{"x":${'{"a":'.repeat(n)}1${"}".repeat(n)}}`;
    for (const bad of [bomb(5000), objBomb(100)]) {
      const { env, prepares } = fakeEnv();
      expect(await restoreEntry(env, row(bad), change, cfg))
        .toEqual({ status: "conflict" });
      expect(prepares()).toBe(0);
    }
    const { env, prepares } = fakeEnv();
    const deepEdges = `${"[".repeat(5000)}1${"]".repeat(5000)}`;
    expect(await restoreEntry(env, row('{"id":"entry-1"}', deepEdges), change, cfg))
      .toEqual({ status: "conflict" });
    expect(prepares()).toBe(0);
  });

  it("at-cap depth 8 passes the scan, 9 conflicts before the DB", async () => {
    const nested = (n: number) =>
      `{"x":${"[".repeat(n - 1)}1${"]".repeat(n - 1)}}`;
    const atCap = fakeEnv();
    expect(await restoreEntry(atCap.env, row(nested(8)), change, cfg))
      .toEqual({ status: "conflict" }); // live-id conflict, past the gates
    expect(atCap.prepares()).toBe(1);
    const overCap = fakeEnv();
    expect(await restoreEntry(overCap.env, row(nested(9)), change, cfg))
      .toEqual({ status: "conflict" });
    expect(overCap.prepares()).toBe(0);
  });
});
