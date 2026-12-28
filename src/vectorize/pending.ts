import type { Env } from "../env";
import type { Config } from "../config";
import { CHUNK_MAX_CHARS, CHUNK_OVERLAP_CHARS, MIRRORED_SOURCES } from "../constants";
import { graceMs } from "../lib/ai";
import { MAX_CONTENT_BYTES } from "../lib/content-size";
import { storeEntry, upsertEntryVectors, discardUpload } from "../capture/store";
import { changedRows } from "../memory/trash";
import { INDEXABLE_SQL } from "../capture/lifecycle";
import { parseStoredTagsStrict } from "../quarantine/tags";
import { hasLoneSurrogate } from "../text/chunk";

/**
 * Deferred rows: vector_ids = '[]' past the grace window, not deprecated. POST /vectorize-pending
 * indexes them on demand; the nightly cron indexes a few per night so none waits on a caller.
 */
export const PENDING_WHERE = `vector_ids = '[]' AND created_at < ? AND ${INDEXABLE_SQL}`;

/**
 * Nightly budget (free plan: 1,000 Cloudflare-service subrequests per invocation, 10,000 neurons a
 * day). Up to 10 rows sharing 250 embedded chunks, 100 chunks per AI call. The oldest row always gets
 * the night, all of it if it needs more than 250 chunks, so no row is ever skipped for its size. D1's
 * 2 MB row cap bounds any row to about 3,400 chunks: 34 AI calls and 4 Vectorize upserts.
 * Neurons (bge-small, about 1,840 per M input tokens): a full 250-chunk night is under 100k tokens,
 * about 185 neurons; a 128 KB note is about 40k tokens, about 75 neurons.
 */
export const VECTORIZE_PENDING_NIGHTLY_ROWS = 10;
/** Notes are capped at 128 KB; a deferred row over it can only be a legacy 3.7 note (no cap then, up to
 * D1's 2 MB, about 1,500 chunks and 1,000+ neurons in one night). The nightly pass never touches one:
 * it takes no slot and blocks nothing, and one log line a night points to the admin routes a person runs
 * on purpose (POST /vectorize-pending, POST /migration/reembed), which still index it (budget auditor R11). */
export const VECTORIZE_PENDING_NIGHTLY_MAX_BYTES = MAX_CONTENT_BYTES; // the note cap itself (src/lib/content-size.ts)
export const VECTORIZE_PENDING_NIGHTLY_EMBEDS = 250;

export interface PendingRow {
  id: string; content: string; tags: string; source: string; created_at: number; workspace_id: string; actor_id: string;
}

/**
 * Brain152: the re-embed faces (this file's two, and the embedding
 * migration's) read the stored tags column with a bare JSON.parse cast.
 * INDEXABLE_SQL only excludes the exact `"quarantine:<reason>"`
 * substring, so a string-form column (`'" quarantine:held "'`) sailed
 * past it, parsed to a bare string, and heldReason iterated its
 * characters — read as not held, and possibly-held content was
 * embedded. A corrupt/object/number column threw into the nightly
 * failure count instead. Worse, the shared parseStoredTags filters
 * oversized elements out, so a hold tag padded past 512 chars would
 * be dropped and read as not held. This gate is strict producer
 * shape: bounded raw, a JSON array, and EVERY element a bounded
 * clean string — anything else is unverifiable (null) and the row
 * is never embedded on a guess. A null column keeps the migration's
 * long-standing read as no tags.
 */
export function storedTagsForEmbed(raw: unknown): string[] | null {
  return parseStoredTagsStrict(raw);
}

/** Index one deferred row under its own workspace and author (never the caller's). False when the
 * row's content or workspace changed during the embed: the upload is settled and the row stays pending.
 * False, with nothing embedded, when the stored tags are unverifiable (brain152). */
export async function indexPendingRow(env: Env, row: PendingRow, cfg: Readonly<Config>): Promise<boolean> {
  const tags = storedTagsForEmbed(row.tags);
  if (tags === null) return false;
  const stored = await storeEntry(env, row.id, row.content, tags, row.source, row.created_at, cfg,
    { workspaceId: row.workspace_id, actorId: row.actor_id }, { expectedVectorIds: "[]" });
  return stored.committed !== false;
}

/** An upper bound on the chunks chunkText makes from `len` characters, worst case (a sentence break
 * just past the half-way mark each time, so each chunk advances only CHUNK_MAX_CHARS / 2 - overlap). */
