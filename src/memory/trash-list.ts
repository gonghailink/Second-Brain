import type { Env } from "../env";
import type { Identity } from "../lib/identity";
import { scopeWorkspaces, layerOf } from "../lib/scope";
import { actorLabelNeedsLookup, lookupActorLabels, resolveActorLabel } from "../lib/actors";
import type { Config } from "../config";
import { Params } from "./params";
import type { TrashReason } from "./trash";
import { isHeld, parseStoredTagsStrict } from "../quarantine/tags";
import { hasLoneSurrogate, sliceWholeChars, stripLoneSurrogates } from "../text/chunk";

export interface TrashListItem {
  id: string;
  preview: string;
  deleted_at: number;
  days_left: number;
  reason: TrashReason | string;
  channel: string | null;
  client: string | null;
  deleted_by_name: string;
  source: string | null;
  layer: "personal" | "company" | "system";
  can_restore: boolean;
  can_delete_forever: boolean;
  /** T-0102 MAJOR fix: the trashed row's own tags (at deletion) were held. `preview` is "" here. */
  held: boolean;
  /**
   * The trash row's own per-row identity (Track 1, adv-final MAJOR 1): a purge can free `id`
   * and a fresh forget can reuse it, so restore and Delete forever pin their mutation to this,
   * not to id alone. Surfaced here so a caller that lists the trash and then acts on a row
   * moments later is acting on the exact physical row it saw, not whatever now answers to that
   * id. `""` for a row trashed before this column existed — never treated as a match, only as
   * a conflict, by the engine that consumes it.
   */
  nonce: string;
}

export interface ListTrashResult {
  items: TrashListItem[];
  nextCursor: string | null;
}

export interface ListTrashOptions {
  limit: number;
  cursor?: string;
  layer?: "personal" | "company";
  config: Readonly<Config>;
}

const DAY_MS = 86_400_000;

/** `<deleted_at>:<id>` per contract 4.3. */
export function encodeTrashCursor(deletedAt: number, id: string): string {
  return `${deletedAt}:${id}`;
}

/** `null` for anything that is not exactly `<number>:<non-empty id>`. */
export function decodeTrashCursor(raw: string): { deletedAt: number; id: string } | null {
  const idx = raw.indexOf(":");
  if (idx < 1) return null;
  const deletedAt = Number(raw.slice(0, idx));
  const id = raw.slice(idx + 1);
  if (!Number.isFinite(deletedAt) || !id) return null;
  return { deletedAt, id };
}

interface TrashRow {
  id: string;
  preview: string;
  deleted_at: number;
  reason: string;
  deleted_by: string;
  workspace_id: string;
  source: string | null;
  tags_json: string | null;
  nonce: string;
}

interface DeletedEventRow {
  entry_id: string;
  payload: string;
}

/**
 * Q10: a row is listed only when the reader could restore it — their own
 * personal trash, or a company row where they are either the one who deleted
 * it or an admin. This is the same rule assertCanMutateEntry applies to a live
 * row; a parity test runs both over the same fixture matrix.
 *
 * Decomposed PER WORKSPACE (R5): once workspace_id is pinned to one exact
 * value, "own personal, or admin, or actor is me" collapses to a single
 * residual check (or none at all) that idx_entries_trash_workspace_deleted
 * (db/schema.sql) can run inside that one workspace's index range, rather
 * than an OR the query planner cannot push into a multi-value IN() scan.
 */
function trashRestoreClauseFor(identity: Identity, workspaceId: string): { clause: string; bindings: string[] } {
  if (identity.role === "admin" || workspaceId === identity.personalWorkspaceId) {
    return { clause: "1=1", bindings: [] };
  }
  return { clause: "t.actor_id = ?", bindings: [identity.userId] };
}

/** 160 characters, whitespace collapsed, per contract 4.3.
 * Brain blueprint body119: same raw-slice split as history previewOf —
 * strip stored half-characters, then cut whole characters only. */
export function collapsePreview(text: string): string {
  return sliceWholeChars(stripLoneSurrogates(text.replace(/\s+/g, " ").trim()), 160);
}

/** The trashed row's own tags, from `json_extract(row_json, '$.tags')` -- a JSON array as text,
 * or null when row_json predates the column or carries no tags. Cross-vendor review MAJOR
 * (T-0102): the row's tags are checked so a held row's preview is masked in the trash listing
 * too, not only while it was live.
 *
 * Brain170: this was a bare JSON.parse that filtered to strings and read
 * every failure as [] -- not held. A string-form tags value in row_json
 * (`" quarantine:instruction "`, which json_extract returns as bare text),
 * a hold tag padded past the producer's 512-char shape, a non-string
 * element, or an oversized column all unmasked the preview in GET /trash
 * and list_recent(in_trash). Strict producer shape instead: unverifiable
 * held state masks exactly like a recognized hold; only a legacy row with
 * no tags value at all (null) reads not-held. */
