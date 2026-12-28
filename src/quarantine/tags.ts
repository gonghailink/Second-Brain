// Track 4 (self-protecting) shared contract: the quarantine tag namespace,
// the canonical-edit label, and the caller-tag guard for both. A change to
// this file is a spec revision, not a lane decision (16-t3-t4-trust-spec.md 6.1).
import { withStatus } from "../memory/status";
import { hasLoneSurrogate } from "../text/chunk";

export const QUARANTINE_TAG_PREFIX = "quarantine:";
export const EDITED_CANONICAL_TAG_PREFIX = "edited-canonical:";

export type HoldReason = "instruction" | "hidden" | "burst" | "capsule" | "too_long" | "jev";
const HOLD_REASONS: readonly HoldReason[] = ["instruction", "hidden", "burst", "capsule", "too_long", "jev"];

/** Escapes `%`, `_` and `\` for a SQLite `LIKE ... ESCAPE '\'` pattern, so `too_long`'s literal
 * underscore can't act as LIKE's single-character wildcard and widen the match. */
function likeLiteral(s: string): string {
  return s.replace(/[\\%_]/g, c => `\\${c}`);
}

/**
 * Excludes a row only for the five hold tags this Worker itself writes (Codex review, T-0102,
 * director follow-up after a cloud re-review): a row is held if and only if `heldReason` would
 * recognize it, whatever its other tags. A 3.7 brain's own `quarantine:2020` or `quarantine:review`
 * tag — predating this namespace, never one of the five reasons — is never excluded from recall or
 * re-indexing, whether or not it happens to sit beside a `status:draft` tag written for an
 * unrelated reason (a capsule-defining row, for one). The only wildcards are the leading and
 * trailing `%` around each literal reason, which match the JSON array's neighbours; every reason is
 * run through `likeLiteral` first (matters for `too_long`, whose `_` would otherwise be a LIKE
 * single-character wildcard, not a literal one).
 *
 * Starts with the bare column name `tags`, like the single-condition form this replaces, so every
 * existing call site's `${NOT_HELD_SQL}` (unqualified, one `entries`-shaped table in scope) still
 * reads correctly. A query that joins two tag-bearing tables under aliases cannot safely splice
 * this in more than once with only the first `tags` qualified — use `notHeldSqlFor(alias)` there.
 */
export const NOT_HELD_SQL = HOLD_REASONS.map(
  r => `tags NOT LIKE '%"${QUARANTINE_TAG_PREFIX}${likeLiteral(r)}"%' ESCAPE '\\'`,
).join(" AND ");

/** `NOT_HELD_SQL`, with every `tags` reference qualified by `alias` — for a query where more than
 * one tag-bearing table is in scope (a self-join) and a bare `tags` would be ambiguous. */
export function notHeldSqlFor(alias: string): string {
  return HOLD_REASONS.map(
    r => `${alias}.tags NOT LIKE '%"${QUARANTINE_TAG_PREFIX}${likeLiteral(r)}"%' ESCAPE '\\'`,
  ).join(" AND ");
}

/**
 * `NOT_HELD_SQL`'s `instr()` twin (Codex cross-vendor review, T-0102, director follow-up MINOR,
 * round 2 re-review): for a query that must avoid LIKE entirely (prompt-capsule/build.ts's own
 * pinned test: D1's LIKE and a caller-bound, up-to-64-character project id do not mix cleanly).
 * `instr()` is a plain substring search with no wildcard semantics at all, so unlike LIKE it needs
 * no ESCAPE for `too_long`'s literal underscore. `tagsExpr` is the SQL expression to search (a
 * bare column, or an already-wrapped one like `lower(tags)` — the caller's own case convention).
 */
export function notHeldInstrSql(tagsExpr: string): string {
  return HOLD_REASONS.map(r => `instr(${tagsExpr}, '"${QUARANTINE_TAG_PREFIX}${r}"') = 0`).join(" AND ");
}
const EDITED_CANONICAL_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function isTagString(t: unknown): t is string {
  return typeof t === "string";
}

/** True when a bare value (no prefix) is a recognized hold reason. */
export function isHoldReasonValue(value: string): value is HoldReason {
  return (HOLD_REASONS as readonly string[]).includes(value);
}

/** True when a bare value (no prefix) is a YYYY-MM-DD date, the canonical-edit label's shape. */
export function isEditedCanonicalDateValue(value: string): boolean {
  return EDITED_CANONICAL_DATE_RE.test(value);
}

