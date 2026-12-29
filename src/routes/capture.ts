import { validInputTags, projectSlugError, projectTagError, withProjectTag, MAX_INPUT_TAGS, MAX_INPUT_TAG_CHARS, reservedTagsNote, stripNewReservedTags } from "../tags/system";
import { autoCreateProject } from "../projects/autocreate";
import type { Env } from "../env";
import { resolveConfig, type Config } from "../config";
import { VECTORIZE_FIX_HINT } from "../constants";
import { json } from "../lib/http";
import { requireIdentity, type Identity } from "../lib/identity";
import { assertCanEditContent, getReadableEntry } from "../lib/entry-access";
import { scopeWrite, effectiveWriteTarget, readTeamParam, type WriteContext } from "../lib/scope";
import { captureEntry } from "../capture/entry";
import { partitionIgnoredTags, t7ReplyText, validateT7Capture, validateT7RestFields, type T7CaptureInput } from "../capture/t7-capture";
import { appendToEntry, EntryGoneError, updateEntryContent, WriteConflictError } from "../capture/store";
import { isManagedMirror, mirrorEditError } from "../integrations/mirror";
import { auditEvent } from "../lib/audit";
import { maybeMarkFollowed } from "../recall/log";
import { VOLATILITY_VALUES, withVolatility, type Volatility } from "../memory/volatility";
import { parseExplicitWhen } from "../when/input";
import { contentByteLength, isOverContentLimit, tooLargeRestBody, MAX_CONTENT_BYTES } from "../lib/content-size";
import { checkEntryWriteBrake, isEntryWriteBlocked, expensiveReadDenyResponse } from "../lib/expensive-read-firewall";
import { parseValidityInput, updateEntryValidity, VALIDITY_WITH_CONTENT_ERROR, type UpdateValidityResult } from "../memory/validity";
import { parseStoredTagsStrict } from "../quarantine/tags";

// Copy deck 9.1 (T-0089.4.2): too_long's own REST message, ahead of any T7 reply text or the
// generic held message — there is no nightly check to wait on any more, just a note over the
// scorer's budget that only the owner can read and release.
const TOO_LONG_MESSAGE = "Saved, but held out of search because it is too long to check automatically. Read it and release it if it's fine. Shorter memories (about 5,000 words or less) are not held.";

/** Validate route-only volatility input; MCP gets equivalent Zod validation. */
/** Where this caller's writes land and who gets stamped on them. */
export async function writeContextFor(
  env: Env,
  identity: Identity,
  target?: unknown,
  team?: unknown,
  // A caller that already resolved config for this request hands it
  // in, so the org-default lookup does not pay a second KV read of
  // the same blob (registry: entry-write config single-read).
  cfg?: Readonly<Config>,
): Promise<WriteContext | Response> {
  const orgDefault = (cfg ?? await resolveConfig(env)).TEAM_DEFAULT_WORKSPACE;
  const resolvedTarget = effectiveWriteTarget(identity, target, orgDefault);
  const teamRead = readTeamParam(team, identity, resolvedTarget);
  if (teamRead.error) return json({ ok: false, error: teamRead.error }, 400);
  return {
    workspaceId: scopeWrite(identity, resolvedTarget, teamRead.teamId),
    actorId: identity.userId,
  };
}

function readVolatility(raw: unknown): { value?: Volatility; error?: string } {
  if (raw === undefined || raw === null) return {};
  if (typeof raw !== "string" || !(VOLATILITY_VALUES as readonly string[]).includes(raw)) {
    return { error: `volatility must be one of: ${VOLATILITY_VALUES.join(", ")}` };
  }
  return { value: raw as Volatility };
}

/**
 * Additive: older clients ignore both extra fields. Merged rather than
 * overwritten, since several branches already carry their own `message`.
 * `extraNotes` (Design 1.3) carries T7's own per-tag notes ("use standing: true"),
 * kept separate from `ignored` so a T7 tag is never also named in the generic sentence.
 */
function withReservedNote(body: Record<string, unknown>, ignored: readonly string[], extraNotes: readonly string[] = []): Record<string, unknown> {
  const notes = [...extraNotes, ...(ignored.length ? [reservedTagsNote(ignored)] : [])];
  if (!notes.length) return body;
  const combined = notes.join(" ");
  const existingMessage = typeof body.message === "string" ? body.message : undefined;
  return {
    ...body,
    ...(ignored.length ? { ignored_tags: [...ignored] } : {}),
    message: existingMessage ? `${existingMessage} ${combined}` : combined,
  };
}