export function trashRowHeld(tagsJson: string | null): boolean {
  if (tagsJson === null) return false;
  const tags = parseStoredTagsStrict(tagsJson);
  return tags === null || isHeld(tags);
}

/** Brain170: stored display text (deleted-event client/channel, row source)
 * rebuilt to producer shape -- bounded, no lone surrogates (the first UTF-8
 * encode downstream would rewrite them to U+FFFD), no control characters.
 * Anything else reads absent rather than echoing a planted value. */
export function cleanTrashStoredText(value: unknown): string | null {
  if (typeof value !== "string" || value.length === 0 || value.length > 128) return null;
  // U+FFFD included: a lone surrogate planted in row_json already arrives
  // here rewritten as replacement characters by the JSON layer, and no
  // producer source/channel/client name carries one.
  if (hasLoneSurrogate(value) || /[\u0000-\u001f\u007f\uFFFD]/.test(value)) return null;
  return value;
}

/** Brain170: the newest deleted event's payload was parsed unbounded and
 * its client/channel echoed as-is. The producer writes a small object;
 * cap the raw payload before parsing and rebuild both fields.
 *
 * Brain224: the 16Ki char cap left nesting depth unbounded — a corrupt
 * payload could nest an unknown field thousands deep inside the budget
 * and hand JSON.parse a depth bomb on every trash listing, though the
 * producer shape is one flat {client, channel} object (depth 1). Scan
 * bracket depth before parsing (brackets inside strings/escapes do not
 * count); deeper than 8 reads absent, same as an oversized payload. */
export function parseDeletedEventFace(payload: string | null): { client: string | null; channel: string | null } {
  if (typeof payload !== "string" || payload.length > 16_384) return { client: null, channel: null };
  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let i = 0; i < payload.length; i++) {
    const ch = payload[i];
    if (inString) {
      if (escaped) escaped = false;
      else if (ch === "\\") escaped = true;
      else if (ch === '"') inString = false;
      continue;
    }
    if (ch === '"') inString = true;
    else if (ch === "{" || ch === "[") {
      depth++;
      if (depth > 8) return { client: null, channel: null };
    } else if (ch === "}" || ch === "]") depth--;
  }
  let parsed: unknown;
  try { parsed = JSON.parse(payload); } catch { return { client: null, channel: null }; }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return { client: null, channel: null };
  const record = parsed as Record<string, unknown>;
  return { client: cleanTrashStoredText(record.client), channel: cleanTrashStoredText(record.channel) };
}

/** One workspace's own indexed page: a plain seek on idx_entries_trash_workspace_deleted. */
async function pageForWorkspace(
  env: Env,
  identity: Identity,
  workspaceId: string,
  cursor: { deletedAt: number; id: string } | null,
  limit: number,
): Promise<TrashRow[]> {
  const restore = trashRestoreClauseFor(identity, workspaceId);
  const p = new Params();
  const wsSql = p.add(workspaceId);
  const restoreBindings = [...restore.bindings];
  const restoreSql = restoreBindings.length
    ? restore.clause.replace(/\?/g, () => p.add(restoreBindings.shift()))
    : restore.clause;
  const cursorSql = cursor
    ? ` AND (t.deleted_at < ${p.add(cursor.deletedAt)} OR (t.deleted_at = ${p.add(cursor.deletedAt)} AND t.id < ${p.add(cursor.id)}))`
    : "";
  const limitSql = p.add(limit);

  const { results } = await env.DB.prepare(
    `SELECT t.id, substr(t.content, 1, 400) AS preview, t.deleted_at, t.reason, t.deleted_by, t.workspace_id,
            json_extract(t.row_json, '$.source') AS source, json_extract(t.row_json, '$.tags') AS tags_json, t.nonce
       FROM entries_trash t
      WHERE t.workspace_id = ${wsSql} AND ${restoreSql}${cursorSql}
      ORDER BY t.deleted_at DESC, t.id DESC
      LIMIT ${limitSql}`,
  ).bind(...p.values()).all<TrashRow>();
  return results ?? [];
}

function compareTrashRows(a: TrashRow, b: TrashRow): number {
  if (a.deleted_at !== b.deleted_at) return b.deleted_at - a.deleted_at;
  return a.id < b.id ? 1 : a.id > b.id ? -1 : 0;
}

