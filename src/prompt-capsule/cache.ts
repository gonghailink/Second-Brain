/**
 * Prompt Capsule reads, cached in KV.
 *
 * 未キャッシュ時はCapsule専用のpartial indexを明示して候補を読む。
 * 読み取り量は通常メモリではなく、workspace内のCapsuleタグ行数に依存する。
 * 通常のcache hitでは、D1のrevisionを1行読んでKVから本文を取得する。
 * ETagの比較だけでは、候補検索やrevisionの確認を省略できない。
 *
 * Keyed by the resolved workspace id that the scope clause binds, never by the
 * "personal"/"company" labels, so one member's capsule can never be served to
 * another. D1 owns the per-workspace revision: entry triggers advance it in the
 * same transaction as every capsule-tagged INSERT, content/tag/workspace UPDATE,
 * id change, or DELETE. A missing derived row is initialized with a random value
 * on first read. A read pays one indexed D1 row for that authoritative revision,
 * then normally gets the immutable revision payload from KV. KV's eventual
 * consistency can therefore cause an extra rebuild, but can never revive a
 * capsule from before a share, delete, or edit.
 *
 * Every KV failure reads as a miss and never fails the request. Only successful
 * builds are cached; a 400 or 409 is always recomputed.
 */
import type { Env } from "../env";
import type { PromptCapsulePayload } from "./build";
import { sha256Hex, strongEtag } from "./etag";
import {
  PROMPT_CAPSULE_MAX_CANDIDATES,
  PROMPT_CAPSULE_MAX_CHARS,
  PROMPT_CAPSULE_MAX_ENTRY_ID_CHARS,
  PROMPT_CAPSULE_SCHEMA,
  slotsForKind,
  type PromptCapsuleKind,
  type PromptCapsuleSlot,
} from "./types";

// A revision change makes the old key unreachable immediately; TTL only bounds
// physical orphan retention. Once propagation has settled, one hour normally
// limits an unchanged, continuously-read target to 24 TTL refresh writes/day
// instead of 288 at five minutes, preserving the Free-plan write budget shared
// with OAuth state. Cold-fill races and revision changes can add attempts.
export const PROMPT_CAPSULE_CACHE_TTL_SECONDS = 3_600;

const CACHE_PREFIX = "prompt-capsule:v4:";

export interface CachedPromptCapsule {
  ok: true;
  payload: PromptCapsulePayload;
  bodyText: string;
  etag: string;
}

export interface PromptCapsuleCacheLookup {
  cached: CachedPromptCapsule | null;
  /** Revision observed before the D1 build; null means caching is unsafe. */
  revision: string | null;
}

export function promptCapsuleCacheKey(
  workspaceId: string,
  revision: string,
  kind: PromptCapsuleKind,
  projectId?: string,
): string {
  return `${CACHE_PREFIX}${workspaceId}:${revision}:${kind}:${projectId ?? ""}`;
}

/**
 * Brain164: the KV cache blob was two bare unbounded JSON.parse reads whose
 * only checks were ok/schema/kind/project/workspace/team, text being a
 * string, and the prompt hash + etag matching — both of which a planted blob
 * computes over its own body. A corrupt or planted value could therefore be
 * served as a capsule with text far past the 12,000-char producer budget,
 * arbitrary sections/invalid/duplicate arrays, and lying complete/populated/
 * char_count fields, and a multi-MB blob was whole-parsed twice per read.
 * Rebuild only the strict producer shape (build.ts): bounded blob/body,
 * exact key sets, slot-closed sections that agree with the rendered text,
 * closed invalid reasons, and derived fields that must agree with the lists
 * they summarize. Anything else is a cache miss and rebuilds from D1.
 */
