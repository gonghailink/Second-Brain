// Cockpit UI production backends, batch UI注入六 (batch7) — next
// columns after the parallel batch6 landed backup/collab-chat at
// 14/20: guanshi + junshi + matrix-social. All read-only and scoped
// to the session user's workspaces via memberships; no entry content
// or event payload leaves here. Guanshi is team-internal screening
// only (helmsman final stays pending); junshi never sells and never
// invents signals; matrix-social switch stays default-off, so only
// its audit face is injected and create/post remain 503.
import type { Env } from "../env";
import type { CockpitSession } from "./cockpit-gate-core";
import type { UiBackends } from "./cockpit-ui-api-core";
import { hasLoneSurrogate, sliceWholeChars } from "../text/chunk";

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
function storedLabel(v: unknown, max = 128): string | null {
  if (typeof v !== "string" || hasLoneSurrogate(v)) return null;
  const t = v.trim();
  return t && t.length <= max ? t : null;
}
function storedAt(v: unknown, now: number): number | null {
  return typeof v === "number" && Number.isFinite(v) && v > 0 &&
    v <= now + SKEW_MS ? Math.floor(v) : null;
}
function storedCount(v: unknown): number {
  // Producer counts come from COUNT(*): a polluted aggregate beyond
  // any real row count reads as 0, never echoes 1e308 into the face.
  return typeof v === "number" && Number.isFinite(v) && v > 0 &&
    v <= 1_000_000_000_000
    ? Math.floor(v) : 0;
}
function cleanQuestion(v: unknown, max: number): string {
  const t = typeof v === "string" ? v.trim() : "";
  return t && !hasLoneSurrogate(t) ? sliceWholeChars(t, max) : "";
}

const JUNSHI_LAYERS = ["personal", "company", "listed", "state"] as const;

type Signal = { source?: unknown; freshness?: unknown; color?: unknown };