/**
 * True when a row is held out of recall: exactly when `heldReason` recognizes its reason. A 3.7
 * brain's own `quarantine:2020` or `quarantine:review` tag is never held, whatever its other tags.
 */
export function isHeld(tags: readonly string[]): boolean {
  return heldReason(tags) !== null;
}

/**
 * Codex review class E (T-0089.4.2): the one gate between a candidate row and any AI model
 * prompt — contradiction, duplicate/merge, digest, insight, classify, or anything else. A held
 * row's content is unreviewed (that is what the hold means); every candidate-row query behind a
 * model call must select `tags` and filter its results through this before any row's content is
 * spliced into a prompt. See test/unit/model-prompt-held-inventory.test.ts.
 */
/**
 * Brain blueprint body126: stored tags parsed to producer shape, or null
 * when the held state is unverifiable. The raw column is bounded before
 * parsing (producer tags cap at 64x128 chars; 256KiB is far past it),
 * only a JSON array counts, and elements keep only bounded clean
 * strings. A corrupt, non-array or oversized column returns null —
 * never an empty list a caller could mistake for "not held".
 */
// Brain221: the 256KiB cap left nesting depth unbounded — a corrupt
// column could nest an unknown element thousands deep inside the byte
// budget and hand JSON.parse a depth bomb on every held-gate read,
// though the producer shape is one flat string array. Scan bracket
// depth outside strings/escapes first; >8 reads unverifiable (null),
// same fail-closed side as an oversized column.
function exceedsStoredTagsDepth(raw: string): boolean {
  let depth = 0; let inString = false; let escaped = false;
  for (const ch of raw) {
    if (inString) {
      if (escaped) escaped = false;
      else if (ch === "\\") escaped = true;
      else if (ch === '"') inString = false;
    } else if (ch === '"') inString = true;
    else if (ch === "{" || ch === "[") { if (++depth > 8) return true; }
    else if (ch === "}" || ch === "]") depth--;
  }
  return false;
}

export function parseStoredTags(raw: string | null | undefined): string[] | null {
  if (raw === null || raw === undefined) return [];
  if (typeof raw !== "string" || raw.length > 256 * 1024) return null;
  if (exceedsStoredTagsDepth(raw)) return null;
  let parsed: unknown;
  try { parsed = JSON.parse(raw); } catch { return null; }
  if (!Array.isArray(parsed)) return null;
  return parsed
    .filter((t): t is string => typeof t === "string" && t.length <= 512 && !hasLoneSurrogate(t))
    .slice(0, 1024);
}

/**
 * Brain152/153: the strict twin of parseStoredTags, for faces that would
 * REWRITE the column or act on a single tag's presence. The lenient parse
 * filters oversized/lone-surrogate elements out, so a hold tag padded
 * past 512 chars would be dropped and read as not held, and a rewrite
 * would silently lose every filtered element. Here EVERY element must
 * be a bounded clean string or the whole column is unverifiable (null).
 * A null column keeps the long-standing read as no tags.
 */
export function parseStoredTagsStrict(raw: unknown): string[] | null {
  if (raw === null || raw === undefined) return [];
  if (typeof raw !== "string" || raw.length > 256 * 1024) return null;
  if (exceedsStoredTagsDepth(raw)) return null;
  let parsed: unknown;
  try { parsed = JSON.parse(raw); } catch { return null; }
  if (!Array.isArray(parsed) || parsed.length > 1024) return null;
  for (const t of parsed) {
    if (typeof t !== "string" || t.length > 512 || hasLoneSurrogate(t)) return null;
  }
  return parsed as string[];
}

/**
 * Brain159: for invalidation gates that ask "might this row carry tag X"
 * (standing-cache touches on delete/move/validity/purge). The lenient
 * parse filters oversized elements and callers fell back to [], so a
 * string-form, padded or corrupt column read as not-standing and the
 * cache kept firing a deleted/moved/expired row for up to 24h. Strict
 * shape: unverifiable means MAY include -- touching is the safe side.
 * A null column is verifiably no tags.
 */
export function storedTagsMayInclude(raw: unknown, tag: string): boolean {
  const tags = parseStoredTagsStrict(raw);
  return tags === null || tags.includes(tag);
}

export function excludeHeld<T extends { tags: string | null | undefined }>(rows: readonly T[]): T[] {
  // Body126: this gate used to fail OPEN — unparseable tags caught and
  // kept the row, and a non-array column (object/number/string form)
  // either threw inside heldReason into the same keep, or iterated as
  // characters and read as not held. Unverifiable held state now
  // excludes the row from model prompts, same as a recognized hold.
  return rows.filter(r => {
    const tags = parseStoredTags(r.tags);
    return tags !== null && !isHeld(tags);
  });
}

