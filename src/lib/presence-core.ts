// Cockpit presence true-signal core (驾驶舱双头像声波真信号面).
// Source of truth: entry_events rows (actor + event + created_at) in
// the session's workspaces — metadata only, payload/content never
// selected. A seat counts working only on a fresh (<=15 min, same
// stale gate as public/js/cockpit-avatars.js) latest event naming
// the activity; stale/unknown/malformed rows emit NO signal, so the
// avatar stays honestly pending instead of faking 努力工作中.
// Production is 2-min polling, not realtime — said out loud.
export const PRESENCE_SOURCE = "entry_events";
export const PRESENCE_STALE_MS = 15 * 60 * 1000;

// Team seats (same ids as src/routes/announce.ts member names).
export const PRESENCE_SEATS = [
  { seat: "deeprhys", user_id: "usr-db02a2a6" },
  { seat: "liudi", user_id: "usr-42df8d4a" },
] as const;

export interface PresenceEventRow {
  actor_id: string;
  event: string;
  created_at: number;
}

export interface PresenceSignal {
  seat: string;
  state: "working";
  activity: string;
  updated_at: string;
  source: string;
}

export function buildPresenceSignals(
  rows: readonly PresenceEventRow[],
  nowMs: number = Date.now(),
): {
  signals: PresenceSignal[];
  seats: { seat: string; state: "working" | "pending" }[];
  realtime: false;
  poll_interval: string;
  source: string;
  price: null;
} {
  const latest = new Map<string, PresenceEventRow>();
  for (const row of rows ?? []) {
    if (!row || typeof row.actor_id !== "string") continue;
    if (typeof row.event !== "string" || !row.event.trim()) continue;
    if (!Number.isFinite(row.created_at)) continue;
    const prev = latest.get(row.actor_id);
    if (!prev || row.created_at > prev.created_at) latest.set(row.actor_id, row);
  }
  const signals: PresenceSignal[] = [];
  const seats = PRESENCE_SEATS.map(({ seat, user_id }) => {
    const row = latest.get(user_id);
    const fresh =
      row !== undefined &&
      nowMs - row.created_at <= PRESENCE_STALE_MS &&
      row.created_at - nowMs <= PRESENCE_STALE_MS;
    if (!row || !fresh) return { seat, state: "pending" as const };
    signals.push({
      seat,
      state: "working",
      activity: `最近活动：${row.event.trim().slice(0, 60)}`,
      updated_at: new Date(row.created_at).toISOString(),
      source: PRESENCE_SOURCE,
    });
    return { seat, state: "working" as const };
  });
  return {
    signals,
    seats,
    realtime: false,
    poll_interval: "2min_ledger",
    source: PRESENCE_SOURCE,
    price: null,
  };
}
