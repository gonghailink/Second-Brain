// Cockpit UI production backends, batch UI注入五 — next columns after
// batch 四 (9/20): collection + notification + user-data-sovereignty.
// All read-only, scoped to the session user's workspaces via
// memberships; no entry content or event payload ever leaves here.
// Collection catalogue is a read face only — ignition stays commander
// order. Notification has no read-state table yet, so unread counts
// events since a caller timestamp (default 24h) and ack stays 503.
// Sovereignty export is metadata counts of the caller's own workspaces
// only; platform/admin reading others' raw data stays refused by scope.
import type { Env } from "../env";
import type { CockpitSession } from "./cockpit-gate-core";
import type { UiBackends } from "./cockpit-ui-api-core";
import { evaluateCollectionSteady } from "./collection-steady-core";
import { evaluateCollectionCadence, CADENCE_WINDOW_DAYS } from "./collection-cadence-core";
import { evaluateCollectionRhythm } from "./collection-rhythm-acceptance-core";
import { evaluateDataFreshness } from "./data-freshness-core";
import { evaluateDataRhythm, DATA_RHYTHM_WINDOW_DAYS } from "./data-rhythm-core";
import { deriveRenewalReminder } from "./membership-renewal-reminder-core";
import type { AccountRecordEvent } from "./membership-account-record-core";
import {
  planDataPackReclaims,
  dataPackReclaimNotice,
} from "./membership-data-pack-reclaim-core";
import { recordDataPackReclaim } from "./membership-account-record-store";
import { hasLoneSurrogate } from "../text/chunk";

type Ctx = { session: CockpitSession };

function ctxOf(args: unknown[]): Ctx {
  const last = args[args.length - 1] as Ctx | undefined;
  if (!last?.session?.userId) throw new Error("no_session");
  return last;
}

function clampLimit(v: unknown, def: number, max: number): number {
  const n = typeof v === "number" && Number.isFinite(v) ? Math.floor(v) : def;
  return Math.min(Math.max(n, 1), max);
}


const SKEW_MS = 60_000;
function storedId(v: unknown): string | null {
  return typeof v === "string" && v.length > 0 && v.length <= 128 &&
    v.trim() === v && !hasLoneSurrogate(v) ? v : null;
}
function storedCount(v: unknown): number {
  // Aggregate counts are producer-bounded; a polluted 1e308 must not
  // echo or poison totals into Infinity (batch7 storedCount口径).
  return typeof v === "number" && Number.isFinite(v) && v > 0 && v <= 1e12
    ? Math.floor(v) : 0;
}
function storedAt(v: unknown, now: number): number | null {
  return typeof v === "number" && Number.isFinite(v) && v > 0 &&
    v <= now + SKEW_MS ? Math.floor(v) : null;
}
type SourceRow = { source: string; entries: number; latest_at: number | null };
function cleanSourceRows(rows: unknown, now: number): SourceRow[] {
  if (!Array.isArray(rows)) return [];
  const out: SourceRow[] = []; const seen = new Set<string>();
  for (const r of rows as Record<string, unknown>[]) {
    if (out.length >= 10_000) break;
    const source = storedId(r?.source);
    if (!source || seen.has(source)) continue;
    seen.add(source);
    out.push({ source, entries: storedCount(r.entries),
      latest_at: storedAt(r.latest_at, now) });
  }
  return out;
}
function cleanBuckets(rows: unknown, now: number) {
  if (!Array.isArray(rows)) return [];
  const seen = new Set<string>();
  return (rows as Record<string, unknown>[]).flatMap((b) => {
    const source = storedId(b?.source);
    const day = typeof b?.day_idx === "number" && Number.isFinite(b.day_idx)
      ? Math.floor(b.day_idx) : -1;
    const at = day * 86_400_000;
    if (!source || day < 0 || at > now + SKEW_MS || seen.size >= 10_000) return [];
    const key = source + "|" + day;
    if (seen.has(key)) return [];
    seen.add(key);
    return [{ source, day_idx: day, entries: storedCount(b.entries) }];
  });
}
function cadenceOf(cadence: Record<string, unknown>, source: string) {
  return Object.hasOwn(cadence, source) ? cadence[source] : undefined;
}

