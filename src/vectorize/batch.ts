import type { Env } from "../env";
import { VECTORIZE_DELETE_MAX_IDS_PER_CALL, VECTORIZE_GET_BY_IDS_BATCH, VECTORIZE_UPSERT_BATCH } from "../constants";
import { hasLoneSurrogate } from "../text/chunk";

/** Vector ids an entry claims as its own: what its row lists, an upload it made, or ids derived for it. */
export interface OwnedVectors { entryId: string; vectorIds: readonly string[] }

export interface DeleteEntryVectorsResult {
  /** False only when opts.maxIds cut the call short; `remaining` is everything not yet checked. */
  done: boolean;
  /** Ids this call did not reach, grouped by the entry that claims them, for a caller to persist and resume. */
  remaining: OwnedVectors[];
}

/**
 * The only way this codebase deletes vectors (T-0089.1.1). A vector is deleted only if its own
 * metadata.parentId names an entry that claims it: entry ids are arbitrary, so a 3.7 id like
 * `x-chunk-0` can be another entry's vector id too, and a name alone never proves ownership. A
 * vector with no parentId (written before that field existed) is deleted only under the claiming
 * entry's own id, the one name that could only ever have been that entry's single vector.
 * Reads in batches of VECTORIZE_GET_BY_IDS_BATCH (Vectorize's getByIds limit); ids already gone are skipped.
 *
 * `opts.maxIds` (FX3 finding 2) caps how many ids one call checks and deletes: a removed member's
 * vectors can run into the tens of thousands, and one getByIds per 20 ids without a cap can exceed
 * the platform's 1,000-subrequest ceiling before a single deleteByIds runs, losing those vectors
 * for good (the D1 rows that named them are already gone by the time this runs). Uncapped callers
 * — every ordinary per-entry delete — are unaffected: `done` is always true and `remaining` empty.
 */
export async function deleteEntryVectors(
  env: Env,
  owned: readonly OwnedVectors[],
  opts: { maxIds?: number } = {},
): Promise<DeleteEntryVectorsResult> {
  const claimants = new Map<string, Set<string>>();
  for (const o of owned) for (const v of o.vectorIds) (claimants.get(v) ?? claimants.set(v, new Set()).get(v)!).add(o.entryId);
  const allIds = [...claimants.keys()];
  if (!allIds.length) return { done: true, remaining: [] };

  const cap = opts.maxIds ?? allIds.length;
  const ids = allIds.slice(0, cap);
  const leftoverIds = new Set(allIds.slice(cap));

  const doomed: string[] = [];
  for (let i = 0; i < ids.length; i += VECTORIZE_GET_BY_IDS_BATCH) {
    const found = await env.VECTORIZE.getByIds(ids.slice(i, i + VECTORIZE_GET_BY_IDS_BATCH));
    for (const v of found) {
      const parentId = (v.metadata as { parentId?: unknown } | undefined)?.parentId;
      const owners = claimants.get(v.id);
      if (!owners) continue;
      if (typeof parentId === "string" ? owners.has(parentId) : owners.has(v.id)) doomed.push(v.id);
    }
  }
  for (let i = 0; i < doomed.length; i += VECTORIZE_UPSERT_BATCH) await env.VECTORIZE.deleteByIds(doomed.slice(i, i + VECTORIZE_UPSERT_BATCH));

  if (!leftoverIds.size) return { done: true, remaining: [] };
  const remaining: OwnedVectors[] = owned
    .map((o) => ({ entryId: o.entryId, vectorIds: o.vectorIds.filter((v) => leftoverIds.has(v)) }))
    .filter((o) => o.vectorIds.length);
  return { done: false, remaining };
}

/** Where a capped deleteEntryVectors call's leftover ids wait for drainPendingVectorDeletes. */
const PENDING_DELETES_KV_KEY = "vectorize:pending-deletes";

/**
 * Brain160: the queued blob was a bare JSON.parse cast. A string-form blob
 * spread into single characters on the next persist (destroying the queue —
 * those vectors are orphaned for good, their D1 rows already gone), an
 * object-form blob read as length-less and stuck the nightly drain forever,
 * and one malformed entry threw inside deleteEntryVectors every night.
 * Rebuild only producer-shaped claims: an array of {entryId, vectorIds[]}
 * with bounded, lone-surrogate-free ids, duplicates merged. Salvaging the
 * valid subset is safe — deleteEntryVectors still ownership-checks every
 * vector before deleting. Returns null only for an oversized blob, which
 * callers must preserve untouched rather than overwrite unread.
 */