function chunkBound(len: number, source: string): number {
  if (MIRRORED_SOURCES.has(source) || len <= CHUNK_MAX_CHARS) return 1;
  return 2 + Math.ceil((len - CHUNK_MAX_CHARS) / (CHUNK_MAX_CHARS / 2 - CHUNK_OVERLAP_CHARS));
}

/** Consecutive failed nights after which a row is moved behind the other deferred rows. */
export const VECTORIZE_PENDING_FAILURES_BEFORE_DEMOTION = 3;
/** KV: { [entryId]: { n: consecutive failed nights, at: last failure ms } }. Cleared for a row the night
 * it indexes; an entry whose last failure is over 30 days old is dropped, and the key itself carries
 * a 30-day TTL, so counts for rows that were forgotten or fixed some other way cannot pile up. */
const FAILURES_KV_KEY = "vectorize-pending:failures";
const FAILURES_TTL_SECONDS = 30 * 86_400;
type FailureCounts = Record<string, { n: number; at: number }>;

/**
 * Brain171: the failure-count blob was a bare JSON.parse cast with typeof
 * checks only. A planted future `at` (or 1e999, which parses to Infinity)
 * satisfied `at >= cutoff` forever, so the entry never aged out and its row
 * stayed demoted behind the queue permanently; a negative `n` incremented
 * -999, -998, ... and never reached the demotion threshold; an unbounded
 * blob/entry count flowed straight into the demoted-id json_each bind.
 * Rebuild to producer shape (finish() writes {n: positive int, at: now},
 * the pre-TTL shape was a bare count): bounded raw, record only, bounded
 * clean ids, exact {n, at} keys, n a bounded positive integer, at a safe
 * integer inside the TTL window and not past now. Anything else drops that
 * entry only — a lost count delays demotion, it never skips a row.
 */
export function parseStoredPendingFailures(raw: string | null, now: number = Date.now()): FailureCounts {
  const out: FailureCounts = Object.create(null);
  if (raw === null || typeof raw !== "string" || raw.length > 1024 * 1024) return out;
  let parsed: unknown;
  try { parsed = JSON.parse(raw); } catch { return out; }
  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) return out;
  const cutoff = now - FAILURES_TTL_SECONDS * 1000;
  let kept = 0;
  for (const [id, v] of Object.entries(parsed)) {
    if (kept >= 10_000) break;
    if (id.length === 0 || id.length > 128 || hasLoneSurrogate(id) || /[\u0000-\u001f\u007f]/.test(id)) continue;
    // A bare number is the pre-TTL shape: treat it as failing now, so it ages out on schedule.
    let n: unknown;
    let at: unknown;
    if (typeof v === "number") { n = v; at = now; }
    else if (typeof v === "object" && v !== null && !Array.isArray(v)) {
      const keys = Object.keys(v);
      if (keys.length !== 2 || !keys.includes("n") || !keys.includes("at")) continue;
      ({ n, at } = v as { n: unknown; at: unknown });
    } else continue;
    if (!Number.isSafeInteger(n) || (n as number) < 1 || (n as number) > 100_000) continue;
    if (!Number.isSafeInteger(at) || (at as number) < cutoff || (at as number) > now + 60_000) continue;
    out[id] = { n: n as number, at: at as number };
    kept++;
  }
  return out;
}

export interface QueuedPendingRow { id: string; len: number; source: string; created_at: number; demoted: number }

/**
 * Brain195: the nightly queue blob (SQL json_group_array of json_object)
 * was a bare unbounded JSON.parse cast. A corrupt or non-array blob threw
 * at results.sort and killed the whole night; a dirty row's string len
 * made chunkBound NaN so budget planning silently chose everything, and a
 * non-string id flowed into the chosen-id bind. Rebuild to producer shape
 * (LIMIT VECTORIZE_PENDING_NIGHTLY_ROWS rows of {id, len, source,
 * created_at, demoted}): bounded raw, at most that many rows, exact keys,
 * bounded clean id/source, len a bounded non-negative integer (content is
 * byte-capped, so chars cannot pass the cap), created_at a real past
 * millisecond, demoted exactly 0 or 1, no duplicate ids. Anything else
 * reads as an empty queue -- the night does nothing rather than embed on
 * a guess, and the rows stay pending for the next pass.
 */