export function buildCockpitBackendsBatch5(env: Env): UiBackends {
  const db = env.DB;
  // Renewal reminder merged into the notification column: the
  // account ledger derives reminder_due_now, inbox only listed
  // entry_events, so an expiring paid tier never notified its
  // owner. Same ack ledger gives the reminder real read state
  // (deterministic id per expiry). Ledger table absent/broken:
  // no reminder, never an invented one, inbox still serves.
  // Notification ack read state: a future/text-time or oversized
  // planted ack row must not mark today's reminder/notice read
  // (deterministic ids are guessable), nor be json-scanned whole.
  const notificationAckRead = async (userId: string, id: string) => {
    const ack = await db
      .prepare(
        `SELECT 1 AS n FROM admin_events
          WHERE actor_id = ? AND event = 'notification_ack'
            AND created_at > 0 AND created_at <= ?
            AND length(payload) BETWEEN 1 AND 16384
            AND CASE WHEN json_valid(payload)
                           THEN json_extract(payload, '$.ack_event_id') END = ? LIMIT 1`,
      )
      .bind(userId, Date.now() + SKEW_MS, id)
      .first<{ n: number }>();
    return !!ack;
  };
  const renewalReminder = async (userId: string) => {
    try {
      const { results } = await db
        .prepare(
          `SELECT seq, account_id, kind, at, tier, detail_zh, order_ref, expires_at
             FROM membership_account_record_events
            WHERE account_id = ?
              AND typeof(seq) IN ('integer', 'real') AND seq > 0
            ORDER BY seq ASC LIMIT 5000`,
        )
        .bind(userId)
        .all<AccountRecordEvent>();
      const reminder = deriveRenewalReminder(
        results ?? [], userId, new Date().toISOString());
      if (!reminder) return null;
      return { ...reminder, read: await notificationAckRead(userId, reminder.id) };
    } catch {
      return null;
    }
  };
  // Data-pack expiry reclaim (数据包到期回收执法): can_use denied
  // an expired pack but nothing reclaimed it — no revoke row, no
  // account record, no owner notice. Notification read sweeps
  // the owner's own entitlement ledger (same auto-expire-on-read
  // road as my_orders): each latest expired grant gets ONE
  // revoke row (guarded INSERT, deterministic notification_id),
  // one account-ledger switch row, and a notice item whose ack
  // read state rides the same notification_ack ledger. Broken /
  // absent tables: no reclaim, no invented notice, inbox serves.
  const dataPackReclaimNotices = async (userId: string) => {
    try {
      const now = Date.now();
      const { results } = await db
        .prepare(
          `SELECT id, payload, created_at FROM admin_events
            WHERE target_user_id = ?
              AND event = 'membership_entitlement_set'
              AND created_at > 0 AND created_at <= ?
              AND length(payload) BETWEEN 1 AND 16384
              AND CASE WHEN json_valid(payload)
                       THEN json_extract(payload, '$.feature') END
                  LIKE 'data_pack:%'
            ORDER BY created_at ASC, rowid ASC LIMIT 5000`,
        )
        .bind(userId, now + SKEW_MS)
        .all<{ id: string; payload: string; created_at: number }>();
      const rows = results ?? [];
      const parse = (raw: string): Record<string, unknown> => {
        try {
          if (typeof raw !== "string" || raw.length > 16_384) return {};
          const v = JSON.parse(raw) as unknown;
          return v && typeof v === "object" && !Array.isArray(v)
            ? (v as Record<string, unknown>) : {};
        } catch { return {}; }
      };
      const plans = planDataPackReclaims(
        rows.map((r: { payload: string }) => parse(r.payload)), now);
      for (const plan of plans) {
        const payload = {
          feature: plan.feature, action: "revoke", expires_at: null,
          quota: null, source: "data_pack_expired_reclaim",
          pack: plan.pack, order_id: plan.order_id,
          category_id: plan.category_id,
          category_feature: plan.category_feature,
          reclaimed_expires_at: plan.expires_at,
          notification_id: plan.notification_id, price: null,
          sellable: 0,
        };
        await db
          .prepare(
            `INSERT INTO admin_events
               (id, actor_id, target_user_id, workspace_id, event, payload, created_at)
             SELECT ?, 'system', ?, '', 'membership_entitlement_set', ?, ?
              WHERE NOT EXISTS (
                SELECT 1 FROM admin_events
                 WHERE target_user_id = ?
                   AND event = 'membership_entitlement_set'
                   AND created_at > 0 AND created_at <= ?
                   AND length(payload) BETWEEN 1 AND 16384
                   AND CASE WHEN json_valid(payload)
                            THEN json_extract(payload, '$.notification_id') END = ?)`,
          )
          .bind(crypto.randomUUID(), userId, JSON.stringify(payload), now,
            userId, now + SKEW_MS, plan.notification_id)
          .run();
        await recordDataPackReclaim(db, {
          accountId: userId, detailZh: plan.ledger_detail_zh,
          at: new Date(now).toISOString(),
        }).catch(() => null);
        rows.push({
          id: plan.notification_id,
          payload: JSON.stringify(payload), created_at: now,
        });
      }
      const notices = [];
      for (const r of rows) {
        const notice = dataPackReclaimNotice(parse(r.payload), r.created_at);
        if (!notice) continue;
        notices.push({
          ...notice, read: await notificationAckRead(userId, notice.id),
        });
      }
      return notices;
    } catch {
      return [];
    }
  };
  return {
    // Collection catalogue face: real per-source entry counts and
    // freshness inside the session's workspaces. Read-only; collecting
    // (ignition) is never triggered from the UI.
    collection: {
      catalogue: async (...args: unknown[]) => {
        const { session } = ctxOf(args);
        const now = Date.now();
        const { results } = await db
          .prepare(
            // validity: any: per-source counts include expired rows by design
            `SELECT e.source AS source, COUNT(DISTINCT e.id) AS entries,
                    MAX(e.created_at) AS latest_at
               FROM entries e
               JOIN memberships m ON m.workspace_id = e.workspace_id
              WHERE m.user_id = ?
                AND e.created_at > 0 AND e.created_at <= ?
              GROUP BY e.source
              ORDER BY entries DESC`,
          )
          .bind(session.userId, now + SKEW_MS)
          .all<{ source: string; entries: number; latest_at: number }>();
        const sources = cleanSourceRows(results, now);
        return {
          sources,
          source_count: sources.length,
          total_entries: sources.reduce((s, r) => s + r.entries, 0),
          ignition: "commander_order_only",
          scope: "session_workspaces",
        };
      },
      // Steady-run acceptance: same scoped rows, freshness verdict.
      // Read-only, sellable=0, never triggers collection.
      steady_acceptance: async (...args: unknown[]) => {
        const { session } = ctxOf(args);
        const now = Date.now();
        const { results } = await db
          .prepare(
            // validity: any: per-source counts include expired rows by design
            `SELECT e.source AS source, COUNT(DISTINCT e.id) AS entries,
                    MAX(e.created_at) AS latest_at
               FROM entries e
               JOIN memberships m ON m.workspace_id = e.workspace_id
              WHERE m.user_id = ?
                AND e.created_at > 0 AND e.created_at <= ?
              GROUP BY e.source
              ORDER BY entries DESC`,
          )
          .bind(session.userId, now + SKEW_MS)
          .all<{ source: string; entries: number; latest_at: number | null }>();
        return {
          ...evaluateCollectionSteady(cleanSourceRows(results, now), now),
          scope: "session_workspaces",
        };
      },
      // Run-cadence check: distinct active days per source over the
      // window (entry_day_proxy — no collector run-log table exists,
      // labelled as such). Sources with no active day in window stay
      // in the verdict as no_data. Read-only, sellable=0.
      run_cadence: async (...args: unknown[]) => {
        const { session } = ctxOf(args);
        const now = Date.now();
        const since = now - CADENCE_WINDOW_DAYS * 86400_000;
        const { results: sourceRows } = await db
          .prepare(
            // validity: any: source list include expired rows by design
            `SELECT DISTINCT e.source AS source
               FROM entries e
               JOIN memberships m ON m.workspace_id = e.workspace_id
              WHERE m.user_id = ?
                AND e.created_at > 0 AND e.created_at <= ?
              ORDER BY e.source`,
          )
          .bind(session.userId, now + SKEW_MS)
          .all<{ source: string }>();
        const { results: buckets } = await db
          .prepare(
            // validity: any: cadence buckets include expired rows by design
            `SELECT e.source AS source,
                    CAST(e.created_at / 86400000 AS INTEGER) AS day_idx,
                    COUNT(DISTINCT e.id) AS entries
               FROM entries e
               JOIN memberships m ON m.workspace_id = e.workspace_id
              WHERE m.user_id = ? AND e.created_at >= ? AND e.created_at <= ?
              GROUP BY e.source, day_idx`,
          )
          .bind(session.userId, since, now + SKEW_MS)
          .all<{ source: string; day_idx: number; entries: number }>();
        const cleanSources = cleanSourceRows(sourceRows, now);
        const bySource = new Map<string, number[]>(
          cleanSources.map((r) => [r.source, []]),
        );
        for (const b of cleanBuckets(buckets, now)) {
          const list = bySource.get(b.source);
          if (list) list.push(b.day_idx * 86400_000);
        }
        return {
          ...evaluateCollectionCadence(
            [...bySource.entries()].map(([source, active_at]) => ({
              source,
              active_at,
            })),
            now,
          ),
          scope: "session_workspaces",
        };
      },
      // Rhythm acceptance: freshness + cadence merged per source,
      // mismatches named. Same scoped rows + day buckets, read-only,
      // sellable=0, never triggers collection.
      rhythm_acceptance: async (...args: unknown[]) => {
        const { session } = ctxOf(args);
        const now = Date.now();
        const since = now - CADENCE_WINDOW_DAYS * 86400_000;
        const { results: sourceRows } = await db
          .prepare(
            // validity: any: per-source counts include expired rows by design
            `SELECT e.source AS source, COUNT(DISTINCT e.id) AS entries,
                    MAX(e.created_at) AS latest_at
               FROM entries e
               JOIN memberships m ON m.workspace_id = e.workspace_id
              WHERE m.user_id = ?
                AND e.created_at > 0 AND e.created_at <= ?
              GROUP BY e.source
              ORDER BY e.source`,
          )
          .bind(session.userId, now + SKEW_MS)
          .all<{ source: string; entries: number; latest_at: number | null }>();
        const { results: buckets } = await db
          .prepare(
            // validity: any: cadence buckets include expired rows by design
            `SELECT e.source AS source,
                    CAST(e.created_at / 86400000 AS INTEGER) AS day_idx,
                    COUNT(DISTINCT e.id) AS entries
               FROM entries e
               JOIN memberships m ON m.workspace_id = e.workspace_id
              WHERE m.user_id = ? AND e.created_at >= ? AND e.created_at <= ?
              GROUP BY e.source, day_idx`,
          )
          .bind(session.userId, since, now + SKEW_MS)
          .all<{ source: string; day_idx: number; entries: number }>();
        const cleanSources = cleanSourceRows(sourceRows, now);
        const bySource = new Map<string, number[]>(
          cleanSources.map((r) => [r.source, []]),
        );
        for (const b of cleanBuckets(buckets, now)) {
          const list = bySource.get(b.source);
          if (list) list.push(b.day_idx * 86400_000);
        }
        return {
          ...evaluateCollectionRhythm(
            cleanSources.map((r) => ({
              source: r.source,
              entries: r.entries,
              latest_at: r.latest_at,
              active_at: bySource.get(r.source) ?? [],
            })),
            now,
          ),
          scope: "session_workspaces",
        };
      },
      // Freshness check per-source cadence: caller may pass a
      // {source: expected_interval_days} map; sources without one
      // default to daily and are named in cadence_defaulted (never
      // silently assumed). Read-only, sellable=0.
      freshness_check: async (...args: unknown[]) => {
        const { session } = ctxOf(args);
        const cadence = (args[0] ?? {}) as Record<string, unknown>;
        if (typeof cadence !== "object" || Array.isArray(cadence))
          throw new Error("bad_data_freshness_input");
        const now = Date.now();
        const { results } = await db
          .prepare(
            // validity: any: per-source counts include expired rows by design
            `SELECT e.source AS source, COUNT(DISTINCT e.id) AS entries,
                    MAX(e.created_at) AS latest_at
               FROM entries e
               JOIN memberships m ON m.workspace_id = e.workspace_id
              WHERE m.user_id = ?
                AND e.created_at > 0 AND e.created_at <= ?
              GROUP BY e.source
              ORDER BY e.source`,
          )
          .bind(session.userId, now + SKEW_MS)
          .all<{ source: string; entries: number; latest_at: number | null }>();
        const defaulted: string[] = [];
        const rows = cleanSourceRows(results, now).map((r) => {
          const v = cadenceOf(cadence, r.source);
          if (v === undefined) defaulted.push(r.source);
          return {
            source: r.source, entries: r.entries, latest_at: r.latest_at,
            expected_interval_days: (v === undefined ? 1 : v) as number,
          };
        });
        return {
          ...evaluateDataFreshness(rows, now),
          basis: "caller_cadence_or_daily_default",
          cadence_defaulted: defaulted,
          scope: "session_workspaces",
        };
      },
      // Data rhythm check per-source interval: freshness AND rhythm
      // judged by each source's own expected interval (caller map,
      // daily default named in cadence_defaulted). Day buckets over
      // the rhythm window, entry_day_proxy. Read-only, sellable=0.
      data_rhythm: async (...args: unknown[]) => {
        const { session } = ctxOf(args);
        const cadence = (args[0] ?? {}) as Record<string, unknown>;
        if (typeof cadence !== "object" || Array.isArray(cadence))
          throw new Error("bad_data_rhythm_input");
        const now = Date.now();
        const since = now - DATA_RHYTHM_WINDOW_DAYS * 86400_000;
        const { results: sourceRows } = await db
          .prepare(
            // validity: any: per-source counts include expired rows by design
            `SELECT e.source AS source, COUNT(DISTINCT e.id) AS entries,
                    MAX(e.created_at) AS latest_at
               FROM entries e
               JOIN memberships m ON m.workspace_id = e.workspace_id
              WHERE m.user_id = ?
                AND e.created_at > 0 AND e.created_at <= ?
              GROUP BY e.source
              ORDER BY e.source`,
          )
          .bind(session.userId, now + SKEW_MS)
          .all<{ source: string; entries: number; latest_at: number | null }>();
        const { results: buckets } = await db
          .prepare(
            // validity: any: cadence buckets include expired rows by design
            `SELECT e.source AS source,
                    CAST(e.created_at / 86400000 AS INTEGER) AS day_idx,
                    COUNT(DISTINCT e.id) AS entries
               FROM entries e
               JOIN memberships m ON m.workspace_id = e.workspace_id
              WHERE m.user_id = ? AND e.created_at >= ? AND e.created_at <= ?
              GROUP BY e.source, day_idx`,
          )
          .bind(session.userId, since, now + SKEW_MS)
          .all<{ source: string; day_idx: number; entries: number }>();
        const cleanSources = cleanSourceRows(sourceRows, now);
        const bySource = new Map<string, number[]>(
          cleanSources.map((r) => [r.source, []]),
        );
        for (const b of cleanBuckets(buckets, now)) {
          const list = bySource.get(b.source);
          if (list) list.push(b.day_idx * 86400_000);
        }
        const defaulted: string[] = [];
        const rows = cleanSources.map((r) => {
          const v = cadenceOf(cadence, r.source);
          if (v === undefined) defaulted.push(r.source);
          return {
            source: r.source, entries: r.entries, latest_at: r.latest_at,
            active_at: bySource.get(r.source) ?? [],
            expected_interval_days: (v === undefined ? 1 : v) as number,
          };
        });
        return {
          ...evaluateDataRhythm(rows, now),
          cadence_defaulted: defaulted,
          scope: "session_workspaces",
        };
      },
    },
    // Notification inbox face: recent entry_events by other actors in
    // the session's workspaces, metadata only (entry payload never
    // selected). Read state is real: batch11 ack writes an insert-only
    // notification_ack ledger row; inbox/unread now read it back
    // (own acks only), so acked events leave the unread count.
    notification: {
      list_inbox: async (...args: unknown[]) => {
        const { session } = ctxOf(args);
        const limit = clampLimit(args[0], 50, 200);
        const now = Date.now();
        const { results } = await db
          .prepare(
            `SELECT ev.id AS id, ev.entry_id AS entry_id,
                    ev.actor_id AS actor_id, ev.event AS event,
                    ev.created_at AS created_at,
                    EXISTS (SELECT 1 FROM admin_events ack
                             WHERE ack.actor_id = ?
                               AND ack.event = 'notification_ack'
                               AND ack.created_at > 0 AND ack.created_at <= ?
                               AND length(ack.payload) BETWEEN 1 AND 16384
                               AND CASE WHEN json_valid(ack.payload)
                                        THEN json_extract(ack.payload, '$.ack_event_id') END = ev.id
                           ) AS read_flag
               FROM entry_events ev
               JOIN entries e ON e.id = ev.entry_id
               JOIN memberships m ON m.workspace_id = e.workspace_id
              WHERE m.user_id = ? AND ev.actor_id != ?
                AND ev.created_at > 0 AND ev.created_at <= ?
              ORDER BY ev.created_at DESC
              LIMIT ?`,
          )
          .bind(session.userId, now + SKEW_MS, session.userId, session.userId, now + SKEW_MS, limit)
          .all<{
            id: string;
            entry_id: string;
            actor_id: string;
            event: string;
            created_at: number;
            read_flag: number;
          }>();
        const reminder = await renewalReminder(session.userId);
        const reclaimNotices = await dataPackReclaimNotices(session.userId);
        return {
          inbox: [
            ...(reminder ? [reminder] : []),
            ...reclaimNotices,
            ...(() => {
              const seen = new Set<string>();
              return (Array.isArray(results) ? results : []).flatMap((row) => {
                const id = storedId(row?.id), entry_id = storedId(row?.entry_id);
                const actor_id = storedId(row?.actor_id), event = storedId(row?.event);
                const created_at = storedAt(row?.created_at, now);
                if (!id || !entry_id || !actor_id || !event ||
                    created_at === null || seen.has(id)) return [];
                seen.add(id);
                return [{ id, entry_id, actor_id, event, created_at,
                          read: row.read_flag === 1 }];
              });
            })(),
          ],
          limit,
          read_state: "ack_ledger",
          scope: "session_workspaces",
        };
      },
      unread: async (...args: unknown[]) => {
        const { session } = ctxOf(args);
        const nowMs = Date.now();
        const since =
          typeof args[0] === "number" && Number.isFinite(args[0])
            ? Math.min(Math.max(Math.floor(args[0]), 0), nowMs)
            : nowMs - 86_400_000;
        const row = await db
          .prepare(
            `SELECT COUNT(DISTINCT ev.id) AS n
               FROM entry_events ev
               JOIN entries e ON e.id = ev.entry_id
               JOIN memberships m ON m.workspace_id = e.workspace_id
              WHERE m.user_id = ? AND ev.actor_id != ?
                AND ev.created_at >= ? AND ev.created_at <= ?
                AND NOT EXISTS (SELECT 1 FROM admin_events ack
                                 WHERE ack.actor_id = ?
                                   AND ack.event = 'notification_ack'
                                   AND ack.created_at > 0 AND ack.created_at <= ?
                                   AND length(ack.payload) BETWEEN 1 AND 16384
                                   AND CASE WHEN json_valid(ack.payload)
                                            THEN json_extract(ack.payload, '$.ack_event_id') END = ev.id
                               )`,
          )
          .bind(session.userId, session.userId, since, nowMs + SKEW_MS, session.userId, nowMs + SKEW_MS)
          .first<{ n: number }>();
        const reminder = await renewalReminder(session.userId);
        const reclaimNotices = await dataPackReclaimNotices(session.userId);
        return {
          unread: storedCount(row?.n) + (reminder && !reminder.read ? 1 : 0)
            + reclaimNotices.filter((n) => !n.read).length,
          since,
          read_state: "ack_ledger",
          scope: "session_workspaces",
        };
      },
    },
    // Sovereignty export face: metadata counts of the caller's own
    // workspaces only. No raw content, no other user's data — the
    // membership scope is the refusal (admin included, same path).
    "user-data-sovereignty": {
      export: async (...args: unknown[]) => {
        const { session } = ctxOf(args);
        const now = Date.now();
        const { results } = await db
          .prepare(
            // validity: any: per-source counts include expired rows by design
            `SELECT e.workspace_id AS workspace_id, e.source AS source,
                    COUNT(DISTINCT e.id) AS entries, MAX(e.created_at) AS latest_at
               FROM entries e
               JOIN memberships m ON m.workspace_id = e.workspace_id
              WHERE m.user_id = ?
                AND e.created_at > 0 AND e.created_at <= ?
              GROUP BY e.workspace_id, e.source
              ORDER BY e.workspace_id, entries DESC`,
          )
          .bind(session.userId, now + SKEW_MS)
          .all<{
            workspace_id: string;
            source: string;
            entries: number;
            latest_at: number;
          }>();
        const seenGroups = new Set<string>();
        const groups = (Array.isArray(results) ? results : []).flatMap((r) => {
          const workspace_id = storedId(r?.workspace_id);
          const source = storedId(r?.source);
          if (!workspace_id || !source || seenGroups.size >= 10_000) return [];
          const key = workspace_id + "|" + source;
          if (seenGroups.has(key)) return [];
          seenGroups.add(key);
          return [{ workspace_id, source,
            entries: storedCount(r.entries),
            latest_at: storedAt(r.latest_at, now) }];
        });
        return {
          owner: session.userId,
          groups,
          total_entries: groups.reduce((s, r) => s + r.entries, 0),
          raw_content_included: false,
          admin_can_read_others_raw: false,
          scope: "session_workspaces",
        };
      },
    },
  };
}
