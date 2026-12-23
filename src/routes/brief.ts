import type { Env } from "../env";
import { json, readWorkspaceParam, readTeamQueryParam } from "../lib/http";
import { requireIdentity } from "../lib/identity";
import { readResurfaceState, withDismissed, writeResurfaceState } from "../runtime/resurface-state";
import { computeBrief, computeLeanBrief } from "../brief/compute";
import { readProjectParam } from "./project-param";
import { checkBriefBrake, checkEntryWriteBrake, isBriefBlocked, expensiveReadDenyResponse } from "../lib/expensive-read-firewall";

export async function handleBriefRoutes(request: Request, url: URL, env: Env, ctx: ExecutionContext): Promise<Response | null> {
  if (url.pathname === "/resurface/dismiss" && request.method === "POST") {
    const auth = await requireIdentity(request, env);
    if (auth instanceof Response) return auth;
    let body: { id?: unknown };
    try { body = await request.json(); } catch { return json({ ok: false, error: "Invalid JSON" }, 400); }
    if (body === null || typeof body !== "object" || Array.isArray(body)) return json({ ok: false, error: "Invalid JSON" }, 400);
    if (body.id !== undefined && typeof body.id !== "string") return json({ ok: false, error: "id must be a string" }, 400);
    if (!(body.id as string | undefined)?.trim()) return json({ ok: false, error: "id is required" }, 400);
    // Firewall (registry: expensive-read brake): dismiss writes
    // KV resurface state per call and was left unbraked when the
    // entry-write faces were braked. Shared entry-write bucket,
    // after parameter validation so bad params do not burn
    // allowance.
    if (!checkEntryWriteBrake(auth.userId)) return expensiveReadDenyResponse();
    const workspaceKey = auth.personalWorkspaceId;
    const state = await readResurfaceState(env, workspaceKey);
    await writeResurfaceState(env, workspaceKey, withDismissed(state, (body.id as string).trim()));
    return json({ ok: true });
  }
  if (url.pathname !== "/brief" || request.method !== "GET") return null;
  const auth = await requireIdentity(request, env);
  if (auth instanceof Response) return auth;
  // ?lean=1 is the session-start hook's read: due and open commitments only, no resurface, topics
  // or activity, so it touches only the rows those queues hold. It honours ?workspace= and ?team=.
  if (url.searchParams.get("lean") === "1") {
    const layer = readWorkspaceParam(url);
    if (layer instanceof Response) return layer;
    const teamId = readTeamQueryParam(url, auth, layer);
    if (teamId instanceof Response) return teamId;
    // Firewall (registry: expensive-read brake): project resolution
    // pays a registry read ahead of the brief brake, so a spent
    // bucket still burned it per looped call. Peek first; counts
    // nothing.
    if (isBriefBlocked(auth.userId)) return expensiveReadDenyResponse();
    const projectRows = await readProjectParam(env, auth, url, { layer, teamId });
    if (projectRows instanceof Response) return projectRows;
    // Firewall (registry: expensive-read brake): REST /brief runs the
    // same multi-query brief computation the MCP brief tool was braked
    // for, but this face was left unbraked — one member token looping
    // it (or rotating REST/MCP) burned D1 reads at reconnect rate.
    // Shares the MCP brief bucket; checked after parameter validation
    // (bad input burns no allowance), ahead of the computation.
    if (!checkBriefBrake(auth.userId)) return expensiveReadDenyResponse();
    return json(await computeLeanBrief(env, ctx, auth, projectRows, layer, teamId));
  }
  // Firewall (registry: expensive-read brake): same spent-bucket
  // parse-read precheck as the lean branch above.
  if (isBriefBlocked(auth.userId)) return expensiveReadDenyResponse();
  const projectRows = await readProjectParam(env, auth, url);
  if (projectRows instanceof Response) return projectRows;
  if (!checkBriefBrake(auth.userId)) return expensiveReadDenyResponse();
  // reveal_held (5.8/P7 follow-up, R21 review): REST auth is one bearer token per user with no
  // separate dashboard-session concept, so a held item's own text stays back unless the caller
  // opts in explicitly and by name -- never on by default, and never conflated with `preview`
  // above (an unrelated dry-run flag). No current caller sends this; a future dashboard "reveal"
  // action (S4) is the only one that should.
  const revealHeld = url.searchParams.get("reveal_held") === "1";
  return json(await computeBrief(env, auth, url.searchParams.get("preview") === "1", projectRows, revealHeld));
}
