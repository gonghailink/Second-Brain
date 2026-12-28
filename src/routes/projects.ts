import type { Env } from "../env";
import { json, readTeamQueryParam, readWorkspaceParam } from "../lib/http";
import { requireIdentity, type Identity } from "../lib/identity";
import { adminAuditEvent } from "../lib/admin-audit";
import { layerOf, readScopeWorkspaces, scopeWhereForRead } from "../lib/scope";
import {
  InvalidProjectInputError,
  ProjectNotFoundError,
  SlugTakenError,
  PROJECT_SLUG_RE,
  createProject,
  deleteProject,
  getProject,
  listProjects,
  updateProject,
  validateProjectCreate,
  validateProjectPatch,
  type ProjectPatch,
  type ProjectRow,
} from "../projects/registry";
import { PROJECT_TAG_PREFIX, echoProjectSlug } from "../tags/system";
import { parseStoredTags } from "../quarantine/tags";
import { writeContextFor } from "./capture";
import { checkEntryWriteBrake, checkProjectCountsBrake, isEntryWriteBlocked, expensiveReadDenyResponse } from "../lib/expensive-read-firewall";

const PROJECT_PATH = /^\/projects\/([^/]+)$/;
/** Rows the counts scan may read; past it the tally is flagged approximate. */
const COUNTS_SCAN_LIMIT = 5000;

const truthy = (raw: string | null) => raw === "1" || raw === "true";
// Workspace ids never contain "/" and slugs cannot, so this key is unambiguous.
const countKey = (workspaceId: string, slug: string) => `${workspaceId}/${slug}`;

function view(identity: Identity, row: ProjectRow, count?: number) {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    aliases: row.aliases,
    status: row.status,
    workspace_id: row.workspace_id,
    layer: layerOf(identity, row.workspace_id),
    created_at: row.created_at,
    updated_at: row.updated_at,
    ...(count === undefined ? {} : { count }),
  };
}

/** Domain validation failures map to the status the contract names; anything else is a real fault. */
function failure(e: unknown): Response {
  if (e instanceof InvalidProjectInputError) return json({ ok: false, error: e.message }, 400);
  if (e instanceof SlugTakenError) return json({ ok: false, error: e.message }, 409);
  if (e instanceof ProjectNotFoundError) return json({ ok: false, error: e.message }, 404);
  throw e;
}

/**
 * Memberships per (workspace, slug) in ONE statement: the partial index holds only
 * entries that carry a project: tag, so this reads members, never the whole corpus.
 * Alias-matched entries are deliberately not counted.
 */