/**
 * The shared trash listing (BE-1, T-0101.2.1): `GET /trash` and the MCP
 * `list_recent(in_trash: true)` tool both call this.
 *
 * R5 (budget audit, MINOR, 20-free-tier-ledger.md): one indexed query per
 * readable workspace (idx_entries_trash_workspace_deleted, db/schema.sql),
 * each already ordered and capped at `limit`, merged here — never a single
 * scan across every workspace_id in the caller's IN() list. That combined
 * shape was the original bug: with only deleted_at indexed, SQLite had to
 * walk the whole table in deleted_at order filtering every row it visited for
 * a workspace match (1,193 rows read for a 50-row page at 2,000 trash rows,
 * 5% visible); adding a plain (workspace_id, deleted_at) index instead of
 * restructuring the query made an ENTIRELY-visible brain regress instead
 * (SQLite's planner merge-sorting several IN() branches read more than the
 * old single deleted_at-ordered scan needed to). Per-workspace queries avoid
 * both failure modes: statement count grows with workspace COUNT (typically
 * 1 to 3: personal plus a company or two), never with trash size or
 * visibility. D1 statements: workspace count, plus the deleting client/
 * channel lookup and actor names, the latter two skipped when the page is
 * empty or holds no company row.
 */
export async function listTrash(
  env: Env,
  identity: Identity,
  opts: ListTrashOptions,
): Promise<ListTrashResult> {
  const workspaceIds = scopeWorkspaces(identity, opts.layer);
  const cursor = opts.cursor ? decodeTrashCursor(opts.cursor) : null;
  const perWorkspaceLimit = opts.limit + 1;

  const perWorkspaceRows = await Promise.all(
    workspaceIds.map((workspaceId) => pageForWorkspace(env, identity, workspaceId, cursor, perWorkspaceLimit)),
  );
  const merged = perWorkspaceRows.flat().sort(compareTrashRows);

  const hasMore = merged.length > opts.limit;
  const page = hasMore ? merged.slice(0, opts.limit) : merged;
  const nextCursor = hasMore ? encodeTrashCursor(page[page.length - 1].deleted_at, page[page.length - 1].id) : null;

  if (!page.length) return { items: [], nextCursor: null };

  // The newest `deleted` event per id — client and channel live only in its
  // payload (BE-5), never on the trash row itself. One statement.
  const eventsP = new Params();
  const idsJson = eventsP.add(JSON.stringify(page.map((r) => r.id)));
  const { results: eventRows } = await env.DB.prepare(
    // scope-checked: ids come from the scoped trash read above
    `SELECT entry_id, payload FROM (
       SELECT entry_id, payload, created_at, id,
              ROW_NUMBER() OVER (PARTITION BY entry_id ORDER BY created_at DESC, id DESC) AS rn
         FROM entry_events
        WHERE entry_id IN (SELECT value FROM json_each(${idsJson})) AND event = 'deleted'
     ) WHERE rn = 1`,
  ).bind(...eventsP.values()).all<DeletedEventRow>();

  const eventByEntry = new Map<string, { client: string | null; channel: string | null }>();
  for (const row of eventRows ?? []) {
    eventByEntry.set(row.entry_id, parseDeletedEventFace(row.payload));
  }

  const layerOfRow = (row: TrashRow) => layerOf(identity, row.workspace_id);
  // Firewall (registry: expensive-read brake): own/legacy deleters
  // resolve their label without the map (actorLabelNeedsLookup),
  // so only ids whose label comes from users are looked up.
  const companyDeletedBy = page.filter((r) => layerOfRow(r) === "company").map((r) => r.deleted_by)
    .filter((id) => actorLabelNeedsLookup(id, { viewerId: identity.userId }));
  const labels = companyDeletedBy.length ? await lookupActorLabels(env, companyDeletedBy) : new Map<string, string>();

  const now = Date.now();
  const retentionMs = opts.config.TRASH_RETENTION_DAYS * DAY_MS;
  const items: TrashListItem[] = page.map((row) => {
    const event = eventByEntry.get(row.id);
    const held = trashRowHeld(row.tags_json);
    return {
      id: row.id,
      preview: held ? "" : collapsePreview(row.preview),
      deleted_at: row.deleted_at,
      days_left: Math.max(0, Math.ceil((row.deleted_at + retentionMs - now) / DAY_MS)),
      reason: row.reason,
      channel: event?.channel ?? null,
      client: event?.client ?? null,
      deleted_by_name: resolveActorLabel(row.deleted_by, labels, { viewerId: identity.userId }),
      source: cleanTrashStoredText(row.source),
      layer: layerOfRow(row),
      can_restore: true,
      can_delete_forever: true,
      held,
      nonce: row.nonce,
    };
  });

  return { items, nextCursor };
}