export function buildCockpitBackendsBatch7(env: Env): UiBackends {
  const db = env.DB;
  return {
    // Guanshi face: sole team-internal Q&A entry. Keyword evidence
    // retrieval over the session's workspaces (embedding DEGRADED,
    // honestly labelled); screening only, never a final verdict.
    guanshi: {
      ask: async (...args: unknown[]) => {
        const { session } = ctxOf(args);
        const question = cleanQuestion(args[0], 512);
        if (!question) throw new Error("EMPTY_QUESTION");
        const limit = clampLimit(args[1], 20, 50);
        const like = `%${question.replace(/[%_\\]/g, "\\$&")}%`;
        const queryNow = Date.now();
        const { results } = await db
          .prepare(
            // validity: current: valid_until filter
            // Future/corrupt rows are excluded in SQL so they cannot
            // eat the LIMIT window or count as independent sources.
            // DISTINCT: duplicate membership rows shipped one entry
            // twice and ate LIMIT slots before the JS dedup; a text
            // valid_until sorts above every integer in SQLite, so a
            // polluted row never expired — typeof guard (batch8口径).
            `SELECT DISTINCT e.id AS id, e.source AS source,
                    e.created_at AS created_at
               FROM entries e
               JOIN memberships m ON m.workspace_id = e.workspace_id
              WHERE m.user_id = ?
                AND (e.valid_until IS NULL OR
                     (typeof(e.valid_until) IN ('integer', 'real')
                      AND e.valid_until > ?))
                AND e.created_at > 0 AND e.created_at <= ?
                AND e.content LIKE ? ESCAPE '\\'
              ORDER BY e.created_at DESC
              LIMIT ?`,
          )
          .bind(session.userId, queryNow, queryNow + SKEW_MS, like, limit)
          .all<{ id: string; source: string | null; created_at: number }>();
        const now = Date.now();
        const seen = new Set<string>();
        const sources = [];
        for (const r of results ?? []) {
          const id = storedId(r?.id);
          // JS re-check (batch5/6 inbox/poll口径): a row the SQL
          // window should have excluded — future/NaN/string time —
          // is skipped whole, never retained with created_at null
          // while its source counts toward independent_sources.
          const created_at = storedAt(r?.created_at, now);
          if (!id || created_at === null || seen.has(id)) continue;
          seen.add(id);
          sources.push({ id, source: storedLabel(r.source), created_at });
        }
        const independent = new Set(
          sources.map((r) => r.source).filter((s): s is string => !!s),
        );
        return {
          question,
          verdict: "待补",
          screening_only: true,
          helmsman_final: "pending",
          degraded: "embedding_degraded_keyword_fallback",
          model_hops: 0,
          independent_sources: independent.size,
          sources,
          missing_signals:
            independent.size >= 3
              ? []
              : [`independent_sources_${independent.size}_of_3`],
          reasons: ["screening_face_only_no_final_verdict"],
          scope: "session_workspaces_team_internal",
        };
      },
    },
    // Junshi face: four-layer assessment over caller-supplied labelled
    // signals plus a real D1 supply count. No signals = 待补, never
    // invented; stale/unlabelled signals block a pass. Not sold.
    junshi: {
      assess: async (...args: unknown[]) => {
        const { session } = ctxOf(args);
        const layer = typeof args[0] === "string" ? args[0] : "";
        if (!(JUNSHI_LAYERS as readonly string[]).includes(layer)) {
          throw new Error("BAD_LAYER");
        }
        const subject = cleanQuestion(args[1], 256);
        if (!subject) throw new Error("EMPTY_SUBJECT");
        const signals: Signal[] = Array.isArray(args[2]) ? args[2].slice(0, 128) : [];
        // Window in the LEFT JOIN ON clauses (batch6 backup口径):
        // future/negative entries and events used to count as real
        // supply and poison MAX(created_at) into a fake latest_at.
        const supplyCeiling = Date.now() + SKEW_MS;
        const supply = await db
          .prepare(
            `SELECT COUNT(DISTINCT e.id) AS entries,
                    COUNT(DISTINCT ev.id) AS events,
                    MAX(e.created_at) AS latest_at
               FROM memberships m
               LEFT JOIN entries e ON e.workspace_id = m.workspace_id
                 AND e.created_at > 0 AND e.created_at <= ?
               LEFT JOIN entry_events ev ON ev.entry_id = e.id
                 AND ev.created_at > 0 AND ev.created_at <= ?
              WHERE m.user_id = ?`,
          )
          .bind(supplyCeiling, supplyCeiling, session.userId)
          .first<{
            entries: number;
            events: number;
            latest_at: number | null;
          }>();
        const now = Date.now();
        let red = 0;
        let green = 0;
        let stale = 0;
        let unlabelled = 0;
        let invalidColor = 0;
        const independent = new Set<string>();
        for (const raw of signals) {
          // Own-enumerable snapshot, each field read once: inherited
          // source/color/freshness must not impersonate a declared
          // signal, a throwing getter must not crash the verdict,
          // and a flipping getter must not pass one gate as fresh
          // and count as another source.
          const s: Signal = {};
          if (raw && typeof raw === "object" && !Array.isArray(raw)) {
            for (const k of ["source", "freshness", "color"] as const) {
              try {
                const d = Object.getOwnPropertyDescriptor(raw, k);
                if (d?.enumerable) s[k] = (raw as Signal)[k];
              } catch { /* unreadable field stays absent */ }
            }
          }
          const label = storedLabel(s.source);
          if (!label) unlabelled += 1;
          if (s.color === "red") red += 1;
          else if (s.color === "green") green += 1;
          else if (s.color !== "yellow") invalidColor += 1;
          const fresh =
            typeof s.freshness === "number" ? s.freshness : Number.NaN;
          // Future-dated signals are not fresh: a forged tomorrow
          // timestamp must not carry a verdict to 过.
          const isStale = !Number.isFinite(fresh) || fresh <= 0 ||
            fresh > now + SKEW_MS || now - fresh > 7 * 86_400_000;
          if (isStale) stale += 1;
          // Independence counts distinct fresh labelled sources:
          // three copies of one signal are one source, not three.
          else if (label) independent.add(label);
        }
        const reasons: string[] = [];
        if (signals.length === 0) reasons.push("NO_SIGNALS_PENDING");
        if (unlabelled > 0) reasons.push("UNLABELLED_SIGNAL");
        if (invalidColor > 0) reasons.push("INVALID_SIGNAL_COLOR");
        if (signals.length > 0 && stale === signals.length) {
          reasons.push("ALL_STALE_PENDING");
        }
        if (signals.length > 0 && independent.size < 3) {
          reasons.push(`INDEPENDENT_SOURCES_${independent.size}_OF_3`);
        }
        const verdict =
          independent.size >= 3 && unlabelled === 0 && stale === 0 &&
          red === 0 && invalidColor === 0
            ? "过"
            : "待补";
        return {
          layer,
          engine: "junshi",
          subject,
          verdict,
          color: red > 0 ? "red" : verdict === "过" ? "green" : "yellow",
          signals: signals.length,
          independent_sources: independent.size,
          red,
          green,
          stale,
          unlabelled,
          invalid_color: invalidColor,
          reasons,
          helmsman_final: "pending",
          sold: false,
          supply: {
            entries: storedCount(supply?.entries),
            events: storedCount(supply?.events),
            latest_at: storedAt(supply?.latest_at, now),
          },
          scope: "session_workspaces",
        };
      },
    },
    // Matrix-social face: switch default-off (ruling 2026-12-19), so
    // only the audit metadata face is injected. Group creation and
    // posting stay 503 until the switch is opened for the user.
    "matrix-social": {
      audit_log: async (...args: unknown[]) => {
        const { session } = ctxOf(args);
        const limit = clampLimit(args[0], 50, 200);
        const queryNow = Date.now();
        const { results } = await db
          .prepare(
            // DISTINCT: duplicate membership rows shipped one audit
            // event twice and ate the LIMIT window (base口径).
            `SELECT DISTINCT ev.id AS id, ev.entry_id AS entry_id,
                    ev.actor_id AS actor_id, ev.event AS event,
                    ev.created_at AS created_at
               FROM entry_events ev
               JOIN entries e ON e.id = ev.entry_id
               JOIN memberships m ON m.workspace_id = e.workspace_id
              WHERE m.user_id = ?
                AND ev.created_at > 0 AND ev.created_at <= ?
              ORDER BY ev.created_at DESC
              LIMIT ?`,
          )
          .bind(session.userId, queryNow + SKEW_MS, limit)
          .all<{
            id: string;
            entry_id: string;
            actor_id: string;
            event: string;
            created_at: number;
          }>();
        const now = Date.now();
        const seen = new Set<string>();
        const events = [];
        for (const r of results ?? []) {
          const id = storedId(r?.id);
          const entry_id = storedId(r?.entry_id);
          const actor_id = storedId(r?.actor_id);
          const event = storedLabel(r?.event, 64);
          const created_at = storedAt(r?.created_at, now);
          if (!id || !entry_id || !actor_id || !event ||
              created_at === null || seen.has(id)) continue;
          seen.add(id);
          events.push({ id, entry_id, actor_id, event, created_at });
        }
        return {
          switch: "off_default",
          circles: ["platform", "vendor", "user"],
          third_party_ai: "labelled_restricted_auditable_removable",
          key_storage: "user_layer_never_bus",
          events,
          limit,
          scope: "session_workspaces",
        };
      },
    },
  };
}
