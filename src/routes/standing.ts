/**
 * Standing memory routes (Track 7, T-0089.7.1).
 *
 * GET /standing (Design 2.12): see what fires. POST /standing/stop (Design 2.2)
 * is the REST twin of resolve(id, "stop_standing").
 */
import type { Env } from "../env";
import { json, readWorkspaceParam, readTeamQueryParam } from "../lib/http";
import { requireIdentity } from "../lib/identity";
import { resolveEntryAction } from "../memory/actions";
import { resolveConfig } from "../config";
import { layerOf, readScopeWorkspaces, scopeWhereForRead } from "../lib/scope";
import { actorLabelNeedsLookup, lookupActorLabels, resolveActorLabel } from "../lib/actors";
import { isHeld, parseStoredTagsStrict } from "../quarantine/tags";
import { sliceWholeChars, stripLoneSurrogates } from "../text/chunk";
import { readStandingCaches, type StandingCacheConfig } from "../standing/cache";
import { currentValidityAt } from "../memory/validity";
import { checkEntryWriteBrake, checkStandingBrake, expensiveReadDenyResponse } from "../lib/expensive-read-firewall";

/**
 * Brain158: GET /standing read its rows with bare JSON.parse casts — a
 * string-form tags column ('" quarantine:instruction "') iterated as
 * characters and read as not held, so a held row showed its content
 * preview and could report firing; a hold tag padded past the producer
 * bound and a corrupt column (which threw the whole face) did the
 * same; a string-form vector_ids faked "indexed" by length; and the
 * 200-char preview slice split astral characters into lone surrogates.
 * Strict producer shape instead: an unverifiable tags column reads as
 * held (same as a recognized hold, brain152/153/157 calibre), only a
 * strict vector_ids list counts as indexed, and the preview is cut on
 * whole characters with stored lone surrogates stripped.
 */
export function standingRowFace(row: { tags: unknown; vector_ids: unknown; content: unknown }): {
  held: boolean; indexed: boolean; project: string | null; contentPreview: string;
} {
  const tags = parseStoredTagsStrict(row.tags);
  const held = tags === null || isHeld(tags);
  const vectorIds = parseStoredTagsStrict(row.vector_ids);
  const projectTag = tags?.find(t => t.startsWith("project:"));
  return {
    held,
    indexed: vectorIds !== null && vectorIds.length > 0,
    project: projectTag ? stripLoneSurrogates(projectTag.slice("project:".length)) : null,
    contentPreview: typeof row.content === "string"
      ? sliceWholeChars(stripLoneSurrogates(row.content), 200)
      : "",
  };
}