export function parseStoredPendingQueue(raw: string | null, now: number = Date.now()): QueuedPendingRow[] {
  if (raw === null || typeof raw !== "string" || raw.length > 16_384) return [];
  let parsed: unknown;
  try { parsed = JSON.parse(raw); } catch { return []; }
  if (!Array.isArray(parsed) || parsed.length > VECTORIZE_PENDING_NIGHTLY_ROWS) return [];
  const out: QueuedPendingRow[] = [];
  const seen = new Set<string>();
  for (const row of parsed) {
    if (typeof row !== "object" || row === null || Array.isArray(row)) return [];
    const keys = Object.keys(row);
    if (keys.length !== 5 || !["id", "len", "source", "created_at", "demoted"].every(k => keys.includes(k))) return [];
    const { id, len, source, created_at, demoted } = row as Record<string, unknown>;
    if (typeof id !== "string" || id.length === 0 || id.length > 128 || hasLoneSurrogate(id) || /[\u0000-\u001f\u007f]/.test(id) || seen.has(id)) return [];
    if (!Number.isSafeInteger(len) || (len as number) < 0 || (len as number) > VECTORIZE_PENDING_NIGHTLY_MAX_BYTES) return [];
    if (typeof source !== "string" || source.length > 512 || hasLoneSurrogate(source)) return [];
    if (!Number.isSafeInteger(created_at) || (created_at as number) <= 0 || (created_at as number) > now + 60_000) return [];
    if (demoted !== 0 && demoted !== 1) return [];
    seen.add(id);
    out.push({ id, len: len as number, source, created_at: created_at as number, demoted });
  }
  return out;
}

async function readFailures(env: Env): Promise<FailureCounts> {
  return parseStoredPendingFailures(await env.OAUTH_KV.get(FAILURES_KV_KEY));
}

/**
 * The nightly pass. Plans from lengths alone (no content read yet): the row at the head always
 * goes, then more rows in queue order while they fit the chunk budget; the first that does not fit
 * ends the night and heads the next one, so nothing behind it overtakes it. Queue order is oldest
 * first, except that a row which failed VECTORIZE_PENDING_FAILURES_BEFORE_DEMOTION nights running
 * goes behind the rest (still retried, at the back), so one bad row never blocks the others. Only
 * the chosen rows' content is read. Chunks are embedded 100 per AI call, and the vector_ids writes
 * go in ONE batch. Config and the failure counts are read only when there is work.
 */