async function tallyMembers(env: Env, identity: Identity, opts: { layer?: "personal" | "company"; teamId?: string }) {
  const scope = scopeWhereForRead(identity, opts);
  const scan = (hint: string) => env.DB.prepare(
    `SELECT workspace_id, tags FROM entries${hint}
      WHERE ${scope.clause} AND instr(lower(tags), '"project:') > 0
      LIMIT ${COUNTS_SCAN_LIMIT}`,
  ).bind(...scope.bindings).all<{ workspace_id: string; tags: string }>();
  let results: { workspace_id: string; tags: string }[];
  try {
    ({ results } = await scan(" INDEXED BY idx_entries_project"));
  } catch (e) {
    // Just upgraded: the index is created after the projects table. Same scan, no hint.
    if (!/no such index: idx_entries_project/i.test(String((e as Error)?.message ?? e))) throw e;
    ({ results } = await scan(""));
  }

  const counts = new Map<string, number>();
  for (const row of results) {
    // Brain183: bounded producer-shape rebuild -- the bare parse
    // whole-parsed an oversized column per scanned row and let
    // lone-surrogate/oversized slugs into the counts.
    const tags = parseStoredTags(row.tags);
    if (tags === null) continue;
    const slugs = new Set<string>();
    for (const tag of tags) {
      const t = tag.trim().toLowerCase();
      if (t.startsWith(PROJECT_TAG_PREFIX)) slugs.add(t.slice(PROJECT_TAG_PREFIX.length));
    }
    for (const slug of slugs) {
      const key = countKey(row.workspace_id, slug);
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
  }
  return { counts, approximate: results.length >= COUNTS_SCAN_LIMIT };
}

/**
 * The workspace a PATCH/DELETE addresses. Explicit workspace/team params resolve exactly
 * as a capture's would. Without them the slug must be unambiguous among the caller's
 * readable rows, so a company project is editable without restating its layer.
 */
type TargetWorkspace =
  | { workspaceId: string }
  // paidRead: the refusal cost a config/registry read, so it counts
  // against the entry-write brake (see the PATCH/DELETE faces below);
  // a cheap parameter refusal paid nothing and burns no allowance.
  | { response: Response; paidRead: boolean };

async function targetWorkspace(env: Env, identity: Identity, url: URL, slug: string): Promise<TargetWorkspace> {
  const workspace = url.searchParams.get("workspace") ?? undefined;
  const team = url.searchParams.get("team") ?? undefined;
  if (workspace !== undefined && workspace !== "personal" && workspace !== "company") {
    return { response: json({ ok: false, error: 'workspace must be "personal" or "company"' }, 400), paidRead: false };
  }
  if (workspace !== undefined || team !== undefined) {
    // A bare team implies the company layer.
    const writeCtx = await writeContextFor(env, identity, workspace ?? "company", team);
    return writeCtx instanceof Response
      ? { response: writeCtx, paidRead: true }
      : { workspaceId: writeCtx.workspaceId };
  }
  const rows = await getProject(env.DB, readScopeWorkspaces(identity), slug);
  if (rows.length === 0) return { response: json({ ok: false, error: `unknown project "${slug}"` }, 404), paidRead: true };
  if (rows.length > 1) {
    return { response: json({ ok: false, error: `project "${slug}" exists in more than one workspace; pass workspace (and team)` }, 400), paidRead: true };
  }
  return { workspaceId: rows[0].workspace_id };
}

/**
 * Firewall (registry: expensive-read brake): the project write
 * faces resolve their target ahead of the entry-write brake —
 * PATCH/DELETE pay a getProject registry read for an unknown or
 * ambiguous slug, POST pays a resolveConfig KV read in
 * writeContextFor — and the no-work answers returned before the
 * brake, so looping invented slugs burned a read per call and the
 * bucket never spent. Peek a spent bucket before the resolution
 * read; count paid-read refusals against the shared bucket (same
 * calibre as the target-row miss brake). Returns the response to
 * send, or null to proceed.
 */
function peekProjectWrite(userId: string): Response | null {
  return isEntryWriteBlocked(userId) ? expensiveReadDenyResponse() : null;
}

function countProjectWriteMiss(userId: string, response: Response): Response {
  return checkEntryWriteBrake(userId) ? response : expensiveReadDenyResponse();
}

function decodeSlug(raw: string): string | Response {
  let slug: string;
  try { slug = decodeURIComponent(raw); } catch { slug = raw; }
  if (!PROJECT_SLUG_RE.test(slug)) {
    return json({ ok: false, error: `invalid project id "${echoProjectSlug(slug)}": must match [a-z0-9][a-z0-9_-]{0,63}` }, 400);
  }
  return slug;
}

export async function handleProjectsRoutes(
  request: Request,
  url: URL,
  env: Env,
  ctx: ExecutionContext,
): Promise<Response | null> {
  const isCollection = url.pathname === "/projects";
  const item = PROJECT_PATH.exec(url.pathname);
  if (!isCollection && !item) return null;

  // GET /projects
  if (isCollection && request.method === "GET") {
    const auth = await requireIdentity(request, env);
    if (auth instanceof Response) return auth;
    const layer = readWorkspaceParam(url);
    if (layer instanceof Response) return layer;
    const teamId = readTeamQueryParam(url, auth, layer);
    if (teamId instanceof Response) return teamId;
    const readOpts = { layer, teamId };
    const withCounts = truthy(url.searchParams.get("counts"));
    // Firewall (registry: expensive-read brake): counts=1 tallies up to
    // COUNTS_SCAN_LIMIT project-tagged rows per call and had no brake —
    // the same 5,000-row scan /tags?counts=1 was braked for, left open
    // here. The plain list was left unbraked then, but listProjects has
    // no LIMIT: every project row in scope is read back per call, and
    // project rows are member-creatable, so a large scope costs its
    // whole project count in D1 rows per call. Both faces now ride the
    // project-counts bucket (MCP list_projects too), checked after
    // parameter validation and ahead of the list/tally, so rotating
    // plain/counts/REST/MCP cannot multiply the allowance.
    if (!checkProjectCountsBrake(auth.userId)) return expensiveReadDenyResponse();

    const rows = await listProjects(env.DB, readScopeWorkspaces(auth, readOpts), {
      includeArchived: truthy(url.searchParams.get("include_archived")),
    });
    if (!withCounts) {
      return json({ projects: rows.map(r => view(auth, r)) });
    }
    const { counts, approximate } = await tallyMembers(env, auth, readOpts);
    return json({
      projects: rows.map(r => view(auth, r, counts.get(countKey(r.workspace_id, r.id)) ?? 0)),
      ...(approximate ? { counts_approximate: true } : {}),
    });
  }

  // POST /projects
  if (isCollection && request.method === "POST") {
    const auth = await requireIdentity(request, env);
    if (auth instanceof Response) return auth;
    let body: { id?: unknown; name?: unknown; description?: unknown; aliases?: unknown; workspace?: unknown; team?: unknown };
    try { body = await request.json(); } catch { return json({ ok: false, error: "Invalid JSON" }, 400); }
    if (body === null || typeof body !== "object" || Array.isArray(body)) return json({ ok: false, error: "Invalid JSON" }, 400);
    if (body.workspace !== undefined && body.workspace !== "personal" && body.workspace !== "company") {
      return json({ ok: false, error: 'workspace must be "personal" or "company"' }, 400);
    }
    // Firewall (registry: expensive-read brake): field validation
    // used to run only inside createProject — after writeContextFor
    // paid a config KV read and the brake was counted — so looping
    // a garbage name/id/aliases burned config reads and allowance
    // for a no-work 400. Validate pure input (and the team shape
    // readTeamParam would refuse) ahead of every paid read; bad
    // params burn nothing (same calibre as connections ?type=).
    try {
      validateProjectCreate(body);
    } catch (e) {
      return failure(e);
    }
    if (body.team !== undefined && body.team !== null && (typeof body.team !== "string" || !body.team.trim())) {
      return json({ ok: false, error: "team must be a workspace id string" }, 400);
    }
    const peeked = peekProjectWrite(auth.userId);
    if (peeked) return peeked;
    const writeCtx = await writeContextFor(env, auth, body.workspace, body.team);
    if (writeCtx instanceof Response) return countProjectWriteMiss(auth.userId, writeCtx);

    // Firewall (registry: registry-write brake): project create
    // writes a D1 row plus an audit event and had no brake — one
    // token looping fresh slugs burns D1 writes at reconnect
    // rate. Shared entry-write bucket, checked after parameter
    // and workspace validation, before the insert.
    if (!checkEntryWriteBrake(auth.userId)) return expensiveReadDenyResponse();

    try {
      const row = await createProject(env.DB, writeCtx.workspaceId, {
        id: body.id as string | undefined,
        name: body.name as string,
        description: body.description as string | undefined,
        aliases: body.aliases as string[] | undefined,
      });
      adminAuditEvent(env, ctx, { actorId: auth.userId, workspaceId: row.workspace_id, event: "project_created", payload: { slug: row.id } });
      return json({ ok: true, project: view(auth, row) }, 201);
    } catch (e) {
      return failure(e);
    }
  }

  // PATCH /projects/:slug
  if (item && request.method === "PATCH") {
    const auth = await requireIdentity(request, env);
    if (auth instanceof Response) return auth;
    const slug = decodeSlug(item[1]);
    if (slug instanceof Response) return slug;
    let body: ProjectPatch;
    try { body = await request.json(); } catch { return json({ ok: false, error: "Invalid JSON" }, 400); }
    if (body === null || typeof body !== "object" || Array.isArray(body)) return json({ ok: false, error: "Invalid JSON" }, 400);
    // Only the four editable fields count; anything else in the body is ignored.
    const rawPatch: ProjectPatch = {};
    for (const key of ["name", "description", "aliases", "status"] as const) {
      if (body[key] !== undefined) (rawPatch as Record<string, unknown>)[key] = body[key];
    }
    // Firewall (registry: expensive-read brake): patch validation
    // used to run only inside updateProject — after targetWorkspace
    // paid a registry D1 read and the brake was counted — so a
    // garbage status/name/aliases (or an empty patch) on any slug
    // burned a registry read and allowance, and answered 404 for
    // an unknown slug instead of the 400 it was. Validate ahead of
    // the resolution read; bad params burn nothing.
    let patch: ProjectPatch;
    try {
      patch = validateProjectPatch(rawPatch);
    } catch (e) {
      return failure(e);
    }
    const peeked = peekProjectWrite(auth.userId);
    if (peeked) return peeked;
    const resolved = await targetWorkspace(env, auth, url, slug);
    if ("response" in resolved) {
      return resolved.paidRead ? countProjectWriteMiss(auth.userId, resolved.response) : resolved.response;
    }
    const target = resolved.workspaceId;
    // Firewall (registry: registry-write brake): same bucket and
    // order as create — after target resolution, before the write.
    if (!checkEntryWriteBrake(auth.userId)) return expensiveReadDenyResponse();
    try {
      const row = await updateProject(env.DB, target, slug, patch);
      adminAuditEvent(env, ctx, { actorId: auth.userId, workspaceId: row.workspace_id, event: "project_updated", payload: { slug, fields: Object.keys(patch) } });
      return json({ ok: true, project: view(auth, row) });
    } catch (e) {
      return failure(e);
    }
  }

  // DELETE /projects/:slug
  if (item && request.method === "DELETE") {
    const auth = await requireIdentity(request, env);
    if (auth instanceof Response) return auth;
    const slug = decodeSlug(item[1]);
    if (slug instanceof Response) return slug;
    const peeked = peekProjectWrite(auth.userId);
    if (peeked) return peeked;
    const resolved = await targetWorkspace(env, auth, url, slug);
    if ("response" in resolved) {
      return resolved.paidRead ? countProjectWriteMiss(auth.userId, resolved.response) : resolved.response;
    }
    const target = resolved.workspaceId;

    // Firewall (registry: registry-write brake): same bucket and
    // order as create — after target resolution, before the write.
    if (!checkEntryWriteBrake(auth.userId)) return expensiveReadDenyResponse();

    if (!(await deleteProject(env.DB, target, slug))) return json({ ok: false, error: `unknown project "${slug}"` }, 404);
    adminAuditEvent(env, ctx, { actorId: auth.userId, workspaceId: target, event: "project_deleted", payload: { slug } });
    return json({ ok: true, deleted: true });
  }

  // Anonymous callers are refused first, so they learn nothing about the methods.
  const auth = await requireIdentity(request, env);
  if (auth instanceof Response) return auth;
  const allow = isCollection ? "GET, POST" : "PATCH, DELETE";
  const response = json({ ok: false, error: `Use ${allow.replace(", ", " or ")} here` }, 405);
  response.headers.set("Allow", allow);
  return response;
}