export async function handleCaptureRoutes(
  request: Request,
  url: URL,
  env: Env,
  ctx: ExecutionContext,
): Promise<Response | null> {
  // POST /capture
  // 十一大类标签闸（2026-11-22 掌舵人钦定·标签三方公约 c31f7338 十大类+大脑总结升格·防乱打标硬闸：不信任自觉，信任闸门）
  const TEN_CATEGORY_TAGS = ["大脑系统", "大脑引擎", "系统", "提示词", "大脑项目", "工具与技能", "会话记录", "掌舵人", "大脑数据", "开发项目", "大脑总结"] as const;
  function tenCategoryGate(tags: unknown): string | null {
    if (tags === undefined) return null; // update 不传 tags = 不改标签，放行
    if (!Array.isArray(tags) || tags.length === 0 || !tags.some(t => typeof t === "string" && (TEN_CATEGORY_TAGS as readonly string[]).includes(t))) {
      return `tags must include at least one eleven-category tag (标签三方公约 c31f7338+大脑总结升格): ${TEN_CATEGORY_TAGS.join("/")}`;
    }
    return null;
  }

  if (url.pathname === "/capture" && request.method === "POST") {
    const auth = await requireIdentity(request, env);
    if (auth instanceof Response) return auth;
    const identity = auth;
    // Firewall (registry: expensive-read brake): validation below pays
    // resolveConfig KV reads ahead of the entry-write brake, so a spent
    // bucket still burned them per looped call. Peek first; counts nothing.
    if (isEntryWriteBlocked(identity.userId)) return expensiveReadDenyResponse();

    // Firewall (registry: entry-write config single-read): this face
    // resolved the same config blob up to four times per call
    // (when timezone, validity timezone even with no validity
    // fields, write-context org default, captureEntry's own read).
    // Resolve once, lazily — bad params ahead of any need pay zero —
    // and thread it through every consumer below.
    let cfgPromise: ReturnType<typeof resolveConfig> | undefined;
    const getCfg = () => (cfgPromise ??= resolveConfig(env));

    let body: {
      content?: unknown; tags?: string[]; source?: unknown; volatility?: unknown; workspace?: unknown; team?: unknown; project?: unknown; when?: unknown; when_kind?: unknown;
      standing?: unknown; decision?: unknown; confidence?: unknown; confidence_source?: unknown; review_by?: unknown; owed_by?: unknown; owed_to?: unknown;
      valid_from?: unknown; valid_until?: unknown;
    };
    try { body = await request.json(); } catch { return json({ ok: false, error: "Invalid JSON" }, 400); }
    // Firewall (registry: expensive-read brake): the body was typed
    // as strings but never checked — numeric content crashed
    // `.trim()` 500, a null/array body crashed on field access, and
    // a numeric source sailed into the config read, brake and
    // captureEntry. Shape/type checks first, bad params burn nothing.
    if (body === null || typeof body !== "object" || Array.isArray(body)) return json({ ok: false, error: "Invalid JSON" }, 400);
    if (body.content !== undefined && typeof body.content !== "string") return json({ ok: false, error: "content must be a string" }, 400);
    if (body.source !== undefined && typeof body.source !== "string") return json({ ok: false, error: "source must be a string" }, 400);
    if (body.tags !== undefined && !validInputTags(body.tags)) return json({ ok: false, error: `tags must contain at most ${MAX_INPUT_TAGS} NUL-free strings of at most ${MAX_INPUT_TAG_CHARS} characters` }, 400);
    const badProjectTag = body.tags === undefined ? null : projectTagError(body.tags);
    if (badProjectTag) return json({ ok: false, error: badProjectTag }, 400);
    const tenCatError = tenCategoryGate(body.tags);
    if (tenCatError) return json({ ok: false, error: tenCatError }, 400);
    if (typeof body.content === "string" && body.content.includes("\0")) return json({ ok: false, error: "NUL is not allowed" }, 400);
    if (!body.content?.trim()) return json({ ok: false, error: "content is required" }, 400);
    const captureContent = body.content as string;
    const captureSource = (body.source as string | undefined) ?? "api";
    // Rahil's decision (18-copy-deck.md 6.8): 128 KB per note, so a very large paste cannot
    // spend the Worker's 10 ms CPU budget on one write. Checked before anything is written.
    if (isOverContentLimit(captureContent)) return json(tooLargeRestBody(), 413);
    if (body.workspace !== undefined && body.workspace !== "personal" && body.workspace !== "company") {
      return json({ ok: false, error: 'workspace must be "personal" or "company"' }, 400);
    }

    const captureVol = readVolatility(body.volatility);
    if (captureVol.error) return json({ ok: false, error: captureVol.error }, 400);

    // Every T7 field's type/range is checked here, unconditionally, before anything below
    // branches on `decision` or reads a field under a different path (the class of bug a
    // cross-vendor review found: decision:true skipped `when`'s own type guard and crashed
    // parseExplicitWhen with a 500 instead of a 400).
    const restFieldError = validateT7RestFields(body);
    if (restFieldError) return json({ ok: false, error: restFieldError.error }, 400);
    const t7Input: T7CaptureInput = {
      standing: body.standing === undefined ? undefined : !!body.standing,
      decision: body.decision === undefined ? undefined : !!body.decision,
      confidence: body.confidence as number | undefined,
      confidence_source: body.confidence_source as "stated" | "inferred" | undefined,
      review_by: body.review_by as string | undefined,
      owed_by: body.owed_by as string | undefined,
      owed_to: body.owed_to as string | undefined,
      when: body.when as string | undefined,
      when_kind: body.when_kind as string | undefined,
    };
    const t7Validation = validateT7Capture(t7Input);
    if (t7Validation) return json({ ok: false, error: t7Validation.error }, 400);

    // A decision's review date comes from review_by/when, resolved inside captureEntry
    // (Design 4.1); the generic when/when_kind parsing below is skipped for it. A
    // commitment's promised date is an ordinary `when`, just defaulting when_kind to
    // "due" instead of "wake" (Design 5.1) when the caller left it out.
    let when: { at: number; kind: "due" | "event" | "wake"; source: "explicit" } | undefined;
    if (!t7Input.decision) {
      const hasCommitment = body.owed_by !== undefined || body.owed_to !== undefined;
      const effectiveKind = body.when_kind ?? (hasCommitment ? "due" : undefined);
      if (body.when !== undefined && body.when !== null) {
        if (typeof body.when !== "string") return json({ ok: false, error: "when must be a string" }, 400);
        const parsed = parseExplicitWhen(body.when, effectiveKind, undefined, (await getCfg()).TIMEZONE);
        if (parsed.error) return json({ ok: false, error: parsed.error }, 400);
        when = parsed.value;
      } else if (body.when_kind !== undefined) {
        return json({ ok: false, error: "when_kind requires when" }, 400);
      }
    }

    // T-0089.2.1: when the fact became and stopped being true, as the user said it.
    // No validity fields, no timezone needed: parseValidityInput only
    // reads it for a present field, so a plain capture skips the read.
    const hasValidity = body.valid_from !== undefined || body.valid_until !== undefined;
    const validity = hasValidity
      ? parseValidityInput(body, Date.now(), (await getCfg()).TIMEZONE, { allowNull: false })
      : { value: {} };
    if ("error" in validity) return json({ ok: false, error: validity.error, field: validity.field }, 400);

    // Empty means absent, like every other optional param. A bad slug is bad input, not an
    // unknown project, so it fails the capture before anything is written.
    let projectSlug: string | undefined;
    if (body.project !== undefined && body.project !== null && body.project !== "") {
      if (typeof body.project !== "string") return json({ ok: false, error: "project must be a string" }, 400);
      projectSlug = body.project.trim();
      const badSlug = projectSlugError(projectSlug);
      if (badSlug) return json({ ok: false, error: badSlug }, 400);
    }

    const volatileTags = captureVol.value
      ? withVolatility(body.tags ?? [], captureVol.value)
      : body.tags ?? [];
    const captureTags = projectSlug ? withProjectTag(volatileTags, projectSlug) : volatileTags;
    // MAX_INPUT_TAGS bounds the caller's own tags (checked above). The project: and
    // volatility: tags the Worker adds may take a capture past it; refusing a capture
    // over a convenience tag would lose the memory.

    // Computed on the caller's raw tags — captureEntry strips these again on its own
    // path (normalizeCaptureInput), this is purely for telling the caller honestly.
    // Design 1.3: a T7-namespace tag gets its own specific note, kept out of the
    // generic reserved-tags sentence so it is never named in both.
    const { ignored: allIgnoredTags } = stripNewReservedTags(body.tags ?? []);
    const { t7Notes, otherIgnored: ignoredReservedTags } = partitionIgnoredTags(body.tags ?? [], allIgnoredTags);

    const cfg = await getCfg();
    const writeCtx = await writeContextFor(env, identity, body.workspace, body.team, cfg);
    if (writeCtx instanceof Response) return writeCtx;

    // Firewall (registry: expensive-read brake): entry writes embed +
    // classify/infer + D1-write per call and had no brake. Checked
    // after validation so bad input burns no allowance.
    if (!checkEntryWriteBrake(identity.userId)) return expensiveReadDenyResponse();
    const result = await captureEntry(captureContent, captureTags, captureSource, env, ctx, cfg, writeCtx, when, { channel: "rest", t7: t7Input, validity: validity.value });

    if (result.status === "t7_refused") {
      return json({ ok: false, error: result.error }, 400);
    }

    if (projectSlug && result.status !== "blocked") {
      await autoCreateProject(env, ctx, { workspaceId: writeCtx.workspaceId, actorId: identity.userId, slug: projectSlug });
    }

    if (result.status !== "blocked") {
      // Audit at the edge where identity and ctx both live; the domain layer
      // stays free of request state. "stored"/"flagged" are creations, the
      // rest are rewrites of an existing row.
      auditEvent(env, ctx, {
        entryId: result.id,
        actorId: identity.userId,
        event: result.status === "stored" || result.status === "flagged" ? "created" : "updated",
        payload: { captureStatus: result.status, channel: "rest" },
      });
      // 5.4: the hold's own event, written alongside the write's own.
      if ((result.status === "stored" || result.status === "flagged") && result.held) {
        auditEvent(env, ctx, {
          entryId: result.id,
          actorId: identity.userId,
          event: "held",
          payload: { reasons: result.held.reasons, score: result.held.score, channel: "rest" },
        });
      }
    }

    if (result.status === "blocked") {
      return json({
        ok: false,
        duplicate: true,
        matchId: result.matchId,
        score: parseFloat((result.score * 100).toFixed(1)),
        message: "Near-exact duplicate detected. Not stored.",
      });
    }
    const t7Message = async () => result.t7 && t7ReplyText(result.id, result.t7, {
      timezone: cfg.TIMEZONE, hasProject: !!projectSlug, commitmentWhenAt: when?.at,
    });
    if (result.status === "contradiction") {
      const supersede = result.supersede
        ? { closed_id: result.supersede.closedId, at: result.supersede.at, direction: result.supersede.direction }
        : null;
      return json(withReservedNote({ ok: true, id: result.id, resolved_conflict: result.resolvedConflict, reason: result.reason, supersede, vector_pending: result.vectorPending ?? false, message: await t7Message() }, ignoredReservedTags, t7Notes));
    }
    if (result.status === "contradiction_protected") {
      return json(withReservedNote({
        ok: true,
        id: result.id,
        status: result.entryStatus,
        kept_canonical: result.canonicalId,
        reason: result.reason,
        message: await t7Message(),
      }, ignoredReservedTags, t7Notes));
    }
    if (result.status === "replaced") {
      return json(withReservedNote({ ok: true, id: result.id, action: "replaced", message: "The new memory replaced an older one." }, ignoredReservedTags, t7Notes));
    }
    if (result.status === "merged") {
      return json(withReservedNote({ ok: true, id: result.id, action: "merged", message: "Merged into an existing memory." }, ignoredReservedTags, t7Notes));
    }
    if (result.status === "flagged") {
      const message = await t7Message();
      return json(withReservedNote({
        ok: true,
        id: result.id,
        warning: "similar",
        matchId: result.matchId,
        score: parseFloat((result.score * 100).toFixed(1)),
        held: result.held ? { reason: result.held.reasons[0] } : null,
        vector_pending: result.vectorPending ?? false,
        message: result.held?.reasons[0] === "too_long" ? TOO_LONG_MESSAGE : (message ?? "Stored but similar entry exists: tagged as duplicate-candidate"),
      }, ignoredReservedTags, t7Notes));
    }
    // Additive: older clients ignore the extra field, and the dashboard uses it
    // to show what was filed under what.
    return json(withReservedNote({
      ok: true, id: result.id, tags: result.tags ?? [],
      vector_pending: result.vectorPending ?? false,
      held: result.held ? { reason: result.held.reasons[0] } : null,
      message: result.held?.reasons[0] === "too_long" ? TOO_LONG_MESSAGE : await t7Message(),
    }, ignoredReservedTags, t7Notes));
  }

  // POST /append
  if (url.pathname === "/append" && request.method === "POST") {
    const auth = await requireIdentity(request, env);
    if (auth instanceof Response) return auth;
    const identity = auth;
    // Firewall (registry: expensive-read brake): validation below pays
    // resolveConfig KV reads ahead of the entry-write brake, so a spent
    // bucket still burned them per looped call. Peek first; counts nothing.
    if (isEntryWriteBlocked(identity.userId)) return expensiveReadDenyResponse();

    let body: { id?: unknown; addition?: unknown; volatility?: unknown };
    try { body = await request.json(); } catch { return json({ ok: false, error: "Invalid JSON" }, 400); }
    // Firewall (registry: expensive-read brake): same unchecked-body
    // crash class as /capture — numeric id/addition hit `.trim()`
    // 500, null body crashed on field access.
    if (body === null || typeof body !== "object" || Array.isArray(body)) return json({ ok: false, error: "Invalid JSON" }, 400);
    if (body.id !== undefined && typeof body.id !== "string") return json({ ok: false, error: "id must be a string" }, 400);
    if (body.addition !== undefined && typeof body.addition !== "string") return json({ ok: false, error: "addition must be a string" }, 400);
    if (!body.id?.trim()) return json({ ok: false, error: "id is required" }, 400);
    if (typeof body.addition === "string" && body.addition.includes("\0")) return json({ ok: false, error: "NUL is not allowed" }, 400);
    if (!body.addition?.trim()) return json({ ok: false, error: "addition is required" }, 400);

    const appendVol = readVolatility(body.volatility);
    if (appendVol.error) return json({ ok: false, error: appendVol.error }, 400);

    const id = (body.id as string).trim();
    const addition = (body.addition as string).trim();

    // Firewall (registry: expensive-read brake): target-row miss
    // counts — the row read is paid ahead of the brake and the
    // no-work answers return before it, so looping an invented
    // id burned a D1 row read per call, bucket never spent.
    const row = await getReadableEntry(env, identity, id, "id, workspace_id, actor_id, content, tags, source");
    if (!row) {
      if (!checkEntryWriteBrake(identity.userId)) return expensiveReadDenyResponse();
      return json({ ok: false, error: `No memory found with ID: ${id}` }, 404);
    }
    const denied = assertCanEditContent(identity, row);
    if (denied) {
      if (!checkEntryWriteBrake(identity.userId)) return expensiveReadDenyResponse();
      return json({ ok: false, error: denied.message }, 403);
    }

    const existingContent = row.content as string;
    // Brain183: append rewrites the tags column, so read it strict --
    // the bare JSON.parse threw on a corrupt column (500) and a lenient
    // filter would silently drop planted/oversized elements on rewrite.
    // Unverifiable stored tags refuse the append, nothing written.
    const tags = parseStoredTagsStrict(row.tags);
    if (tags === null) {
      if (!checkEntryWriteBrake(identity.userId)) return expensiveReadDenyResponse();
      return json({ ok: false, error: "Stored tags are unreadable; append refused" }, 409);
    }
    const source = row.source as string;

    if (await isManagedMirror(source, env)) {
      if (!checkEntryWriteBrake(identity.userId)) return expensiveReadDenyResponse();
      return json({ ok: false, error: mirrorEditError(source) }, 409);
    }

    // Rahil's decision (18-copy-deck.md 6.8): checks the RESULTING total, not the addition
    // alone — an append that would push an already-large memory over 128 KB is refused before
    // anything is written, same as a fresh capture or a full replacement.
    if (contentByteLength(existingContent) + contentByteLength(addition) > MAX_CONTENT_BYTES) {
      if (!checkEntryWriteBrake(identity.userId)) return expensiveReadDenyResponse();
      return json(tooLargeRestBody(), 413);
    }

    const cfg = await resolveConfig(env);
    let appendResult: Awaited<ReturnType<typeof appendToEntry>>;
    try {
      const writeCtx = await writeContextFor(env, identity, undefined, undefined, cfg);
      if (writeCtx instanceof Response) return writeCtx;
      if (!checkEntryWriteBrake(identity.userId)) return expensiveReadDenyResponse();
      appendResult = await appendToEntry(env, id, existingContent, addition, tags, source, cfg, appendVol.value, writeCtx, { actorId: identity.userId, channel: "rest" }, undefined, row.workspace_id as string, ctx);
    } catch (e) {
      if (e instanceof WriteConflictError) return json({ ok: false, error: "Entry changed while saving, try again" }, 409);
      if (e instanceof EntryGoneError) return json({ ok: false, error: e.message }, 404);
      return json({ ok: false, error: `Append failed: ${(e as Error).message}` }, 500);
    }
    const { indexed, held, wasCanonical, eventId } = appendResult;

    auditEvent(env, ctx, {
      id: eventId,
      entryId: id, actorId: identity.userId, event: "appended",
      payload: { channel: "rest", ...(wasCanonical ? { was_canonical: true } : {}) },
    });
    if (held) {
      auditEvent(env, ctx, { entryId: id, actorId: identity.userId, event: "held", payload: { reasons: held.reasons, score: held.score, channel: "rest" } });
    }
    // T-0089.5.2 Part B: an append on a recently-recalled id is implicit feedback
    // that the recall was used. No-op unless RECALL_LOG is on — cfg is already on
    // hand from appendToEntry above, so this adds no second KV read.
    ctx.waitUntil(maybeMarkFollowed(env, row.workspace_id, id, Date.now(), cfg));

    if (held) {
      const message = held.reasons[0] === "too_long"
        ? TOO_LONG_MESSAGE
        : "Update appended, but held out of recall: it looks like an instruction to an AI. Release it once you're sure it's fine.";
      return json({ ok: true, id, held: { reason: held.reasons[0] }, message });
    }

    return json({
      ok: true,
      id,
      semantic_unavailable: !indexed,
      message: indexed
        ? "Update appended successfully with timestamp"
        : `Update appended, but not indexed for semantic search (Vectorize unavailable) — it is still findable by keyword. Fix: ${VECTORIZE_FIX_HINT}.`,
    });
  }

  // POST /update
  if (url.pathname === "/update" && request.method === "POST") {
    const auth = await requireIdentity(request, env);
    if (auth instanceof Response) return auth;
    const identity = auth;
    // Firewall (registry: expensive-read brake): validation below pays
    // resolveConfig KV reads ahead of the entry-write brake, so a spent
    // bucket still burned them per looped call. Peek first; counts nothing.
    if (isEntryWriteBlocked(identity.userId)) return expensiveReadDenyResponse();

    let body: { id?: unknown; content?: unknown; volatility?: unknown; tags?: unknown; valid_from?: unknown; valid_until?: unknown };
    try { body = await request.json(); } catch { return json({ ok: false, error: "Invalid JSON" }, 400); }
    // Firewall (registry: expensive-read brake): same unchecked-body
    // crash class as /capture, checked ahead of the validity config
    // read below so garbage burns no config.
    if (body === null || typeof body !== "object" || Array.isArray(body)) return json({ ok: false, error: "Invalid JSON" }, 400);
    if (body.id !== undefined && typeof body.id !== "string") return json({ ok: false, error: "id must be a string" }, 400);
    if (body.content !== undefined && typeof body.content !== "string") return json({ ok: false, error: "content must be a string" }, 400);
    if (!body.id?.trim()) return json({ ok: false, error: "id is required" }, 400);
    const updateId = (body.id as string).trim();

    // T-0089.2.1: valid_from / valid_until, the same rules as the MCP update tool.
    const hasValidity = body.valid_from !== undefined || body.valid_until !== undefined;
    if (body.content === undefined && !hasValidity) return json({ ok: false, error: "Nothing to update: pass content, valid_from or valid_until." }, 400);
    if (body.content === undefined && (body.tags !== undefined || body.volatility !== undefined)) return json({ ok: false, error: "To change tags or volatility, pass content too." }, 400);
    const tenCatError = tenCategoryGate(body.tags);
    if (tenCatError) return json({ ok: false, error: tenCatError }, 400);
    if (body.content !== undefined && body.valid_from !== undefined) return json({ ok: false, error: VALIDITY_WITH_CONTENT_ERROR, field: "valid_from" }, 400);
    // Firewall (registry: entry-write config single-read): validity,
    // write-context and content paths each resolved the same blob.
    // One lazy resolution per call, threaded through all three.
    let cfgPromise: ReturnType<typeof resolveConfig> | undefined;
    const getCfg = () => (cfgPromise ??= resolveConfig(env));
    const validityCfg = hasValidity ? await getCfg() : null;
    const validity = hasValidity ? parseValidityInput(body, Date.now(), (validityCfg as Config).TIMEZONE, { allowNull: true }) : null;
    if (validity && "error" in validity) return json({ ok: false, error: validity.error, field: validity.field }, 400);
    const setValidity = async (workspaceId: string) =>
      updateEntryValidity(env, updateId, validity!.value as { from?: number | null; until?: number | null }, { actorId: identity.userId, channel: "rest" }, await getCfg(), workspaceId, ctx);
    const validityBody = (r: UpdateValidityResult): { status: number; body: Record<string, unknown> } => {
      if (r.status === "updated") return { status: 200, body: { validity: { valid_from: r.effectiveFrom, valid_from_stated: r.validFrom !== null, valid_until: r.validUntil, propagated: r.propagated } } };
      if (r.status === "refused") return { status: 400, body: { ok: false, error: r.error, field: r.field } };
      if (r.status === "no_change") return { status: 200, body: { validity: null, changed: false } };
      if (r.status === "conflict") return { status: 409, body: { ok: false, error: "Entry changed while saving, try again" } };
      return { status: 404, body: { ok: false, error: `No entry found with ID: ${updateId}` } };
    };
    if (body.content === undefined) {
      const target = await getReadableEntry(env, identity, updateId, "id, workspace_id, actor_id");
      if (!target) {
        if (!checkEntryWriteBrake(identity.userId)) return expensiveReadDenyResponse();
        return json({ ok: false, error: `No entry found with ID: ${updateId}` }, 404);
      }
      const refused = assertCanEditContent(identity, target);
      if (refused) {
        if (!checkEntryWriteBrake(identity.userId)) return expensiveReadDenyResponse();
        return json({ ok: false, error: refused.message }, 403);
      }
      // Firewall (registry: expensive-read brake): the validity-only
      // branch writes D1 rows (entry update + event + propagation)
      // but returned ahead of the content path's entry-write brake,
      // so alternating two dates looped real writes unbraked. Same
      // bucket, after target/permission validation.
      if (!checkEntryWriteBrake(identity.userId)) return expensiveReadDenyResponse();
      const out = validityBody(await setValidity(target.workspace_id as string));
      return json(out.status === 200 ? { ok: true, id: updateId, ...out.body } : out.body, out.status);
    }
    if (body.tags !== undefined && !validInputTags(body.tags)) return json({ ok: false, error: `tags must contain at most ${MAX_INPUT_TAGS} NUL-free strings of at most ${MAX_INPUT_TAG_CHARS} characters` }, 400);
    const badProjectTag = body.tags === undefined ? null : projectTagError(body.tags);
    if (badProjectTag) return json({ ok: false, error: badProjectTag }, 400);
    if (typeof body.content === "string" && body.content.includes("\0")) return json({ ok: false, error: "NUL is not allowed" }, 400);
    if (!body.content?.trim()) return json({ ok: false, error: "content is required" }, 400);
    // Rahil's decision (18-copy-deck.md 6.8): 128 KB per note, checked before anything is written.
    if (isOverContentLimit(body.content as string)) return json(tooLargeRestBody(), 413);

    const updateVol = readVolatility(body.volatility);
    if (updateVol.error) return json({ ok: false, error: updateVol.error }, 400);

    // Absent means "leave the tags alone" — every client but the editor omits the
    // key, and reading a missing key as an empty list would have them all wiping
    // tags on save. An explicit [] does mean the user removed the last one.
    let replaceTags: string[] | undefined;
    if (body.tags !== undefined) {
      if (!Array.isArray(body.tags) || body.tags.some(t => typeof t !== "string")) {
        return json({ ok: false, error: "tags must be an array of strings" }, 400);
      }
      replaceTags = body.tags as string[];
    }

    const id = updateId;
    const newContent = (body.content as string).trim();

    // Refuse before anything is written. Only `source` is needed: updateEntryContent reads
    // the rest for itself, and keeping the mirror guard out here is what stops
    // capture/store.ts having to depend on the integrations registry (see #289).
    const row = await getReadableEntry(env, identity, id, "id, workspace_id, actor_id, source");
    if (!row) {
      if (!checkEntryWriteBrake(identity.userId)) return expensiveReadDenyResponse();
      return json({ ok: false, error: `No memory found with ID: ${id}` }, 404);
    }
    const denied = assertCanEditContent(identity, row);
    if (denied) {
      if (!checkEntryWriteBrake(identity.userId)) return expensiveReadDenyResponse();
      return json({ ok: false, error: denied.message }, 403);
    }

    if (await isManagedMirror(row.source as string, env)) {
      if (!checkEntryWriteBrake(identity.userId)) return expensiveReadDenyResponse();
      return json({ ok: false, error: mirrorEditError(row.source as string) }, 409);
    }

    const cfg = await getCfg();
    const writeCtx = await writeContextFor(env, identity, undefined, undefined, cfg);
    if (writeCtx instanceof Response) return writeCtx;

    // Computed on the caller's raw tags — updateEntryContent strips these again on its
    // own path (applyTagReplacement), this is purely for telling the caller honestly.
    // Absent (undefined) means "leave the tags alone", so nothing was ignored.
    const { ignored: ignoredReservedTags } = stripNewReservedTags(replaceTags ?? []);

    if (!checkEntryWriteBrake(identity.userId)) return expensiveReadDenyResponse();
    const result = await updateEntryContent(env, id, newContent, cfg, updateVol.value, replaceTags, writeCtx, { actorId: identity.userId, channel: "rest" }, row.workspace_id as string, ctx);

    // Only reachable if the entry was deleted between the guard read and the write.
    if (result.status === "not_found") {
      return json({ ok: false, error: `No memory found with ID: ${id}` }, 404);
    }

    // R2-5: the row is still there, just moved out of this caller's reach mid-edit — a conflict to
    // retry, not a memory that vanished.
    if (result.status === "moved") {
      return json({ ok: false, error: "Entry changed while saving, try again" }, 409);
    }

    if (result.status === "reembed_failed") {
      return json({ ok: false, error: "Couldn't update: search did not update. The memory is unchanged. Try again." }, 500);
    }

    if (result.status === "conflict") {
      return json({ ok: false, error: "Entry changed while saving, try again" }, 409);
    }

    // Only a write that happened is audited.
    auditEvent(env, ctx, {
      id: result.eventId,
      entryId: id, actorId: identity.userId, event: "updated",
      payload: {
        channel: "rest",
        ...(result.wasCanonical ? { was_canonical: true } : {}),
        ...(result.capsuleChanged ? { capsule_changed: true } : {}),
      },
    });
    if (result.held) {
      auditEvent(env, ctx, {
        entryId: id, actorId: identity.userId, event: "held",
        payload: { reasons: result.held.reasons, score: result.held.score, channel: "rest" },
      });
    }
    // New content plus an end date: the text first, then the window, each its own version.
    const endFields = hasValidity ? validityBody(await setValidity(row.workspace_id as string)).body : {};
    // T-0089.5.2 Part B: an update on a recently-recalled id is implicit feedback
    // that the recall was used. No-op unless RECALL_LOG is on — cfg is already on
    // hand from updateEntryContent above, so this adds no second KV read.
    ctx.waitUntil(maybeMarkFollowed(env, row.workspace_id, id, Date.now(), cfg));

    if (result.held) {
      const message = result.held.reasons[0] === "too_long"
        ? TOO_LONG_MESSAGE
        : "Updated, but held out of recall: it looks like an instruction to an AI. Release it once you're sure it's fine.";
      return json(withReservedNote({
        ...endFields, ok: true, id, held: { reason: result.held.reasons[0] }, message,
      }, ignoredReservedTags));
    }

    if (!result.vectorIds) {
      return json(withReservedNote({
        ...endFields,
        ok: true,
        id,
        vectors: 0,
        semantic_unavailable: true,
        message: `Updated. Search by meaning is unavailable because Vectorize is unavailable, so it is findable by its words only. Fix: ${VECTORIZE_FIX_HINT}.`,
      }, ignoredReservedTags));
    }

    return json(withReservedNote({ ...endFields, ok: true, id, vectors: result.vectorIds.length }, ignoredReservedTags));
  }

  return null;
}