const PENDING_DELETES_RAW_MAX_CHARS = 8 * 1024 * 1024;
const PENDING_DELETES_MAX_ENTRIES = 50_000;
const PENDING_DELETES_MAX_IDS = 500_000;
const PENDING_DELETES_ID_MAX_CHARS = 1024;

function validPendingId(v: unknown): v is string {
  return typeof v === "string" && v.length > 0 && v.length <= PENDING_DELETES_ID_MAX_CHARS
    && !hasLoneSurrogate(v) && !/[\u0000-\u001f\u007f]/.test(v);
}

export function parseStoredPendingVectorDeletes(raw: string | null | undefined): OwnedVectors[] | null {
  if (!raw) return [];
  if (raw.length > PENDING_DELETES_RAW_MAX_CHARS) return null;
  let parsed: unknown;
  try { parsed = JSON.parse(raw); } catch { return []; }
  if (!Array.isArray(parsed)) return [];
  const byEntry = new Map<string, Set<string>>();
  let totalIds = 0;
  for (const entry of parsed.slice(0, PENDING_DELETES_MAX_ENTRIES)) {
    if (typeof entry !== "object" || entry === null || Array.isArray(entry)) continue;
    const { entryId, vectorIds } = entry as { entryId?: unknown; vectorIds?: unknown };
    if (!validPendingId(entryId) || !Array.isArray(vectorIds)) continue;
    const set = byEntry.get(entryId) ?? byEntry.set(entryId, new Set()).get(entryId)!;
    for (const id of vectorIds) {
      if (totalIds >= PENDING_DELETES_MAX_IDS) break;
      if (validPendingId(id) && !set.has(id)) { set.add(id); totalIds++; }
    }
  }
  return [...byEntry].filter(([, ids]) => ids.size).map(([entryId, ids]) => ({ entryId, vectorIds: [...ids] }));
}

/**
 * Queues ids a capped deleteEntryVectors call did not reach (FX3 finding 2), merged with
 * anything already queued. Entry ids are unique in D1, so two queued batches can never name
 * the same entry — a plain concatenation is the whole merge.
 */
export async function persistPendingVectorDeletes(env: Env, remaining: readonly OwnedVectors[]): Promise<void> {
  if (!remaining.length) return;
  let stored: OwnedVectors[] | null;
  try {
    stored = parseStoredPendingVectorDeletes(await env.OAUTH_KV.get(PENDING_DELETES_KV_KEY));
  } catch (e) {
    // Never overwrite a queue we could not read: the stored batch's rows are
    // already gone, so clobbering it orphans those vectors permanently.
    console.error("Reading queued vector deletes failed (non-fatal, queue preserved):", e);
    return;
  }
  if (stored === null) {
    console.error("Queued vector deletes blob oversized (non-fatal, queue preserved unread)");
    return;
  }
  await env.OAUTH_KV.put(PENDING_DELETES_KV_KEY, JSON.stringify([...stored, ...remaining]));
}

/** Resumes whatever persistPendingVectorDeletes queued, capped the same way. Call from the nightly loop. */
export async function drainPendingVectorDeletes(env: Env, maxIds: number = VECTORIZE_DELETE_MAX_IDS_PER_CALL): Promise<void> {
  let raw: string | null;
  let stored: OwnedVectors[] | null;
  try {
    raw = await env.OAUTH_KV.get(PENDING_DELETES_KV_KEY);
    stored = parseStoredPendingVectorDeletes(raw);
  } catch (e) {
    console.error("Reading queued vector deletes failed (non-fatal):", e);
    return;
  }
  if (stored === null) return; // oversized: preserve unread, never guess
  if (!stored.length) {
    // A present-but-unverifiable blob holds no salvageable claim; clear it
    // instead of re-reading (and re-failing on) it every night.
    if (raw) await env.OAUTH_KV.delete(PENDING_DELETES_KV_KEY);
    return;
  }
  try {
    const result = await deleteEntryVectors(env, stored, { maxIds });
    if (result.done) await env.OAUTH_KV.delete(PENDING_DELETES_KV_KEY);
    else await env.OAUTH_KV.put(PENDING_DELETES_KV_KEY, JSON.stringify(result.remaining));
  } catch (e) {
    console.error("Draining queued vector deletes failed (non-fatal):", e);
  }
}
