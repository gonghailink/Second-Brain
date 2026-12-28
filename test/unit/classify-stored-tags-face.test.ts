import { describe, it, expect, vi } from "vitest";
import { scheduleClassifyAndTag } from "../../src/capture/classify";
import { makeTestDb, makeTestEnv } from "../helpers/make-env";

// Body133: applyClassification used to bare-JSON.parse-cast the stored tags
// column — a corrupt column threw and lost the kind/canonical write, a
// string-form column impersonated the tag array (withKind spread its
// characters into one-char tags), and lone-surrogate elements were
// rewritten back verbatim. Unverifiable tags now skip the tag write;
// importance still lands.
function makeSseStream(response: string) {
  return new ReadableStream({
    start(c) {
      c.enqueue(new TextEncoder().encode(`data: {"response":${JSON.stringify(response)}}\n\n`));
      c.enqueue(new TextEncoder().encode("data: [DONE]\n\n"));
      c.close();
    },
  });
}

async function runClassify(tags: string) {
  const db = makeTestDb();
  const env = makeTestEnv(db, {
    AI: {
      run: vi.fn().mockImplementation(async () =>
        makeSseStream('{"importance":5,"canonical":true,"kind":"semantic"}')),
    } as unknown as Ai,
  });
  await env.DB.prepare(
    `INSERT INTO entries (id, content, tags, source, created_at, vector_ids) VALUES (?, ?, ?, ?, ?, ?)`,
  ).bind("e1", "a durable fact", tags, "api", 1, "[]").run();
  let pending: Promise<unknown> | undefined;
  const ctx = { waitUntil: (p: Promise<unknown>) => { pending = p; } } as unknown as ExecutionContext;
  scheduleClassifyAndTag("e1", "a durable fact", env, ctx);
  await pending;
  return env.DB.prepare(`SELECT tags, importance_score FROM entries WHERE id = ?`).bind("e1").first() as Promise<any>;
}

describe("classify stored tags face (Body133)", () => {
  it("corrupt / string-form / object-form tags skip the tag write, importance lands", async () => {
    for (const bad of ["not json{", '"work"', '{"a":1}', "42", "null"]) {
      const row = await runClassify(bad);
      expect(row.tags).toBe(bad);
      expect(row.importance_score).toBe(5);
    }
  });

  it("clean tags gain kind + canonical, whole astral tag preserved", async () => {
    const row = await runClassify(JSON.stringify(["work", "emoji:😀"]));
    const tags = JSON.parse(row.tags);
    expect(tags).toContain("work");
    expect(tags).toContain("emoji:😀");
    expect(tags).toContain("kind:semantic");
    expect(tags).toContain("status:canonical");
  });

  it("lone-surrogate element dropped on rewrite, no U+FFFD", async () => {
    const row = await runClassify('["work","bad\\ud800tag"]');
    expect(row.tags).not.toContain("\uFFFD");
    const tags = JSON.parse(row.tags);
    expect(tags).toContain("work");
    expect(tags).toContain("kind:semantic");
    expect(tags.some((t: string) => t.includes("bad"))).toBe(false);
  });
});
