/**
 * Embedding outage degrade for remember/capture: when the external
 * embedding endpoint answers HTTP 400, a NEW entry must still land in
 * D1 keyword-only with vector_ids='[]' (vector pending), instead of
 * the whole write being rejected before INSERT. Duplicate /
 * contradiction / neighbour checks are advisory and skip; recall
 * degrades to keyword-only; POST /vectorize-pending / nightly
 * backfill (indexPendingRow) indexes the row once embedding recovers.
 * No substitute embedding model is used.
 */
import { describe, it, expect, vi, afterEach } from "vitest";
import { captureEntry } from "../../src/capture/entry";
import { checkDuplicateAndContradiction } from "../../src/capture/duplicate";
import { recallEntries } from "../../src/recall/search";
import { indexPendingRow } from "../../src/vectorize/pending";
import { DEFAULTS, type Config } from "../../src/config";
import { makeTestEnv, makeTestDb, makeVectorizeMock } from "../helpers/make-env";

const EXTERNAL: Config = {
  ...DEFAULTS,
  EMBEDDING_PROVIDER: "external",
  EMBEDDING_MODEL: "nvidia/nemotron-3.5-embed-8b",
  EMBEDDING_API_BASE: "https://gw.example.test/v1",
  EMBEDDING_DIM: 2,
};

function envWithFetch(fetchImpl: unknown) {
  vi.stubGlobal("fetch", fetchImpl);
  const db = makeTestDb();
  const env = makeTestEnv(db, {
    EMBEDDING_API_KEY: "test-key",
    VECTORIZE: makeVectorizeMock({
      query: vi.fn().mockResolvedValue({ matches: [] }),
      upsert: vi.fn().mockResolvedValue({ mutationId: "m" }),
    }),
  } as never);
  const pending: Promise<unknown>[] = [];
  const ctx = { waitUntil: (p: Promise<unknown>) => { pending.push(p); } } as unknown as ExecutionContext;
  return { env, db, ctx, settle: async () => { await Promise.allSettled(pending); } };
}

const http400 = () => vi.fn().mockResolvedValue(new Response("{}", { status: 400 }));

describe("remember degrade when embedding endpoint returns HTTP 400", () => {
  afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

  it("duplicate check degrades to unique / no contradiction / no neighbours", async () => {
    const { env } = envWithFetch(http400());
    vi.spyOn(console, "error").mockImplementation(() => {});
    const r = await checkDuplicateAndContradiction("help and support article", env, EXTERNAL, "");
    expect(r.duplicate).toEqual({ status: "unique" });
    expect(r.contradiction).toEqual({ detected: false });
    expect(r.mergeAction).toBeNull();
    expect(r.neighbors).toEqual([]);
    expect(r.embeddingUnavailable).toBe(true);
  });

  it("captureEntry stores the new row in D1 with vector_ids='[]' and vectorPending", async () => {
    const { env, db, ctx, settle } = envWithFetch(http400());
    vi.spyOn(console, "error").mockImplementation(() => {});
    const result = await captureEntry(
      "# Help and support\nTraditional articles first, AI handles exceptions.",
      ["support"], "claude", env, ctx, EXTERNAL,
      { workspaceId: "", actorId: "u1" }, undefined, { channel: "mcp" },
    );
    await settle();
    expect(result.status).toBe("stored");
    expect(result.vectorPending).toBe(true);
    const row = (db as any).entries.find((e: any) => e.id === (result as any).id);
    expect(row).toBeTruthy();
    expect(row.content).toContain("Traditional articles first");
    expect(row.vector_ids).toBe("[]");
  });

  it("recall degrades to keyword-only and still finds the pending row", async () => {
    const { env, ctx, settle } = envWithFetch(http400());
    vi.spyOn(console, "error").mockImplementation(() => {});
    const stored = await captureEntry(
      "Zebraquill support handbook: articles first, AI for exceptions.",
      [], "claude", env, ctx, EXTERNAL,
      { workspaceId: "", actorId: "u1" }, undefined, { channel: "mcp" },
    );
    await settle();
    expect(stored.status).toBe("stored");
    const recall = await recallEntries({ query: "zebraquill", topK: 5 }, env, ctx, EXTERNAL);
    expect(recall.semanticUnavailable).toBe(true);
    expect(recall.matches.map(m => m.id)).toContain((stored as any).id);
  });

  it("indexPendingRow backfills the vector once embedding recovers", async () => {
    const { env, db, ctx, settle } = envWithFetch(http400());
    vi.spyOn(console, "error").mockImplementation(() => {});
    const stored = await captureEntry(
      "Pending vector backfill candidate article.",
      [], "claude", env, ctx, EXTERNAL,
      { workspaceId: "", actorId: "u1" }, undefined, { channel: "mcp" },
    );
    await settle();
    const row = (db as any).entries.find((e: any) => e.id === (stored as any).id);
    expect(row.vector_ids).toBe("[]");

    // Embedding recovers: endpoint answers vectors again.
    vi.stubGlobal("fetch", vi.fn().mockImplementation(async (_url: string, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body ?? "{}"));
      const data = (body.input as string[]).map((_: string, i: number) => ({ index: i, embedding: [1, 0, 0] }));
      return new Response(JSON.stringify({ data }), { status: 200, headers: { "Content-Type": "application/json" } });
    }));
    const ok = await indexPendingRow(env, {
      id: row.id, content: row.content, tags: row.tags, source: row.source,
      created_at: row.created_at, workspace_id: row.workspace_id ?? "", actor_id: row.actor_id ?? "",
    }, EXTERNAL);
    expect(ok).toBe(true);
    expect(JSON.parse(row.vector_ids).length).toBeGreaterThan(0);
  });
});
