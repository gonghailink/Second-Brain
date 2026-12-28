import type { Env } from "../env";
import { importExportPayload, parseImportBody, parseImportLimit, parseImportOffset } from "../entries/import";
import { initializeDatabase } from "../db/init";
import { json } from "../lib/http";
import { requireIdentity } from "../lib/identity";
import { assertCanMutateEntry, getReadableEntry, FORBIDDEN_MSG } from "../lib/entry-access";
import { layerOf, scopeWhere, readTeamParam } from "../lib/scope";
import { readEntryTimeline } from "../memory/history";
import { loadHistory } from "../memory/versions";
import { buildEntryHistoryFromReads, readEntryVersion } from "../memory/history-view";
import { lookupActorLabels, resolveActorLabel } from "../lib/actors";
import { forgetEntry } from "../capture/lifecycle";
import { deleteForever, getTrashedEntry, restoreEntry } from "../memory/trash";
import { decodeTrashCursor, listTrash } from "../memory/trash-list";
import { revertEntry, undoGroup, goneMessage, prunedMessage, restoredMessage, revertedMessage, unreadableMessage } from "../memory/undo";
import { mirrorUndoError } from "../integrations/mirror";
import { applyStatus } from "../capture/lifecycle";
import { moveEntry, restampVectorWorkspace, type ShareTarget } from "../capture/share";
import { auditEvent } from "../lib/audit";
import { resolveConfig } from "../config";
import { STATUS_VALUES, type MemoryStatus } from "../memory/status";
import { parseSupersededBy, validitySummary } from "../recall/validity-view";
import { getTagVocabulary } from "../tags/vocabulary";
import { projectRowsOf } from "../projects/registry";
import { checkExportBrake, checkImportBrake, checkTagCountsBrake, checkListingScanBrake, checkEntryWriteBrake, isEntryWriteBlocked, checkEntryHistoryBrake, expensiveReadDenyResponse } from "../lib/expensive-read-firewall";
import { supersededBySql } from "../memory/validity";
import { parseStoredTags } from "../quarantine/tags";
import { buildExportMeta, exportVersionHeaders, EXPORT_SCHEMA_VERSION } from "../version";

/** Most entries GET /tags?counts=1 reads; matches the /projects counts cap. */
const TAG_COUNTS_SCAN_LIMIT = 5000;