export async function runNightlyVectorizePending(
  env: Env, cfg: Readonly<Config> | (() => Promise<Readonly<Config>>),
): Promise<{ processed: number; failed: number }> {
  // One statement, always one row: how many deferred rows are over the cap, and the queue (rows within
  // it, demoted rows last) as a JSON array, re-sorted below so order never rests on aggregate order.
  const readQueue = async (demoted: string[]) => {
    const cutoff = Date.now() - graceMs(env);
    const row = await env.DB.prepare(
      // scope-exempt: deployment-wide maintenance; each row is indexed under its own workspace
      `SELECT (SELECT COUNT(*) FROM entries WHERE ${PENDING_WHERE} AND length(CAST(content AS BLOB)) > ?) AS oversize,
              (SELECT json_group_array(json_object('id', q.id, 'len', q.len, 'source', q.source, 'created_at', q.created_at, 'demoted', q.demoted))
                 FROM (SELECT id, length(content) AS len, source, created_at, (id IN (SELECT value FROM json_each(?))) AS demoted
                         FROM entries WHERE ${PENDING_WHERE} AND length(CAST(content AS BLOB)) <= ?
                        ORDER BY demoted ASC, created_at ASC, id LIMIT ?) q) AS queue`,
    ).bind(cutoff, VECTORIZE_PENDING_NIGHTLY_MAX_BYTES, JSON.stringify(demoted), cutoff, VECTORIZE_PENDING_NIGHTLY_MAX_BYTES, VECTORIZE_PENDING_NIGHTLY_ROWS)
      .first<{ oversize: number; queue: string | null }>();
    const results = parseStoredPendingQueue(row?.queue ?? null);
    results.sort((x, y) => x.demoted - y.demoted || x.created_at - y.created_at || (x.id < y.id ? -1 : x.id > y.id ? 1 : 0));
    return { oversize: row?.oversize ?? 0, results };
  };
  let { results: queue, oversize } = await readQueue([]);
  if (oversize > 0) console.warn(`vectorize-pending: skipped ${oversize} deferred row(s) over the 128 KB note cap (legacy); index them with POST /vectorize-pending or POST /migration/reembed`);
  if (!queue.length) return { processed: 0, failed: 0 };
  const failures = await readFailures(env);
  const demoted = Object.keys(failures).filter(id => failures[id].n >= VECTORIZE_PENDING_FAILURES_BEFORE_DEMOTION);
  if (demoted.length) queue = (await readQueue(demoted)).results;

  const chosen: string[] = [];
  let planned = 0;
  for (const q of queue) {
    const cost = chunkBound(q.len, q.source);
    if (chosen.length > 0 && planned + cost > VECTORIZE_PENDING_NIGHTLY_EMBEDS) break;
    chosen.push(q.id);
    planned += cost;
  }
  const config = typeof cfg === "function" ? await cfg() : cfg;
  const { results: loaded } = await env.DB.prepare(
    // scope-exempt: by-id: the rows this maintenance pass just chose, each indexed under its own workspace
    `SELECT id, content, tags, source, created_at, workspace_id, actor_id FROM entries WHERE id IN (SELECT value FROM json_each(?)) AND ${PENDING_WHERE}`,
  ).bind(JSON.stringify(chosen), Date.now() - graceMs(env)).all<PendingRow>();
  const rows = chosen.map(id => loaded.find(r => r.id === id)).filter((r): r is PendingRow => !!r);

  const failedIds: string[] = [];
  const indexedIds: string[] = [];
  for (const id of chosen) {
    if (demoted.includes(id)) console.warn(`vectorize-pending: ${id} failed ${failures[id].n} nights running; retrying it behind the other deferred rows`);
  }
  // Consecutive failures per row: +1 for a failed embed, cleared once it indexes. A lost commit (the
  // row changed mid-embed) is neither. Written back only when something changed.
  const finish = async (processed: number, failed: number) => {
    let changed = false;
    for (const id of failedIds) {
      failures[id] = { n: (failures[id]?.n ?? 0) + 1, at: Date.now() };
      changed = true;
      if (failures[id].n === VECTORIZE_PENDING_FAILURES_BEFORE_DEMOTION) console.warn(`vectorize-pending: ${id} failed ${failures[id].n} nights running; moving it behind the other deferred rows`);
    }
    for (const id of indexedIds) if (id in failures) { delete failures[id]; changed = true; }
    if (changed) {
      try { await env.OAUTH_KV.put(FAILURES_KV_KEY, JSON.stringify(failures), { expirationTtl: FAILURES_TTL_SECONDS }); } catch (e) { console.error("Saving vectorize-pending failure counts failed (non-fatal):", e); }
    }
    return { processed, failed };
  };

  let failed = 0;
  const upserted: { row: PendingRow; vectorIds: string[] }[] = [];
  for (const row of rows) {
    try {
      // Brain152: unverifiable stored tags fail the night (and demote
      // after three) rather than embed on a guessed not-held.
      const tags = storedTagsForEmbed(row.tags);
      if (tags === null) throw new Error(`pending tags unverifiable for ${row.id}`);
      const stored = await upsertEntryVectors(env, row.id, row.content, tags, row.source, row.created_at, config,
        { workspaceId: row.workspace_id, actorId: row.actor_id }, { batchEmbeds: true });
      upserted.push({ row, vectorIds: stored.vectorIds });
    } catch (e) {
      console.error("Nightly re-embed failed for entry", row.id, e);
      failedIds.push(row.id);
      failed++;
    }
  }
  if (!upserted.length) return finish(0, failed);
  // CAS on the content AND the workspace the vectors were stamped for (round 5), and on the row still
  // being pending (round 6): whoever committed first won, and a loser discards only its own upload.
  // Codex review, T-0102 D4: also gated on INDEXABLE_SQL, checked at commit time -- the same
  // concurrent hold/deprecate-during-embed race store.ts's storeEntry closes, here for the
  // nightly backfill's own vector_ids write.
  const written = await env.DB.batch(upserted.map(({ row, vectorIds }) => env.DB.prepare(
    // versioning: exempt: vector bookkeeping
    `UPDATE entries SET vector_ids = ? WHERE id = ? AND content = ? AND workspace_id = ? AND vector_ids = '[]' AND ${INDEXABLE_SQL}`,
  ).bind(JSON.stringify(vectorIds), row.id, row.content, row.workspace_id)));
  let processed = 0;
  for (let i = 0; i < upserted.length; i++) {
    if (changedRows(written[i]) > 0) { processed++; indexedIds.push(upserted[i].row.id); continue; }
    // Lost the CAS (content edited, row shared or moved, or another writer committed first): this
    // upload's ids are its own, so delete them; a still-pending row retries next night.
    const { row, vectorIds } = upserted[i];
    try {
      await discardUpload(env, row.id, vectorIds);
    } catch (e) {
      console.error("Nightly re-embed settle failed for entry", row.id, e);
    }
  }
  return finish(processed, failed);
}