export async function handleStandingRoutes(
  request: Request,
  url: URL,
  env: Env,
  ctx: ExecutionContext,
): Promise<Response | null> {
  // GET /standing — every standing:active row in the readable scope, with why it does or does not
  // fire (Design 2.12). One D1 statement plus one bulk KV read (readStandingCaches, isolate-memoed).
  if (url.pathname === "/standing" && request.method === "GET") {
    const auth = await requireIdentity(request, env);
    if (auth instanceof Response) return auth;
    const identity = auth;
    const workspace = readWorkspaceParam(url);
    if (workspace instanceof Response) return workspace;
    const team = readTeamQueryParam(url, identity, workspace);
    if (team instanceof Response) return team;

    // Firewall (registry: expensive-read brake): instr(lower(tags), …)
    // cannot use a tag index, so the query below visits every scoped
    // entry before its LIMIT, then bulk-reads standing caches. One
    // member token looping it burns D1 reads at reconnect rate and IP
    // rotation does not help. Per-identity, after parameter validation
    // (bad parameters do not burn allowance), ahead of config/cache/scan.
    if (!checkStandingBrake(identity.userId)) return expensiveReadDenyResponse();

    const cfg = await resolveConfig(env);
    const readScope = { layer: workspace, teamId: team };
    const scope = scopeWhereForRead(identity, readScope);
    // A deprecated or ended row (a contradiction's loser, or one whose window closed) keeps whatever
    // other tags it had, including standing:active — excluded here exactly as the cache build
    // excludes it (Design 2.4), so this list only shows what a person would still call standing.
    // validity: current: matches the cache build's own filter (Design 2.4/2.6)
    const { results } = await env.DB.prepare(
      `SELECT id, content, tags, created_at, workspace_id, actor_id, vector_ids FROM entries
        WHERE instr(lower(tags), '"standing:active"') > 0 AND tags NOT LIKE '%"status:deprecated"%'
          AND ${currentValidityAt("", "?")} AND ${scope.clause}
        ORDER BY created_at ASC, id ASC LIMIT ?`,
    ).bind(Date.now(), ...scope.bindings, cfg.STANDING_MAX * 2).all();
    const rows = results as { id: string; content: string; tags: string; created_at: number; workspace_id: string; actor_id: string; vector_ids: string }[];

    const workspaceIds = readScopeWorkspaces(identity, readScope);
    const caches = await readStandingCaches(env, ctx, cfg as StandingCacheConfig, workspaceIds);
    const cachedIds = new Set(caches.flatMap(c => c.items.map(i => i.id)));

    // over_limit is decided per workspace: the cache build keeps only the STANDING_MAX oldest rows
    // OF THAT WORKSPACE (Design 2.4's ORDER BY created_at ASC LIMIT), never a cross-workspace rank.
    const rankInWorkspace = new Map<string, number>();
    const seenPerWorkspace = new Map<string, number>();
    for (const row of rows) {
      const n = seenPerWorkspace.get(row.workspace_id) ?? 0;
      rankInWorkspace.set(row.id, n);
      seenPerWorkspace.set(row.workspace_id, n + 1);
    }

    const companyRows = rows.filter(r => layerOf(identity, r.workspace_id) === "company");
    // Firewall (registry: expensive-read brake): own/legacy rows
    // resolve their label without the map (actorLabelNeedsLookup),
    // so only ids whose label comes from users are looked up — a
    // page of only own rows paid a users D1 read per call.
    const labelMap = await lookupActorLabels(env, companyRows
      .map(r => r.actor_id ?? "")
      .filter(id => actorLabelNeedsLookup(id, { viewerId: identity.userId })));

    return json({
      ok: true,
      // The workspace's configured cap on active standing rows (Design 2.4's
      // gate on the cache build, the same one that decides over_limit just
      // above) - the dashboard cites this number rather than typing one in.
      max: cfg.STANDING_MAX,
      standing: rows.map(row => {
        const face = standingRowFace(row);
        const held = face.held;
        const firing = !held && cachedIds.has(row.id);
        const rank = rankInWorkspace.get(row.id) ?? 0;
        const indexed = face.indexed;
        const reason = firing
          ? undefined
          : held
            ? "held" as const
            : rank >= cfg.STANDING_MAX
              ? "over_limit" as const
              : !indexed
                ? "not_indexed_yet" as const
                : "pending_refresh" as const;
        return {
          id: row.id,
          content: face.contentPreview,
          created_at: row.created_at,
          project: face.project,
          workspace: layerOf(identity, row.workspace_id),
          actor_name: layerOf(identity, row.workspace_id) === "company"
            ? resolveActorLabel(row.actor_id ?? "", labelMap, { viewerId: identity.userId })
            : null,
          firing,
          ...(reason ? { reason } : {}),
        };
      }),
    });
  }

  // POST /standing/stop — removes standing:active only, versioned and undoable (Design 2.2).
  if (url.pathname === "/standing/stop" && request.method === "POST") {
    const auth = await requireIdentity(request, env);
    if (auth instanceof Response) return auth;

    let body: { id?: unknown };
    try { body = await request.json(); } catch { return json({ ok: false, error: "Invalid JSON" }, 400); }
    if (body === null || typeof body !== "object" || Array.isArray(body)) return json({ ok: false, error: "Invalid JSON" }, 400);
    if (body.id !== undefined && typeof body.id !== "string") return json({ ok: false, error: "id must be a string" }, 400);
    if (!(body.id as string | undefined)?.trim()) return json({ ok: false, error: "id is required" }, 400);

    // Firewall (registry: expensive-read brake): review-action
    // writes (snapshot + update + prune batch plus audit row) were
    // left unbraked when the entry-write faces were braked. Shared
    // entry-write bucket, after parameter validation so bad params
    // do not burn allowance.
    if (!checkEntryWriteBrake(auth.userId)) return expensiveReadDenyResponse();

    const result = await resolveEntryAction(env, ctx, auth, (body.id as string).trim(), "stop_standing", undefined, { actorId: auth.userId, channel: "rest" });
    if (!result.ok) return json({ ok: false, error: result.error }, result.status);
    return json({ ok: true, id: result.id });
  }

  return null;
}