export async function handleEntriesRoutes(
  request: Request,
  url: URL,
  env: Env,
  ctx: ExecutionContext,
): Promise<Response | null> {
  // GET /count
  if (url.pathname === "/count" && request.method === "GET") {
    const auth = await requireIdentity(request, env);
    if (auth instanceof Response) return auth;
    // Firewall (registry: expensive-read brake): COUNT(*) over the
    // whole readable scope visits every scoped entry per call; the
    // ledger faces were braked and this count was left. Shares the
    // filtered-listing bucket so rotating faces cannot multiply it.
    if (!checkListingScanBrake(auth.userId)) return expensiveReadDenyResponse();
    const scope = scopeWhere(auth);
    const row = await env.DB.prepare(
      `SELECT COUNT(*) as count FROM entries WHERE ${scope.clause}`
    ).bind(...scope.bindings).first() as Record<string, any> | null;
    return json({ count: (row?.count as number) ?? 0 });
  }

  // GET /tags — the dashboard's filter dropdown, refetched on every page load.
  // Reads the same cache recall does (#288): the scan behind it costs 180,000 rows
  // on a 20,000-entry brain, and nothing here is worth that per navigation. Unlike
  // recall this route has no useful degraded answer, so a cold cache is scanned
  // inline rather than answered empty — see getTagVocabulary.
  if (url.pathname === "/tags" && request.method === "GET") {
    const auth = await requireIdentity(request, env);
    if (auth instanceof Response) return auth;

    // Firewall (registry: expensive-read brake): counts=1 scans up to
    // TAG_COUNTS_SCAN_LIMIT rows per call and was braked, but plain
    // /tags was not — and the counts brake sat after the vocabulary
    // read, so even a braked call first paid it. Plain /tags reads
    // one KV blob per readable workspace per call, and in the stale
    // window (24h) every call also queues a full json_each rebuild
    // scan behind the response. One member token looping burns KV
    // reads plus repeated rebuild scans at reconnect rate. Both
    // faces share the tag-counts bucket, checked before the
    // vocabulary read so rotating plain/counts cannot multiply it.
    if (!checkTagCountsBrake(auth.userId)) return expensiveReadDenyResponse();

    const tags = await getTagVocabulary(env, ctx, auth);
    const counts = url.searchParams.get("counts");
    if (counts !== "1" && counts !== "true") return json(tags);

    // counts=1: the same tags with how many memories carry each. One bounded scan of
    // the caller's rows, tallied here; the cached vocabulary keeps the tag set and order.
    // A capped scan undercounts, so it says so in a header rather than the body shape.
    const scope = scopeWhere(auth);
    const { results } = await env.DB.prepare(
      `SELECT tags FROM entries WHERE ${scope.clause} LIMIT ${TAG_COUNTS_SCAN_LIMIT}`
    ).bind(...scope.bindings).all<{ tags: string }>();
    const tally = new Map<string, number>();
    for (const row of results) {
      // Brain181: bare unbounded JSON.parse per scanned row -- a planted
      // oversized column was whole-parsed on every counts call and
      // lone-surrogate tags tallied. Producer-shape rebuild; an
      // unverifiable column contributes no counts.
      for (const tag of new Set(parseStoredTags(row.tags) ?? [])) {
        tally.set(tag, (tally.get(tag) ?? 0) + 1);
      }
    }
    const response = json(tags.map(tag => ({ tag, count: tally.get(tag) ?? 0 })));
    if (results.length >= TAG_COUNTS_SCAN_LIMIT) response.headers.set("X-Counts-Approximate", "1");
    return response;
  }

  // GET /export — complete backup, entries oldest first: a restore inserts in this order and
  // rowids should follow time (the keyword AND tier reads the index newest-rowid-first).
  // POST /import re-sorts anyway, so files taken before this order still restore correctly.
  // Complete backup: every entry plus the edges and projects tables. Single
  // unbounded SELECTs are acceptable here: D1 handles tens of thousands of rows in
  // one read and this route runs on explicit user action only. If response size
  // ever becomes a problem, add ?after= cursor support then, not now.
  if (url.pathname === "/export" && request.method === "GET") {
    const auth = await requireIdentity(request, env);
    if (auth instanceof Response) return auth;
    // Firewall (registry: expensive-read brake): three unbounded
    // SELECTs below dump the caller's whole readable brain per call
    // and had no brake — one member token looping /export burns D1
    // reads (the survival line) from as many IPs as it likes, and the
    // per-IP failure brakes never see it because every request
    // authenticates. Per-identity, ahead of the scan.
    if (!checkExportBrake(auth.userId)) return expensiveReadDenyResponse();
    // A member's backup is their readable set — personal plus company — not the
    // whole deployment. Same unbounded-SELECT budget note as below applies.
    const scope = scopeWhere(auth);

    const { results: entryRows } = await env.DB.prepare(
      `SELECT id, content, tags, source, created_at, COALESCE(updated_at, created_at) AS last_updated, recall_count, importance_score, contradiction_wins, contradiction_losses, valid_from, valid_until FROM entries WHERE ${scope.clause} ORDER BY created_at ASC`
    ).bind(...scope.bindings).all() as { results: Record<string, any>[] };
    const { results: edgeRows } = await env.DB.prepare(
      `SELECT source_id, target_id, type, weight, provenance, created_at FROM edges WHERE ${scope.clause}`
    ).bind(...scope.bindings).all() as { results: Record<string, any>[] };
    const { results: projectRows } = await env.DB.prepare(
      `SELECT id, workspace_id, name, description, aliases, status, created_at, updated_at FROM projects WHERE ${scope.clause} ORDER BY created_at ASC, workspace_id ASC, id ASC`
    ).bind(...scope.bindings).all();

    // vector_ids are deliberately excluded — they're deployment-specific and an
    // import tool re-embeds anyway. Tags are parsed so the file holds real arrays.
    //
    // updated_at is carried because it is load-bearing on the way back in, not for
    // display: recall reads it as the entry's age (src/recall/search.ts) and the
    // staleness pass selects on it (src/staleness/pass.ts). Without it a restore
    // silently rewrites every entry's last-touched time to its creation time, so
    // anything edited long after it was written comes back looking untouched —
    // ranked staler than it is, and eligible for a staleness verdict sooner.
    // Coalesced in SQL because rows written before that column existed hold NULL, and
    // the export should carry a number the importer can use directly. Aliased to
    // `last_updated` rather than `updated_at` so the projection is not itself a bare
    // read of the column — see test/unit/updated-at-coalesced.test.ts.
    const entries = entryRows.map(r => ({
      id: r.id,
      content: r.content,
      // Brain181: bare JSON.parse -- one corrupt tags column threw and
      // killed the whole backup export; a string-form column exported
      // as a bare string the importer cannot read as tags. Producer
      // shape; unverifiable reads as no tags, backup stays alive.
      tags: parseStoredTags(r.tags) ?? [],
      source: r.source,
      created_at: r.created_at,
      updated_at: r.last_updated ?? r.created_at,
      recall_count: r.recall_count ?? 0,
      importance_score: r.importance_score ?? 0,
      contradiction_wins: r.contradiction_wins ?? 0,
      contradiction_losses: r.contradiction_losses ?? 0,
      // T-0089.2.1: the raw columns, so a restore tells a stated start from "since created_at".
      valid_from: r.valid_from ?? null,
      valid_until: r.valid_until ?? null,
    }));
    const edges = edgeRows.map(r => ({
      source_id: r.source_id,
      target_id: r.target_id,
      type: r.type,
      weight: r.weight,
      provenance: r.provenance,
      created_at: r.created_at,
    }));
    // Like entries and edges, no workspace_id: a restore lands in the caller's own workspace.
    const projects = projectRowsOf(projectRows).map(({ workspace_id: _workspace, ...project }) => project);
    const exportedAt = Date.now();
    const response = json({
      ok: true,
      exported_at: exportedAt,
      version: EXPORT_SCHEMA_VERSION,
      // Backup version self-report: _meta travels inside the encrypted
      // package; the same values ride response headers for the manifest.
      // Importers ignore unknown fields, old packages without _meta read
      // as schema 0 (legacy_unversioned), never backfilled.
      _meta: buildExportMeta(exportedAt, entries.length),
      entries,
      edges,
      projects,
    });
    for (const [name, value] of Object.entries(exportVersionHeaders())) {
      response.headers.set(name, value);
    }
    return response;
  }

  // POST /import — round-trip counterpart to GET /export (issue #217). Inserts by
  // export id (skip if exists), preserves created_at/updated_at/tags/source, defers
  // embedding via vector_ids=[] so POST /vectorize-pending can backfill without
  // burning the Workers AI quota in one request. Does NOT go through /capture.
  //
  // Paged positionally: one call examines entries[offset .. offset+limit), then —
  // once entries are exhausted — edges[edge_offset .. edge_offset+limit) and
  // projects[project_offset .. project_offset+limit). Clients resend the same file
  // with the next_offset/next_edge_offset/next_project_offset from the previous
  // response until all three remaining counts are 0. See importExportPayload for why
  // this is what keeps a large restore inside this codebase's self-imposed D1
  // query budget (well under the platform's real per-invocation ceiling).
  if (url.pathname === "/import" && request.method === "POST") {
    const auth = await requireIdentity(request, env);
    if (auth instanceof Response) return auth;

    // Firewall (registry: expensive-read brake): export's twin was
    // left unbraked — every call re-parses/re-sorts the whole resent
    // file (32MiB cap) and inserts up to 1,000 entries plus
    // edge/project pages of D1 writes, so one member token looping
    // fresh-id max-size pages burns the daily write allowance in
    // dozens of calls. Weighted by page size and checked ahead of
    // the parse (validating the body is itself the expensive part);
    // the default 40-row dashboard paging costs one unit a page.
    const limit = parseImportLimit(url.searchParams.get("limit"));
    if (!checkImportBrake(auth.userId, limit)) return expensiveReadDenyResponse();

    // Awaited, not left to ensureDbReady's waitUntil: an import is often a freshly
    // deployed brain's first request, which is exactly when the schema ALTERs have
    // not run yet and every insert would fail on a missing column. Latched after
    // the first call, so this costs nothing in the steady state.
    await initializeDatabase(env);

    let body: unknown;
    try { body = await request.json(); } catch { return json({ ok: false, error: "Invalid JSON" }, 400); }

    const parsed = parseImportBody(body);
    if (!parsed.ok) return json({ ok: false, error: parsed.error }, 400);

    const offset = parseImportOffset(url.searchParams.get("offset"));
    const edgeOffset = parseImportOffset(url.searchParams.get("edge_offset"));
    const projectOffset = parseImportOffset(url.searchParams.get("project_offset"));
    // Import always lands in the caller's own personal workspace, never the
    // company layer: a restore is not a share, and the company layer is only
    // ever reached through POST /share ("move, not copy").
    const writeCtx = { workspaceId: auth.personalWorkspaceId, actorId: auth.userId };
    const summary = await importExportPayload(env, parsed.payload, { limit, offset, edgeOffset, projectOffset, writeCtx, ctx });
    return json(summary);
  }

  // POST /forget — delete-by-id, mirrors the MCP `forget` tool. With { permanent: true, confirm: id,
  // nonce } it is Delete forever (T-0089.4.7) instead: it acts only on the trash row with that nonce
  // (the trash view's row), never on a live memory, and is never offered as an MCP tool or parameter.
  if (url.pathname === "/forget" && request.method === "POST") {
    const auth = await requireIdentity(request, env);
    if (auth instanceof Response) return auth;

    let body: { id?: unknown; permanent?: unknown; confirm?: unknown; nonce?: unknown };
    try { body = await request.json(); } catch { return json({ ok: false, error: "Invalid JSON" }, 400); }
    // Firewall (registry: expensive-read brake): body typed as
    // strings but never checked — numeric id crashed `.trim()`
    // 500, null/array body crashed on field access (capture
    // writes sealed last batch, these siblings left). Shape/type
    // first, bad params burn no paid read or brake.
    if (body === null || typeof body !== "object" || Array.isArray(body)) return json({ ok: false, error: "Invalid JSON" }, 400);
    if (body.id !== undefined && typeof body.id !== "string") return json({ ok: false, error: "id must be a string" }, 400);
    if (!(body.id as string | undefined)?.trim()) return json({ ok: false, error: "id is required" }, 400);
    const id = (body.id as string).trim();

    if ("permanent" in body) {
      if (body.permanent !== true) return json({ ok: false, error: "permanent must be true" }, 400);
      if (body.confirm !== id) return json({ ok: false, error: "confirm must equal id" }, 400);
      const nonce = body.nonce;
      if (typeof nonce !== "string" || nonce === "") {
        return json({ ok: false, error: "nonce is required: Delete forever works on a trash row only. Forget the memory first, then delete it from the trash." }, 400);
      }

      // Firewall (registry: expensive-read brake): the target-row
      // read below is paid ahead of the entry-write brake and the
      // no-work answers return before it, so looping an invented id
      // burned a D1 row read per call and the bucket never spent.
      // Peek a spent bucket before the read; count the miss below
      // (same calibre as the integration miss brakes).
      if (isEntryWriteBlocked(auth.userId)) return expensiveReadDenyResponse();
      const trashed = await getTrashedEntry(env, auth, id);
      if (!trashed || trashed.nonce !== nonce) {
        if (!checkEntryWriteBrake(auth.userId)) return expensiveReadDenyResponse();
        return json({ ok: false, error: `No trashed entry found with ID: ${id}` }, 404);
      }
      const denied = assertCanMutateEntry(auth, trashed);
      if (denied) {
        if (!checkEntryWriteBrake(auth.userId)) return expensiveReadDenyResponse();
        return json({ ok: false, error: denied.message }, 403);
      }
      if (!checkEntryWriteBrake(auth.userId)) return expensiveReadDenyResponse();

      const result = await deleteForever(env, id, { actorId: auth.userId, channel: "rest" }, trashed.workspace_id, nonce);
      if (result.status === "not_found") return json({ ok: false, error: `No trashed entry found with ID: ${id}` }, 404);
      return json({ ok: true, id, permanent: true, deletedVectors: result.deletedVectors });
    }

    // Firewall (registry: expensive-read brake): the target-row
    // read below is paid ahead of the entry-write brake and the
    // no-work answers return before it, so looping an invented id
    // burned a D1 row read per call and the bucket never spent.
    // Peek a spent bucket before the read; count the miss below
    // (same calibre as the integration miss brakes).
    if (isEntryWriteBlocked(auth.userId)) return expensiveReadDenyResponse();
    const row = await getReadableEntry(env, auth, id);
    if (!row) {
      if (!checkEntryWriteBrake(auth.userId)) return expensiveReadDenyResponse();
      return json({ ok: false, error: `No memory found with ID: ${id}` }, 404);
    }
    const denied = assertCanMutateEntry(auth, row);
    if (denied) {
      if (!checkEntryWriteBrake(auth.userId)) return expensiveReadDenyResponse();
      return json({ ok: false, error: denied.message }, 403);
    }
    if (!checkEntryWriteBrake(auth.userId)) return expensiveReadDenyResponse();

    const cfg = await resolveConfig(env);
    const result = await forgetEntry(id, env, { actorId: auth.userId, channel: "rest" }, { reason: "forget", config: cfg }, row.workspace_id as string, ctx);

    if (result.status === "not_found") {
      return json({ ok: false, error: `No memory found with ID: ${id}` }, 404);
    }

    // Round 4 re-review MINOR: the tier-3 case (not trashed) already has its own reliable
    // life-end marker, written in forgetEntry's own batch (trashManyStatements) -- this
    // fire-and-forget richer event would only duplicate it, so it is skipped for that case alone.
    if (result.trashed) {
      auditEvent(env, ctx, {
        entryId: id, actorId: auth.userId, event: "deleted",
        payload: { deletedVectors: result.vectorCount, channel: "rest", trash: result.trashed, reason: "forget", ...(result.edgesDropped ? { edgesDropped: true } : {}) },
      });
    }
    return json({ ok: true, id, deletedVectors: result.vectorCount, trash: result.trashed, retention_days: cfg.TRASH_RETENTION_DAYS, validity: result.validity });
  }

  // POST /restore — bring a memory back from the trash, with its links and index.
  if (url.pathname === "/restore" && request.method === "POST") {
    const auth = await requireIdentity(request, env);
    if (auth instanceof Response) return auth;

    let body: { id?: unknown; nonce?: unknown };
    try { body = await request.json(); } catch { return json({ ok: false, error: "Invalid JSON" }, 400); }
    if (body === null || typeof body !== "object" || Array.isArray(body)) return json({ ok: false, error: "Invalid JSON" }, 400);
    if (body.id !== undefined && typeof body.id !== "string") return json({ ok: false, error: "id must be a string" }, 400);
    if (!(body.id as string | undefined)?.trim()) return json({ ok: false, error: "id is required" }, 400);
    const id = (body.id as string).trim();
    const nonce = optionalNonce(body);
    if (nonce === null) return json({ ok: false, error: "nonce must be a non-empty string" }, 400);

    // Firewall (registry: expensive-read brake): the target-row
    // read below is paid ahead of the entry-write brake and the
    // no-work answers return before it, so looping an invented id
    // burned a D1 row read per call and the bucket never spent.
    // Peek a spent bucket before the read; count the miss below
    // (same calibre as the integration miss brakes).
    if (isEntryWriteBlocked(auth.userId)) return expensiveReadDenyResponse();
    const trashed = await getTrashedEntry(env, auth, id);
    // With a nonce, only that exact trash row: a stale view never restores a row that replaced it.
    if (!trashed || (nonce !== undefined && trashed.nonce !== nonce)) {
      if (!checkEntryWriteBrake(auth.userId)) return expensiveReadDenyResponse();
      return json({ ok: false, error: `No trashed entry found with ID: ${id}` }, 404);
    }
    const denied = assertCanMutateEntry(auth, trashed);
    if (denied) {
      if (!checkEntryWriteBrake(auth.userId)) return expensiveReadDenyResponse();
      return json({ ok: false, error: denied.message }, 403);
    }
    if (!checkEntryWriteBrake(auth.userId)) return expensiveReadDenyResponse();

    const cfg = await resolveConfig(env);
    const result = await restoreEntry(env, trashed, { actorId: auth.userId, channel: "rest" }, cfg, ctx);
    if (result.status === "not_found") return json({ ok: false, error: `No trashed entry found with ID: ${id}` }, 404);
    if (result.status === "conflict") return json({ ok: false, error: `An entry with ID ${id} already exists` }, 409);
    if (result.status === "reembed_failed") return json({ ok: false, error: "Could not restore: re-indexing failed. Try again." }, 502);

    auditEvent(env, ctx, {
      entryId: id, actorId: auth.userId, event: "restored",
      payload: { channel: "rest", edgesRestored: result.edgesRestored, trashedReason: result.trashedReason },
    });
    return json({ ok: true, id, edgesRestored: result.edgesRestored, vectorCount: result.vectorCount, validity: result.validity });
  }

  // GET /trash (BE-2, T-0101.2.1, contract 4.3) — the dashboard trash view's page reader.
  // Q10: listTrash already narrows to what the reader can restore.
  if (url.pathname === "/trash" && request.method === "GET") {
    const auth = await requireIdentity(request, env);
    if (auth instanceof Response) return auth;

    const limitParam = url.searchParams.get("limit");
    let limit = 20;
    if (limitParam !== null) {
      const parsed = Number(limitParam);
      if (!Number.isInteger(parsed) || parsed < 1 || parsed > 50) {
        return json({ ok: false, error: "limit must be an integer between 1 and 50" }, 400);
      }
      limit = parsed;
    }

    const cursorParam = url.searchParams.get("cursor") ?? undefined;
    if (cursorParam !== undefined && decodeTrashCursor(cursorParam) === null) {
      return json({ ok: false, error: "cursor is invalid" }, 400);
    }

    const layerParam = url.searchParams.get("layer") ?? undefined;
    if (layerParam !== undefined && layerParam !== "personal" && layerParam !== "company") {
      return json({ ok: false, error: 'layer must be "personal" or "company"' }, 400);
    }

    // Firewall (registry: expensive-read brake): the trash listing
    // walks each workspace's trash index, but a non-admin member's
    // company page carries the residual actor_id predicate the index
    // cannot serve, so a member who deleted little scans the whole
    // company trash before LIMIT answers, then pays the
    // deleted-event lookup on top. It was left when the listing
    // scans were braked; rides the listing-scan bucket (shared with
    // the MCP list_recent in_trash twin), checked after parameter
    // validation so bad params burn no allowance.
    if (!checkListingScanBrake(auth.userId)) return expensiveReadDenyResponse();

    const cfg = await resolveConfig(env);
    const { items, nextCursor } = await listTrash(env, auth, {
      limit, cursor: cursorParam, layer: layerParam as "personal" | "company" | undefined, config: cfg,
    });
    return json({ ok: true, retention_days: cfg.TRASH_RETENTION_DAYS, items, next_cursor: nextCursor });
  }

  // POST /undo — reverse the most recent change to a memory (or a specific earlier version, with
  // to_version), or restore it from the trash when nothing live remains. Mirrors the MCP `undo`
  // tool; both call revertEntry, so REST and MCP undo leave identical rows and versions.
  if (url.pathname === "/undo" && request.method === "POST") {
    const auth = await requireIdentity(request, env);
    if (auth instanceof Response) return auth;

    let body: { id?: unknown; to_version?: unknown; nonce?: unknown; group?: unknown };
    try { body = await request.json(); } catch { return json({ ok: false, error: "Invalid JSON" }, 400); }
    if (body === null || typeof body !== "object" || Array.isArray(body)) return json({ ok: false, error: "Invalid JSON" }, 400);
    if (body.id !== undefined && typeof body.id !== "string") return json({ ok: false, error: "id must be a string" }, 400);

    // Reviewer MAJOR (server.ts's MCP undo had the same gap): a body naming both a single id and
    // a group is ambiguous about which write the caller wants; refused before any read.
    if (body.group !== undefined) return json({ ok: false, error: "Pass either id or group (POST /undo/group), not both." }, 400);
    if (!(body.id as string | undefined)?.trim()) return json({ ok: false, error: "id is required" }, 400);
    const id = (body.id as string).trim();
    const nonce = optionalNonce(body);
    if (nonce === null) return json({ ok: false, error: "nonce must be a non-empty string" }, 400);

    let toVersion: number | undefined;
    if (body.to_version !== undefined) {
      if (typeof body.to_version !== "number" || !Number.isInteger(body.to_version) || body.to_version < 1) {
        return json({ ok: false, error: "to_version must be a positive integer" }, 400);
      }
      toVersion = body.to_version;
    }

    // The workspace THIS call's own scoped read authorizes (Class 1): a live row's, or — undo of a
    // forget — a trashed row's. revertEntry reads the row again moments later on its own; pinning
    // its CAS guard to what this read found is what keeps an unshare in that gap from landing (the
    // same reason forgetEntry, updateEntryContent and appendToEntry all take this same parameter).
    // No permission check here: revertEntry's own canRevert applies rule (b) (a member's own newest
    // change on a company row), which assertCanMutateEntry alone would wrongly refuse.
    // Firewall (registry: expensive-read brake): the scope reads
    // below are paid ahead of the entry-write brake, so a spent
    // bucket still burned them per looped call. Peek first.
    if (isEntryWriteBlocked(auth.userId)) return expensiveReadDenyResponse();
    const liveRow = await getReadableEntry(env, auth, id, "id, workspace_id");
    const trashedRow = liveRow ? null : await getTrashedEntry(env, auth, id);
    const authorizedWorkspaceId = (liveRow?.workspace_id ?? trashedRow?.workspace_id) as string | undefined;
    if (!checkEntryWriteBrake(auth.userId)) return expensiveReadDenyResponse();

    const result = await revertEntry(env, auth, id, { actorId: auth.userId, channel: "rest" }, () => resolveConfig(env), toVersion, authorizedWorkspaceId ?? "", nonce, ctx);

    switch (result.status) {
      case "reverted":
        return json({
          ok: true, id, status: "reverted", targetSeq: result.targetSeq, message: revertedMessage(id, result), validity: result.validity,
          ...(result.recreatedIncomingId ? { recreatedIncomingId: result.recreatedIncomingId } : {}),
          ...(result.incomingTruncated ? { incomingTruncated: true } : {}),
          ...(result.keptIncoming ? { keptIncoming: result.keptIncoming } : {}),
          ...(result.deferredIncoming ? { deferredIncoming: result.deferredIncoming } : {}),
        });
      case "restored":
        return json({
          ok: true, id, status: "restored", message: restoredMessage(id, result), validity: result.validity,
          ...(result.mirrorSource ? { mirrorWarning: true } : {}),
        });
      // 5.6: 200 { ok, result: "released", id } — REST and MCP release leave identical rows except channel.
      case "released":
        return json({ ok: true, id, result: "released", message: `Released entry ${id}. It is back in recall.` });
      case "no_change":
        return json({ ok: true, id, status: "no_change", changed: false, message: `Entry ${id} already matches that version; nothing changed.` });
      // A hidden version reads exactly like one that never existed (D-SH): never reveals whether
      // history predating a share exists.
      case "unreadable":
        return json({ ok: false, error: unreadableMessage(id) }, 404);
      case "pruned":
        return json({ ok: false, error: prunedMessage(id, toVersion!, result.oldestKept, (await resolveConfig(env)).VERSION_KEEP), oldestKept: result.oldestKept }, 404);
      case "not_found":
        if (result.gone) return json({ ok: false, error: goneMessage(id, result.gone, (await resolveConfig(env)).TRASH_RETENTION_DAYS), gone: result.gone }, 404);
        return json({ ok: false, error: `No memory found with ID: ${id}` }, 404);
      case "forbidden":
        return json({ ok: false, error: FORBIDDEN_MSG }, 403);
      case "mirrored":
        return json({ ok: false, error: mirrorUndoError(result.source) }, 409);
      case "stale":
        return json({ ok: false, error: "Entry changed after you looked at it; check history and try again." }, 409);
      case "nothing_to_undo":
        return json({ ok: false, error: `Entry ${id} has no recorded changes to undo.` }, 409);
      case "reembed_failed":
        return json({ ok: false, error: "Couldn't update: search did not update. The memory is unchanged. Try again." }, 500);
    }
  }

  // POST /undo/group — "undo all" or "release all" a burst the brief's changes line grouped
  // (5.9). Kept separate from POST /undo above, so contract 4.4 (T-0089.6.6) is untouched.
  // Membership is re-derived from the reader's own scope on every call, never trusted from the
  // client (undoGroup, src/memory/undo.ts). Each call reverts at most UNDO_GROUP_PAGE memories;
  // the caller loops while remaining > 0, the same pattern as POST /vectorize-pending.
  if (url.pathname === "/undo/group" && request.method === "POST") {
    const auth = await requireIdentity(request, env);
    if (auth instanceof Response) return auth;

    let body: { group?: unknown; id?: unknown };
    try { body = await request.json(); } catch { return json({ ok: false, error: "Invalid JSON" }, 400); }
    if (body === null || typeof body !== "object" || Array.isArray(body)) return json({ ok: false, error: "Invalid JSON" }, 400);

    if (body.id !== undefined) return json({ ok: false, error: "Pass either id (POST /undo) or group, not both." }, 400);
    if (typeof body.group !== "string" || !body.group.trim()) return json({ ok: false, error: "group is required" }, 400);
    // Charged the UNDO_GROUP_PAGE of five reverts a call can run.
    if (!checkEntryWriteBrake(auth.userId, 5)) return expensiveReadDenyResponse();

    const result = await undoGroup(env, auth, body.group.trim(), { actorId: auth.userId, channel: "rest" }, () => resolveConfig(env), ctx);
    if (!result) return json({ ok: false, error: "Invalid or unreadable group" }, 404);

    return json({ ok: true, results: result.results, done: result.done, remaining: result.remaining, group: result.group });
  }

  // GET /entry — one full row by id, for the dashboard graph view's tap-to-open
  // (/graph ships 80-char labels only; fattening it with full content would bloat
  // every graph load to serve a per-tap need). Dashboard-only, no MCP twin.
  if (url.pathname === "/entry" && request.method === "GET") {
    const auth = await requireIdentity(request, env);
    if (auth instanceof Response) return auth;

    const id = url.searchParams.get("id")?.trim();
    if (!id) return json({ ok: false, error: "id is required" }, 400);

    // Firewall (registry: expensive-read brake): the timeline read
    // below is unbounded (readEntryTimeline limit=undefined), so an
    // event-heavy entry costs its whole event count in D1 rows read
    // per call. Shares one bucket with the MCP history tool so
    // rotating faces cannot multiply it; checked after parameter
    // validation, ahead of the row/timeline reads.
    if (!checkEntryHistoryBrake(auth.userId)) return expensiveReadDenyResponse();

    // Everything the brain knows about one memory, in the one row read it was
    // already doing. The dashboard's detail view shows what the pipeline
    // decided — importance, how often this was recalled, whether it has ever
    // lost a contradiction — and none of it was reachable before v2.3.
    // Scoped like the list above it: an id outside the caller's readable set
    // reads as a missing entry rather than someone else's memory.
    const scope = scopeWhere(auth);
    // validity: any: GET /entry is a listing/detail view, not a current-facts answer (5.9)
    // scope-checked: the superseded_by subquery pins its closer `s` to entries.workspace_id — the outer row's own, already scoped by the caller's clause above
    const row = await env.DB.prepare(
      `SELECT id, content, tags, source, created_at, COALESCE(updated_at, created_at) AS last_updated,
              importance_score, recall_count, contradiction_wins, contradiction_losses, vector_ids,
              workspace_id, actor_id, when_at, when_kind, when_source, valid_from, valid_until,
              ${supersededBySql("entries")} AS superseded_by_json
       FROM entries WHERE id = ? AND ${scope.clause}`
    ).bind(id, ...scope.bindings).first() as Record<string, any> | null;
    if (!row) return json({ ok: false, error: `No memory found with ID: ${id}` }, 404);

    // Brain181: a string-form vector_ids ('"v1"') has length > 0 and
    // read as indexed; producer-shape rebuild like every other face.
    const vectorIds = parseStoredTags(row.vector_ids) ?? [];

    // BE-7 (T-0101.1.1): history's versions read is the ONE new statement /entry gains. The events
    // read below is the SAME one `timeline` always made — chain.rows' own actor ids just ride along
    // as extraLabelActorIds, so the one `users` lookup that call already does covers version actors
    // too, and buildEntryHistoryFromReads never reads entry_events or users a second time.
    const config = await resolveConfig(env);
    const chain = await loadHistory(env, auth, { id: row.id as string, content: row.content as string }, config.VERSION_KEEP);
    const timelineResult = await readEntryTimeline(
      env, id, auth, String(row.actor_id ?? ""), undefined, false, String(row.workspace_id ?? ""), chain.rows.map(r => r.actor_id),
      String(row.source ?? ""),
    );
    const { timeline, labelMap } = timelineResult;
    const history = await buildEntryHistoryFromReads(env, auth, {
      id: row.id as string, workspace_id: String(row.workspace_id ?? ""), actor_id: String(row.actor_id ?? ""),
      content: row.content as string, created_at: row.created_at as number, valid_until: row.valid_until as number | null,
    }, config, chain, timelineResult);
    const layer = layerOf(auth, row.workspace_id);
    const actorName = resolveActorLabel(String(row.actor_id ?? ""), labelMap, {
      viewerId: auth.userId,
      source: row.source as string,
    });
    // Brain181: bare JSON.parse threw the whole detail view on one
    // corrupt column and echoed planted elements verbatim.
    const tags = parseStoredTags(row.tags) ?? [];
    const validity = validitySummary({
      createdAt: row.created_at as number,
      validFrom: row.valid_from as number | null | undefined,
      validUntil: row.valid_until as number | null | undefined,
      tags,
      supersededBy: parseSupersededBy(row.superseded_by_json as string | null | undefined),
    });

    return json({
      ok: true,
      entry: {
        id: row.id,
        content: row.content,
        tags,
        source: row.source,
        created_at: row.created_at,
        updated_at: row.last_updated ?? row.created_at,
        importance_score: row.importance_score ?? 0,
        recall_count: row.recall_count ?? 0,
        contradiction_wins: row.contradiction_wins ?? 0,
        contradiction_losses: row.contradiction_losses ?? 0,
        // Whether recall can see it at all — the dashboard already surfaces
        // "not indexed" in lists, and the detail view should agree.
        indexed: Array.isArray(vectorIds) && vectorIds.length > 0,
        when_at: row.when_at ?? null,
        when_kind: row.when_kind ?? null,
        when_source: row.when_source ?? null,
        workspace: layer,
        actor_name: actorName,
        valid_from: validity.validFrom,
        valid_from_stated: validity.validFromStated,
        valid_until: validity.validUntil,
        validity_state: validity.validityState,
        superseded_by: validity.supersededBy,
        retracted_source: validity.retractedSource,
        // Whether this caller may edit or forget it, answered by the very
        // predicate the mutation routes enforce with — so the dashboard stops
        // offering an action it will be refused for. One flag rather than two
        // because the server checks edit and delete through the same guard
        // (assertCanEditContent is a re-export of assertCanMutateEntry), and two
        // flags that can never disagree are one flag. Both columns are already
        // in the SELECT above: no extra query.
        can_edit: assertCanMutateEntry(auth, {
          workspace_id: String(row.workspace_id ?? ""),
          actor_id: String(row.actor_id ?? ""),
        }) === null,
        timeline,
        history,
      },
    });
  }

  // GET /entry/version — the full text, tags and status of one visible version, for the
  // dashboard's "Show all" on a history row (contract 4.2, BE-8, T-0101.1.1).
  if (url.pathname === "/entry/version" && request.method === "GET") {
    const auth = await requireIdentity(request, env);
    if (auth instanceof Response) return auth;

    const id = url.searchParams.get("id")?.trim();
    if (!id) return json({ ok: false, error: "id is required" }, 400);
    const seqParam = url.searchParams.get("seq");
    const seq = seqParam === null ? NaN : Number(seqParam);
    if (!Number.isInteger(seq) || seq < 1) return json({ ok: false, error: "seq must be a positive integer" }, 400);

    // Firewall (registry: expensive-read brake): readEntryVersion
    // reads the entry row plus the whole kept version chain
    // (loadHistory, up to VERSION_KEEP rows — config max 500, each
    // carrying its content/diff) and reconstructs the text per
    // call; GET /entry was braked and this twin was left. Rides
    // the entry-history bucket, checked after parameter
    // validation, ahead of the config/chain reads.
    if (!checkEntryHistoryBrake(auth.userId)) return expensiveReadDenyResponse();

    // Firewall (registry: expensive-read brake): config resolves lazily
    // inside readEntryVersion, only for a readable row — an invented id's
    // not_visible answer pays no config KV read. The pruned message is
    // the one answer that still names VERSION_KEEP, resolved then.
    const result = await readEntryVersion(env, auth, id, seq, () => resolveConfig(env));
    if (!result.ok) {
      const versionKeep = result.reason === "pruned" ? (await resolveConfig(env)).VERSION_KEEP : 0;
      const messages: Record<typeof result.reason, string> = {
        pruned: `Version ${seq} of entry ${id} is no longer kept (only the last ${versionKeep} changes are). The oldest kept is version ${result.oldestKept}.`,
        not_visible: `No version ${seq} of entry ${id} is visible to you.`,
        no_version: `Entry ${id} has no version ${seq}.`,
      };
      return json({
        ok: false, error: messages[result.reason], reason: result.reason,
        ...(result.reason === "pruned" ? { oldest_kept: result.oldestKept } : {}),
      }, 404);
    }
    return json({
      ok: true, id: result.id, seq: result.seq, content: result.content, tags: result.tags,
      status: result.status, held: result.held, at: result.at, reason: result.reason, channel: result.channel,
      client: result.client, actor_name: result.actor_name,
    });
  }

  // POST /share — move an entry between the caller's personal and the company
  // workspace (the two-layer visibility model). MOVE semantics: one canonical
  // row, edges follow it, audited. Mirrors the MCP `share` tool.
  if (url.pathname === "/share" && request.method === "POST") {
    const auth = await requireIdentity(request, env);
    if (auth instanceof Response) return auth;

    let body: { id?: unknown; workspace?: string; team?: unknown };
    try { body = await request.json(); } catch { return json({ ok: false, error: "Invalid JSON" }, 400); }
    if (body === null || typeof body !== "object" || Array.isArray(body)) return json({ ok: false, error: "Invalid JSON" }, 400);
    if (body.id !== undefined && typeof body.id !== "string") return json({ ok: false, error: "id must be a string" }, 400);
    if (!(body.id as string | undefined)?.trim()) return json({ ok: false, error: "id is required" }, 400);
    if (body.workspace !== undefined && body.workspace !== "personal" && body.workspace !== "company") {
      return json({ ok: false, error: 'workspace must be "personal" or "company"' }, 400);
    }
    const target = (body.workspace ?? "company") as ShareTarget;
    const teamRead = readTeamParam(body.team, auth, target);
    if (teamRead.error) return json({ ok: false, error: teamRead.error }, 400);

    const id = (body.id as string).trim();
    // Firewall (registry: expensive-read brake): share runs a D1
    // batch plus a Vectorize re-stamp per call and was left when
    // the entry-write faces were braked; same bucket, checked
    // after parameter validation.
    if (!checkEntryWriteBrake(auth.userId)) return expensiveReadDenyResponse();
    const result = await moveEntry(id, target, env, auth, { actorId: auth.userId, channel: "rest" }, teamRead.teamId, ctx);

    if (result.status === "not_found") {
      return json({ ok: false, error: `No memory found with ID: ${id}` }, 404);
    }
    if (result.status === "forbidden") {
      return json({ ok: false, error: "Only the entry's author or an admin can un-share it" }, 403);
    }
    if (result.status === "conflict") {
      return json({ ok: false, error: "Entry changed while saving, try again" }, 409);
    }
    if (result.status === "no_change") {
      return json({ ok: true, id, status: "no_change" });
    }

    // The shared/unshared event is written inside moveEntry's own batch (M5): no separate audit here.
    // Before the response: the D1 move is already committed, so a Vectorize outage here can only
    // cost this cosmetic ranking follow-up, never the state change itself.
    ctx.waitUntil(restampVectorWorkspace(env, result.vectorIds, result.workspaceId));
    return json({ ok: true, id, status: result.status, workspaceId: result.workspaceId });
  }

  // POST /status — set lifecycle status, mirrors the MCP `set_status` tool
  if (url.pathname === "/status" && request.method === "POST") {
    const auth = await requireIdentity(request, env);
    if (auth instanceof Response) return auth;

    let body: { id?: unknown; status?: unknown };
    try { body = await request.json(); } catch { return json({ ok: false, error: "Invalid JSON" }, 400); }
    if (body === null || typeof body !== "object" || Array.isArray(body)) return json({ ok: false, error: "Invalid JSON" }, 400);
    if (body.id !== undefined && typeof body.id !== "string") return json({ ok: false, error: "id must be a string" }, 400);
    if (!(body.id as string | undefined)?.trim()) return json({ ok: false, error: "id is required" }, 400);
    if (!(STATUS_VALUES as readonly unknown[]).includes(body.status ?? "")) {
      return json({ ok: false, error: `status must be one of: ${STATUS_VALUES.join(", ")}` }, 400);
    }

    const id = (body.id as string).trim();
    const status = body.status as MemoryStatus;
    // Firewall (registry: expensive-read brake): the target-row
    // read below is paid ahead of the entry-write brake and the
    // no-work answers return before it, so looping an invented id
    // burned a D1 row read per call and the bucket never spent.
    // Peek a spent bucket before the read; count the miss below
    // (same calibre as the integration miss brakes).
    if (isEntryWriteBlocked(auth.userId)) return expensiveReadDenyResponse();
    const row = await getReadableEntry(env, auth, id);
    if (!row) {
      if (!checkEntryWriteBrake(auth.userId)) return expensiveReadDenyResponse();
      return json({ ok: false, error: `No memory found with ID: ${id}` }, 404);
    }
    const denied = assertCanMutateEntry(auth, row);
    if (denied) {
      if (!checkEntryWriteBrake(auth.userId)) return expensiveReadDenyResponse();
      return json({ ok: false, error: denied.message }, 403);
    }

    // Firewall (registry: expensive-read brake): leaving
    // "deprecated" re-embeds the full content, entering it deletes
    // vectors; status was left when the entry-write faces were
    // braked. Same bucket, after permission checks.
    if (!checkEntryWriteBrake(auth.userId)) return expensiveReadDenyResponse();
    const result = await applyStatus(id, status, env, { actorId: auth.userId, channel: "rest" }, await resolveConfig(env), row.workspace_id as string, ctx);

    if (result.status === "not_found") {
      return json({ ok: false, error: `No memory found with ID: ${id}` }, 404);
    }
    if (result.status === "reembed_failed") {
      return json({ ok: false, error: "Could not change the status: re-indexing failed. Nothing changed. Try again." }, 502);
    }

    auditEvent(env, ctx, { id: result.eventId, entryId: id, actorId: auth.userId, event: "status_changed", payload: { status, channel: "rest" } });
    return json({ ok: true, id, status, indexed: result.indexed, validity: result.validity });
  }

  return null;
}

/** An optional trash-row nonce: undefined when absent, null when present but not a non-empty string. */
function optionalNonce(body: { nonce?: unknown }): string | undefined | null {
  if (!("nonce" in body) || body.nonce === undefined) return undefined;
  return typeof body.nonce === "string" && body.nonce !== "" ? body.nonce : null;
}