const CACHE_RAW_MAX_CHARS = 512 * 1024;
const CACHE_BODY_MAX_CHARS = 256 * 1024;
const INVALID_REASONS = new Set([
  "malformed-tags", "invalid-status", "base-tag-mismatch", "invalid-slot",
  "empty-content", "content-too-large", "entry-id-too-large", "embedded-nul",
]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function exactKeys(record: Record<string, unknown>, keys: readonly string[]): boolean {
  const own = Object.keys(record);
  return own.length === keys.length && keys.every(key => Object.hasOwn(record, key));
}

function hasLoneSurrogate(value: string): boolean {
  for (let i = 0; i < value.length; i++) {
    const code = value.charCodeAt(i);
    if (code >= 0xd800 && code <= 0xdbff) {
      const next = value.charCodeAt(i + 1);
      if (!(next >= 0xdc00 && next <= 0xdfff)) return true;
      i++;
    } else if (code >= 0xdc00 && code <= 0xdfff) return true;
  }
  return false;
}

function boundedId(value: unknown): value is string {
  return typeof value === "string"
    && value.length >= 1
    && value.length <= PROMPT_CAPSULE_MAX_ENTRY_ID_CHARS
    && !/[\u0000-\u001f\u007f]/.test(value)
    && !hasLoneSurrogate(value);
}

// Brain227: the three parses below (raw blob, bodyText payload, rendered
// text) were char-capped but depth-unbounded — a corrupt KV value could
// nest brackets tens of thousands deep inside the byte budget and hand
// JSON.parse a depth bomb on every capsule read, though every producer
// shape is shallow (raw depth 1, payload/rendered depth <= 4). Scan
// bracket depth before parsing (brackets inside strings/escapes do not
// count); over-cap reads as a cache miss, same as any unverifiable blob.
const CACHE_MAX_JSON_DEPTH = 8;
function jsonDepthWithinCap(raw: string): boolean {
  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i];
    if (inString) {
      if (escaped) escaped = false;
      else if (ch === "\\") escaped = true;
      else if (ch === '"') inString = false;
      continue;
    }
    if (ch === '"') inString = true;
    else if (ch === "{" || ch === "[") {
      depth++;
      if (depth > CACHE_MAX_JSON_DEPTH) return false;
    } else if (ch === "}" || ch === "]") depth--;
  }
  return true;
}

