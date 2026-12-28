import { afterEach, describe, expect, it } from "vitest";
import { makeTrashEnv, type TrashEnv } from "../helpers/trash-env";
import {
  indexPendingRow, runNightlyVectorizePending, storedTagsForEmbed, type PendingRow,
} from "../../src/vectorize/pending";
import { runBatch } from "../../src/migration/embedding";
import { DEFAULTS } from "../../src/config";

// Brain152: the re-embed faces (admin/nightly vectorize-pending and the
// embedding migration) bare-parsed the stored tags column. INDEXABLE_SQL
// only excludes the exact `"quarantine:<reason>"` substring, so a
// string-form column parsed to a bare string, heldReason iterated its
// characters, and possibly-held content was embedded as not held. A
// hold tag padded past the shared parser's 512-char element filter
// would likewise have been dropped and read as not held. Unverifiable
// stored tags now refuse the embed on every face; clean rows index
// exactly as before.

let t: TrashEnv;
afterEach(() => t?.close());

const OLD = Date.now() - 60 * 60_000;
const upserts = () => (t.env.VECTORIZE.upsert as any).mock.calls.length as number;
const vectorIds = async (id: string) =>
  JSON.parse((await t.one<{ vector_ids: string }>(`SELECT vector_ids FROM entries WHERE id = ?`, id))!.vector_ids) as string[];
const pendingRow = async (id: string) =>
  (await t.one<PendingRow>(
    `SELECT id, content, tags, source, created_at, workspace_id, actor_id FROM entries WHERE id = ?`, id))!;

describe("storedTagsForEmbed producer shape", () => {
  it("accepts only a bounded array of bounded clean strings", () => {
    expect(storedTagsForEmbed(null)).toEqual([]);
    expect(storedTagsForEmbed(undefined)).toEqual([]);
    expect(storedTagsForEmbed('["work","🧠"]')).toEqual(["work", "🧠"]);
    // String/object/number/corrupt forms are unverifiable, never [].
    expect(storedTagsForEmbed('" quarantine:held "')).toBeNull();
    expect(storedTagsForEmbed('{"quarantine:held":true}')).toBeNull();
    expect(storedTagsForEmbed("42")).toBeNull();
    expect(storedTagsForEmbed("[bad")).toBeNull();
    // One malformed element poisons the whole column: it could be the
    // hold tag (padded past 512, lone surrogate, non-string).
    expect(storedTagsForEmbed(JSON.stringify([`${" ".repeat(600)}quarantine:held`]))).toBeNull();
    expect(storedTagsForEmbed('["\\ud800"]')).toBeNull();
    expect(storedTagsForEmbed('["work",42]')).toBeNull();
    expect(storedTagsForEmbed(JSON.stringify(Array(1025).fill("x")))).toBeNull();
    expect(storedTagsForEmbed(`["${"x".repeat(300 * 1024)}"]`)).toBeNull();
  });
});

describe("re-embed faces refuse unverifiable stored tags", () => {
  it("indexPendingRow embeds nothing for string-form/corrupt tags, clean astral tags index", async () => {
    t = await makeTrashEnv();
    t.seed("str-held", { created_at: OLD, tags: '" quarantine:held "' });
    t.seed("padded-held", { created_at: OLD, tags: JSON.stringify([`${" ".repeat(600)}quarantine:held`]) });
    t.seed("corrupt", { created_at: OLD, tags: "[bad" });
    t.seed("clean", { created_at: OLD, tags: '["work","🧠"]' });

    for (const id of ["str-held", "padded-held", "corrupt"]) {
      await expect(indexPendingRow(t.env, await pendingRow(id), DEFAULTS)).resolves.toBe(false);
      expect(await vectorIds(id)).toEqual([]);
    }
    expect(upserts()).toBe(0);

    await expect(indexPendingRow(t.env, await pendingRow("clean"), DEFAULTS)).resolves.toBe(true);
    expect((await vectorIds("clean")).length).toBeGreaterThan(0);
    expect(upserts()).toBeGreaterThan(0);
  }, 30000);

  it("the nightly pass counts the unverifiable row failed and still indexes the clean one", async () => {
    t = await makeTrashEnv();
    t.seed("str-held", { created_at: OLD, tags: '" quarantine:held "' });
    t.seed("clean", { created_at: OLD + 1, tags: '["work"]' });

    const result = await runNightlyVectorizePending(t.env, DEFAULTS);
    expect(result).toMatchObject({ processed: 1, failed: 1 });
    expect(await vectorIds("str-held")).toEqual([]);
    expect((await vectorIds("clean")).length).toBeGreaterThan(0);
  }, 30000);

  it("the embedding migration fails in front of the cursor instead of embedding string-form held", async () => {
    t = await makeTrashEnv();
    t.seed("str-held", { created_at: OLD, tags: '" quarantine:held "' });

    const result = await runBatch(t.env, DEFAULTS);
    expect(result.processed).toBe(0);
    expect(result.failed).toBe(1);
    expect(await vectorIds("str-held")).toEqual([]);
    expect(upserts()).toBe(0);
  }, 30000);
});
