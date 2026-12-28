/**
 * Long notes are stored as several vectors that share a `parentId`, so a query
 * for "the five nearest memories" that asks Vectorize for topK 5 can be filled
 * by five chunks of one note. Callers that want distinct memories ask for a
 * wider window and collapse it here.
 */
import { WRITE_PATH_TOPK } from "../constants";
import { vectorSortKey } from "./ids";
import { hasLoneSurrogate } from "../text/chunk";

export { WRITE_PATH_TOPK };

interface Scored { id: string; score: number; metadata?: unknown }

// Brain172: parentId was a bare cast at every read face (here, duplicate,
// traverse, insight accrual) — a planted non-string/empty/overlong/
// lone-surrogate parentId flowed into Map keys, D1 IN (...) binds (an object
// bind throws the whole capture) and verdict ids. The producer stamps the
// entry id (<=128 chars, clean); anything else is unverifiable and falls
// back to the match's own id, which hydrates nothing rather than guessing a
// parent. A match whose own id is also unusable, or whose score is not
// finite, is dropped whole.
const cleanId = (v: unknown): string | null =>
  typeof v === "string" && v.length >= 1 && v.length <= 128 && !hasLoneSurrogate(v) && !/[\u0000-\u001f\u007f\ufffd]/.test(v) ? v : null;

export function vectorParentId(m: Scored): string | null {
  const meta = m.metadata;
  const pid = meta && typeof meta === "object" ? cleanId((meta as { parentId?: unknown }).parentId) : null;
  return pid ?? cleanId(m.id);
}

const parentOf = (m: Scored): string | null => vectorParentId(m);

/** The best-scoring match of each distinct parent, best first, at most `limit` of them. */
export function nearestParents<T extends Scored>(matches: readonly T[], limit = 5): T[] {
  const best = new Map<string, T>();
  for (const m of matches) {
    if (typeof m.score !== "number" || !Number.isFinite(m.score)) continue;
    const pid = parentOf(m);
    if (pid === null) continue;
    const cur = best.get(pid);
    if (!cur || m.score > cur.score) best.set(pid, m);
  }
  return [...best.values()].sort((a, b) => b.score - a.score || vectorSortKey(a.id).localeCompare(vectorSortKey(b.id))).slice(0, limit);
}