export function parseStoredPromptCapsuleCache(
  raw: string,
  kind: PromptCapsuleKind,
  target: { workspace: "personal" | "company"; team: string | null },
  projectId?: string,
): { payload: PromptCapsulePayload; bodyText: string; etag: string } | null {
  if (raw.length > CACHE_RAW_MAX_CHARS || !jsonDepthWithinCap(raw)) return null;
  let parsed: unknown;
  try { parsed = JSON.parse(raw); } catch { return null; }
  if (!isRecord(parsed) || !exactKeys(parsed, ["bodyText", "etag"])) return null;
  const { bodyText, etag } = parsed;
  if (typeof bodyText !== "string" || bodyText.length > CACHE_BODY_MAX_CHARS || !jsonDepthWithinCap(bodyText)) return null;
  if (typeof etag !== "string" || !/^"pcv1-[0-9a-f]{64}"$/.test(etag)) return null;
  let payload: unknown;
  try { payload = JSON.parse(bodyText); } catch { return null; }
  if (!isRecord(payload)) return null;
  const expectedProjectId = kind === "project" ? projectId : undefined;
  const payloadKeys = [
    "ok", "schema", "kind", ...(expectedProjectId !== undefined ? ["project_id"] : []),
    "workspace", "team", "prompt_hash", "text", "sections", "omitted_slots",
    "complete", "populated", "invalid_entries", "duplicate_slots", "char_count", "max_chars",
  ];
  if (!exactKeys(payload, payloadKeys)) return null;
  if (
    payload.ok !== true
    || payload.schema !== PROMPT_CAPSULE_SCHEMA
    || payload.kind !== kind
    || (expectedProjectId !== undefined && payload.project_id !== expectedProjectId)
    || payload.workspace !== target.workspace
    || payload.team !== target.team
    || typeof payload.prompt_hash !== "string"
    || !/^sha256:[0-9a-f]{64}$/.test(payload.prompt_hash)
    || typeof payload.text !== "string"
    || payload.text.length > PROMPT_CAPSULE_MAX_CHARS
    || hasLoneSurrogate(payload.text)
    || payload.char_count !== payload.text.length
    || payload.max_chars !== PROMPT_CAPSULE_MAX_CHARS
    || typeof payload.complete !== "boolean"
    || typeof payload.populated !== "boolean"
  ) return null;

  const slots = slotsForKind(kind);
  const slotOrder = new Map<string, number>(slots.map((slot, i) => [slot, i]));
  // The rendered text is the producer's own JSON; its sections must agree
  // slot-for-slot with the payload's section list.
  if (!jsonDepthWithinCap(payload.text)) return null;
  let rendered: unknown;
  try { rendered = JSON.parse(payload.text); } catch { return null; }
  if (!isRecord(rendered) || !exactKeys(rendered, ["schema", "kind", "sections"])) return null;
  if (rendered.schema !== PROMPT_CAPSULE_SCHEMA || rendered.kind !== kind) return null;
  if (!Array.isArray(rendered.sections) || rendered.sections.length > slots.length) return null;
  const renderedSlots: PromptCapsuleSlot[] = [];
  for (const section of rendered.sections) {
    if (!isRecord(section) || !exactKeys(section, ["slot", "content"])) return null;
    if (typeof section.slot !== "string" || !slotOrder.has(section.slot)) return null;
    if (typeof section.content !== "string" || hasLoneSurrogate(section.content)) return null;
    const order = slotOrder.get(section.slot)!;
    if (renderedSlots.length && order <= slotOrder.get(renderedSlots[renderedSlots.length - 1])!) return null;
    renderedSlots.push(section.slot as PromptCapsuleSlot);
  }
  if (!Array.isArray(payload.sections) || payload.sections.length !== renderedSlots.length) return null;
  for (let i = 0; i < payload.sections.length; i++) {
    const section = payload.sections[i];
    if (!isRecord(section) || !exactKeys(section, ["slot", "source_entry_id"])) return null;
    if (section.slot !== renderedSlots[i] || !boundedId(section.source_entry_id)) return null;
  }
  const claimed = new Set<string>(renderedSlots);
  const slotList = (value: unknown): PromptCapsuleSlot[] | null => {
    if (!Array.isArray(value) || value.length > slots.length) return null;
    const out: PromptCapsuleSlot[] = [];
    for (const slot of value) {
      if (typeof slot !== "string" || !slotOrder.has(slot) || claimed.has(slot)) return null;
      if (out.length && slotOrder.get(slot)! <= slotOrder.get(out[out.length - 1])!) return null;
      claimed.add(slot);
      out.push(slot as PromptCapsuleSlot);
    }
    return out;
  };
  const omitted = slotList(payload.omitted_slots);
  if (omitted === null) return null;
  if (!Array.isArray(payload.duplicate_slots) || payload.duplicate_slots.length > slots.length) return null;
  let duplicateIds = 0;
  let lastDuplicateOrder = -1;
  for (const duplicate of payload.duplicate_slots) {
    if (!isRecord(duplicate) || !exactKeys(duplicate, ["slot", "entry_ids"])) return null;
    if (typeof duplicate.slot !== "string" || !slotOrder.has(duplicate.slot) || claimed.has(duplicate.slot)) return null;
    if (slotOrder.get(duplicate.slot)! <= lastDuplicateOrder) return null;
    lastDuplicateOrder = slotOrder.get(duplicate.slot)!;
    claimed.add(duplicate.slot);
    if (!Array.isArray(duplicate.entry_ids) || duplicate.entry_ids.length < 2) return null;
    duplicateIds += duplicate.entry_ids.length;
    if (duplicateIds > PROMPT_CAPSULE_MAX_CANDIDATES) return null;
    for (let i = 0; i < duplicate.entry_ids.length; i++) {
      if (!boundedId(duplicate.entry_ids[i])) return null;
      if (i && duplicate.entry_ids[i] < duplicate.entry_ids[i - 1]) return null;
    }
  }
  if (!Array.isArray(payload.invalid_entries) || payload.invalid_entries.length > PROMPT_CAPSULE_MAX_CANDIDATES + slots.length) return null;
  for (let i = 0; i < payload.invalid_entries.length; i++) {
    const entry = payload.invalid_entries[i];
    if (!isRecord(entry) || !exactKeys(entry, ["entry_id", "reason"])) return null;
    if (!boundedId(entry.entry_id)) return null;
    if (typeof entry.reason !== "string" || !INVALID_REASONS.has(entry.reason)) return null;
    if (i && entry.entry_id < payload.invalid_entries[i - 1].entry_id) return null;
  }
  if (payload.populated !== (renderedSlots.length > 0)) return null;
  const complete = omitted.length === 0 && renderedSlots.length > 0
    && payload.invalid_entries.length === 0 && payload.duplicate_slots.length === 0;
  if (payload.complete !== complete) return null;
  return { payload: payload as unknown as PromptCapsulePayload, bodyText, etag };
}

