import type { Env } from "../env";
import { hasLoneSurrogate } from "../text/chunk";

/**
 * What GET /brief remembers about its own resurface pick, one record per
 * member (keyed on personalWorkspaceId, the same per-identity anchor
 * src/prompt-capsule/cache.ts keys its cache on). Same KV binding and
 * workspace-key style as src/runtime/night-summary.ts.
 *
 * `day` and `shownId` give same-day stability: the pick does not change on a
 * second app open the same day. `recent` is the rolling memory of what was
 * shown, so tomorrow's pick does not repeat this week's; `dismissed` is what
 * the member explicitly said "not this one" to, and never comes back — except
 * at the degenerate end of src/routes/brief.ts's dynamic bound-parameter
 * budget (pickResurface), where a caller whose OWN scope is wide enough (many
 * company workspaces) can leave zero room for exclusions at all. `dismissed`
 * gets first claim on whatever room there is, ahead of `recent`, so that is
 * the last guarantee to give way, not the first.
 */
export interface ResurfaceState {
  day: number;
  shownId: string | null;
  recent: { id: string; day: number }[];
  dismissed: string[];
}

/** How many past picks `recent` remembers, oldest dropped first. */
const RECENT_CAP = 30;
/** How many dismissals `dismissed` remembers, oldest dropped first. */
const DISMISSED_CAP = 60;

const EMPTY_STATE: ResurfaceState = { day: -1, shownId: null, recent: [], dismissed: [] };

export function resurfaceStateKey(workspaceId: string): string {
  return `resurface:${workspaceId}`;
}

const cleanId = (v: unknown): v is string =>
  typeof v === "string" && v.length > 0 && v.length <= 512 && v.trim() === v && !hasLoneSurrogate(v);

/**
 * Brain165: the stored blob was a bare unbounded JSON.parse whose fields
 * were trusted on typeof alone — a planted future `day` (or 1e999) pinned
 * the same-day pick forever, future-dated `recent` rows satisfy
 * `today - day < window` for years so those ids stay excluded, and
 * unbounded recent/dismissed arrays flowed straight into excludedIds'
 * bound-parameter list. Rebuild to producer shape (withShown/withDismissed
 * write day = days-since-epoch, recent capped 30 de-duplicated by id,
 * dismissed capped 60 unique): bounded raw, safe-integer day no further
 * than tomorrow (clock skew), clean bounded ids, caps and de-duplication
 * re-applied keeping the newest. Invalid fields salvage-drop rather than
 * discarding the whole record, so a corrupt `day` cannot resurrect a
 * dismissed id; an invalid day also drops shownId, which only means
 * anything as that day's pick.
 */
export function parseStoredResurfaceState(raw: string | null, now = Date.now()): ResurfaceState {
  const empty = (): ResurfaceState => ({ day: -1, shownId: null, recent: [], dismissed: [] });
  if (!raw || typeof raw !== "string" || raw.length > 64 * 1024) return empty();
  let parsed: unknown;
  try { parsed = JSON.parse(raw); } catch { return empty(); }
  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) return empty();
  const rec = parsed as Record<string, unknown>;
  const today = Math.floor(now / 86400000);
  const validDay = (v: unknown): v is number =>
    Number.isSafeInteger(v) && (v as number) >= 0 && (v as number) <= today + 1;
  const day = rec.day === -1 ? -1 : validDay(rec.day) ? rec.day : -1;
  const shownId = day >= 0 && cleanId(rec.shownId) ? rec.shownId : null;
  const recentById = new Map<string, { id: string; day: number }>();
  if (Array.isArray(rec.recent)) {
    for (const r of rec.recent) {
      if (typeof r !== "object" || r === null || Array.isArray(r)) continue;
      const keys = Object.keys(r);
      if (keys.length !== 2 || !keys.includes("id") || !keys.includes("day")) continue;
      const { id, day: rDay } = r as { id?: unknown; day?: unknown };
      if (!cleanId(id) || !validDay(rDay)) continue;
      recentById.delete(id);
      recentById.set(id, { id, day: rDay });
    }
  }
  const dismissed: string[] = [];
  if (Array.isArray(rec.dismissed)) {
    for (const d of rec.dismissed) {
      if (!cleanId(d)) continue;
      const at = dismissed.indexOf(d);
      if (at >= 0) dismissed.splice(at, 1);
      dismissed.push(d);
    }
  }
  return {
    day,
    shownId,
    recent: [...recentById.values()].slice(-RECENT_CAP),
    dismissed: dismissed.slice(-DISMISSED_CAP),
  };
}

/** Never throws: a read failure is treated as "no state yet", matching night-summary.ts. */
export async function readResurfaceState(env: Env, workspaceId: string): Promise<ResurfaceState> {
  try {
    const raw = await env.OAUTH_KV.get(resurfaceStateKey(workspaceId));
    if (!raw) return { ...EMPTY_STATE };
    return parseStoredResurfaceState(raw);
  } catch (e) {
    console.error(`Resurface state read failed for workspace ${workspaceId} (non-fatal):`, e);
    return { ...EMPTY_STATE };
  }
}

/** Never throws, matching every other nightly/brief KV write in this codebase. */
export async function writeResurfaceState(env: Env, workspaceId: string, state: ResurfaceState): Promise<void> {
  try {
    await env.OAUTH_KV.put(resurfaceStateKey(workspaceId), JSON.stringify(state));
  } catch (e) {
    console.error(`Resurface state write failed for workspace ${workspaceId} (non-fatal):`, e);
  }
}

/** Records today's pick, folding it into `recent` (capped, de-duplicated by id). */
export function withShown(state: ResurfaceState, id: string, day: number): ResurfaceState {
  const recent = [...state.recent.filter(r => r.id !== id), { id, day }].slice(-RECENT_CAP);
  return { ...state, day, shownId: id, recent };
}

/** Records a dismissal, and clears the same-day pick if it was the dismissed one. */
export function withDismissed(state: ResurfaceState, id: string): ResurfaceState {
  const dismissed = state.dismissed.includes(id) ? state.dismissed : [...state.dismissed, id].slice(-DISMISSED_CAP);
  return { ...state, dismissed, shownId: state.shownId === id ? null : state.shownId };
}

/**
 * Ids the next selection must not draw: everything dismissed, plus anything
 * shown within `windowDays` of `today` (both day numbers, see brief.ts's
 * dayNumber). Deduplicated, because the same id can appear via both paths.
 *
 * Dismissed ids come FIRST: they are an explicit "never show this again",
 * which is a stronger promise than the same-month recency guard recent-shown
 * ids provide, so they must be the last thing a bound-parameter truncation
 * drops. The caller (src/routes/brief.ts's pickResurface) caps how many of
 * this whole list actually get bound into a query — D1's parameter limit,
 * against a scope clause whose own size is not fixed — and a fixed-size
 * `recent` (capped at 30 in KV) means dismissed ids used to fall off that cap
 * after roughly three weeks of distinct daily picks even though `dismissed`
 * itself (capped at 60) had plenty of room left. Recently-shown ids fill
 * whatever room is left, most recent first, because among THOSE repeating
 * yesterday's pick is worse than repeating one from three weeks ago.
 */
export function excludedIds(state: ResurfaceState, today: number, windowDays: number): string[] {
  const recentIds = state.recent
    .filter(r => today - r.day < windowDays)
    .sort((a, b) => b.day - a.day)
    .map(r => r.id);
  return [...new Set([...state.dismissed, ...recentIds])];
}