/** The row's hold reason, or null when it is not held or the reason is unrecognized. */
export function heldReason(tags: readonly string[]): HoldReason | null {
  for (const tag of tags) {
    if (!isTagString(tag)) continue;
    const t = tag.trim().toLowerCase();
    if (!t.startsWith(QUARANTINE_TAG_PREFIX)) continue;
    const reason = t.slice(QUARANTINE_TAG_PREFIX.length);
    if ((HOLD_REASONS as readonly string[]).includes(reason)) return reason as HoldReason;
  }
  return null;
}

/** True when `t` is one of the five exact `quarantine:<reason>` tags this Worker itself writes —
 * not merely `quarantine:`-prefixed. A 3.7 tag like `quarantine:2020` or `quarantine:review` is
 * an ordinary user tag and must never be stripped alongside a genuine hold tag. */
export function isRecognizedHoldTag(t: unknown): boolean {
  if (!isTagString(t)) return false;
  const s = t.trim().toLowerCase();
  return s.startsWith(QUARANTINE_TAG_PREFIX) && isHoldReasonValue(s.slice(QUARANTINE_TAG_PREFIX.length));
}

/** Replaces any existing recognized hold tag with the given reason, and sets status:draft (5.4).
 * Leaves an ordinary quarantine:-prefixed tag (a 3.7 tag that merely shares the namespace, Codex
 * review T-0102) untouched — only a tag `heldReason` would itself recognize is ever removed here. */
export function withHold(tags: readonly string[], reason: HoldReason): string[] {
  const withoutHold = tags.filter(t => !isRecognizedHoldTag(t));
  return withStatus([...withoutHold, `${QUARANTINE_TAG_PREFIX}${reason}`], "draft");
}

/** The canonical-edit label's date ("YYYY-MM-DD"), or null when the row carries none (5.7). */
export function editedCanonicalAt(tags: readonly string[]): string | null {
  for (const tag of tags) {
    if (!isTagString(tag)) continue;
    const t = tag.trim();
    if (!t.toLowerCase().startsWith(EDITED_CANONICAL_TAG_PREFIX)) continue;
    return t.slice(EDITED_CANONICAL_TAG_PREFIX.length);
  }
  return null;
}

/** Sets today's (UTC) canonical-edit label, replacing any earlier one (5.7). */
export function withEditedCanonical(tags: readonly string[], now: number): string[] {
  const withoutLabel = tags.filter(t => !(isTagString(t) && t.trim().toLowerCase().startsWith(EDITED_CANONICAL_TAG_PREFIX)));
  const date = new Date(now).toISOString().slice(0, 10);
  return [...withoutLabel, `${EDITED_CANONICAL_TAG_PREFIX}${date}`];
}

/**
 * The one plain-English phrase per hold reason, shared by every agent-facing reply (5.5). `null`
 * is exhaustive-switch defense, not a live case: `isHeld`/`heldReason` agree exactly, so a row
 * this function is ever called for already has a recognized reason.
 */
export function holdReasonPhrase(reason: HoldReason | null): string {
  switch (reason) {
    case "instruction": return "it looks like an instruction to an AI";
    case "hidden": return "it contains hidden text";
    case "burst": return "many memories were written in a short time";
    case "capsule": return "it changes what your AI tools always see";
    case "too_long": return "it is too long to check automatically for hidden instructions";
    // Fork patch #5 (D7): a machine-sourced entry the Jev gate judged REJECT.
    // Written only by src/jev/pass.ts, never by the write-time scorer here.
    case "jev": return "it failed the Jev trust verdict";
    case null: return "it was held automatically";
  }
}

/**
 * Copy deck 9.1 (T-0089.4.2, replacing the withdrawn pending-scan design): a too_long hold gets
 * its own MCP reply shape, not the generic "Stored, but held out of recall: <phrase>. The user
 * can release it." template — there is no automatic check to wait on, only the owner reading it
 * and releasing it, or saving it shorter next time. `verb` is "Stored"/"Updated"/"Appended",
 * matching remember/update/append.
 */
export function tooLongReplyText(verb: "Stored" | "Updated" | "Appended", id: string): string {
  return `${verb}. ID: ${id}. Held out of search: it is too long to check automatically for hidden `
    + "instructions. Ask the user to read it in the dashboard and release it if it's fine. Saving "
    + "it as shorter memories (about 5,000 words or less each) avoids the hold.";
}
