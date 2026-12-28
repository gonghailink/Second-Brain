import { describe, it, expect } from "vitest";
import { makeTestEnv, makeTestDb } from "../helpers/make-env";
import { runStalenessPass, STALENESS_AGE_MS } from "../../src/staleness/pass";
import { getVolatility } from "../../src/memory/volatility";
import { STALE_AS_OF } from "../../src/memory/stale";

// Brain173: the staleness pass rewrites the tags column, so its read must be
// the strict producer shape. A planted array (oversized / lone-surrogate /
// >1024 elements) used to be classified and written back whole by the CAS;
// string/object/non-string forms threw into the cursor path. Unverifiable
// now reads cursor-only with the column untouched.
describe("staleness pass stored tags face", () => {
  const old = Date.now() - STALENESS_AGE_MS - 86400000;
  const seedRaw = (db: ReturnType<typeof makeTestDb>, id: string, tags: string) =>
    db.entries.push({
      id, content: "Alice works at Acme Corp", tags,
      source: "api", created_at: old, updated_at: old, vector_ids: "[]",
    } as any);

  it("planted tag columns are never rewritten, only the cursor moves", async () => {
    const db = makeTestDb();
    const planted: Record<string, string> = {
      oversized: JSON.stringify(["x".repeat(600)]),
      surrogate: JSON.stringify(["bad\ud800tag"]),
      many: JSON.stringify(Array.from({ length: 1025 }, (_, i) => `t${i}`)),
      nonstring: JSON.stringify([123, "topic:x"]),
      // string/object/corrupt forms are excluded here only because the
      // D1 mock's candidate filter JSON.parses tags itself and throws;
      // in production SQLite LIKE selects them and strict parse cursors them.
    };
    for (const [id, tags] of Object.entries(planted)) seedRaw(db, id, tags);

    const { flagged } = await runStalenessPass(makeTestEnv(db), {} as ExecutionContext);

    expect(flagged).toBe(0);
    for (const [id, tags] of Object.entries(planted)) {
      const row: any = db.entries.find((e: any) => e.id === id);
      expect(row.tags).toBe(tags);
      expect(row.staleness_checked_at).toBeGreaterThan(0);
    }
  });

  it("clean producer-shape tags (astral intact) still classify and flag", async () => {
    const db = makeTestDb();
    seedRaw(db, "clean", JSON.stringify(["topic:job-\u{1F600}"]));

    const { flagged } = await runStalenessPass(makeTestEnv(db), {} as ExecutionContext);

    const row: any = db.entries.find((e: any) => e.id === "clean");
    const tags = JSON.parse(row.tags);
    expect(tags).toContain("topic:job-\u{1F600}");
    expect(getVolatility(tags)).toBe("state");
    expect(tags).toContain(STALE_AS_OF);
    expect(flagged).toBe(1);
    expect(row.tags).not.toContain("\uFFFD");
  });
});