function parseRevision(row: { revision: unknown } | null): string | null {
  if (row === null) return null;
  return typeof row.revision === "string" && /^[0-9a-f]{32}$/.test(row.revision)
    ? row.revision
    : null;
}

/**
 * Read the authoritative D1 revision, creating an opaque one on first use.
 *
 * A fixed sentinel for a missing row is unsafe: D1 Time Travel or an import
 * that restores entries without this derived table could make a still-live KV
 * key from the future addressable again. The conflict-only insert makes concurrent
 * first reads converge on one random revision instead.
 */
async function readRevision(env: Env, workspaceId: string): Promise<string | null> {
  const select = () => env.DB.prepare(
    `SELECT revision FROM prompt_capsule_revisions WHERE workspace_id = ?`,
  ).bind(workspaceId).first<{ revision: unknown }>();
  const existing = await select();
  if (existing !== null) return parseRevision(existing);

  await env.DB.prepare(
    `INSERT INTO prompt_capsule_revisions (workspace_id, revision)
     VALUES (?, lower(hex(randomblob(16))))
     ON CONFLICT(workspace_id) DO NOTHING`,
  ).bind(workspaceId).run();
  return parseRevision(await select());
}

export async function readCachedPromptCapsule(
  env: Env,
  workspaceId: string,
  kind: PromptCapsuleKind,
  target: { workspace: "personal" | "company"; team: string | null },
  projectId?: string,
): Promise<PromptCapsuleCacheLookup> {
  try {
    const revision = await readRevision(env, workspaceId);
    if (revision === null) return { cached: null, revision: null };
    const raw = await env.OAUTH_KV.get(promptCapsuleCacheKey(workspaceId, revision, kind, projectId));
    if (!raw) return { cached: null, revision };
    const stored = parseStoredPromptCapsuleCache(raw, kind, target, projectId);
    if (stored === null) return { cached: null, revision };
    const { payload, bodyText, etag } = stored;
    if (
      payload.prompt_hash !== `sha256:${await sha256Hex(payload.text)}`
      || etag !== await strongEtag("pcv1", bodyText)
    ) {
      return { cached: null, revision };
    }
    return { cached: { ok: true, payload, bodyText, etag }, revision };
  } catch {
    return { cached: null, revision: null };
  }
}

/**
 * Store one successful build only if no invalidation happened while D1 was
 * building it. Never throws.
 */
export async function writeCachedPromptCapsule(
  env: Env,
  workspaceId: string,
  kind: PromptCapsuleKind,
  projectId: string | undefined,
  expectedRevision: string | null,
  observedRevision: string | null,
  built: { bodyText: string; etag: string },
): Promise<void> {
  // `observedRevision` is read in the same D1 batch transaction as the
  // candidate rows. If it differs from the revision used for the cache lookup,
  // those rows do not belong under that immutable key.
  if (expectedRevision === null || observedRevision !== expectedRevision) return;
  try {
    await env.OAUTH_KV.put(
      promptCapsuleCacheKey(workspaceId, expectedRevision, kind, projectId),
      JSON.stringify({ bodyText: built.bodyText, etag: built.etag }),
      { expirationTtl: PROMPT_CAPSULE_CACHE_TTL_SECONDS },
    );
  } catch {
    console.error("Prompt capsule cache write failed (non-fatal)");
  }
}
