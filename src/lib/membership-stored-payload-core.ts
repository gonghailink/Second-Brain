// Shared stored-payload parser for membership center faces.
// Ledger payloads are small producer-shaped JSON objects;
// a polluted row (old writer, hand-edited DB) must not
// crash a whole face — payload "null" used to parse fine
// and then throw TypeError on the first field read — nor
// be parsed unbounded. Non-object JSON (null, array,
// scalar) is not a producer payload: skip the row.
export const MAX_STORED_PAYLOAD_CHARS = 16 * 1024;

export function parseStoredPayload(
  value: unknown,
): Record<string, unknown> | null {
  if (typeof value !== "string" || value.length > MAX_STORED_PAYLOAD_CHARS) {
    return null;
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(value);
  } catch {
    return null;
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return null;
  }
  return parsed as Record<string, unknown>;
}

// Stored tags JSON (entries.tags): same bound, array of
// bounded strings only — a huge or non-array value reads
// as no tags, never an unbounded map over polluted rows.
export function parseStoredTags(value: unknown): string[] {
  if (typeof value !== "string" || value.length > MAX_STORED_PAYLOAD_CHARS) {
    return [];
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(value);
  } catch {
    return [];
  }
  if (!Array.isArray(parsed)) return [];
  return parsed.slice(0, 1024).filter(
    (t): t is string => typeof t === "string" && t.length <= 512);
}

// Stored row time (admin_events.created_at / entries.created_at):
// producer rows carry epoch ms at write time. A polluted
// future row would top every newest-first face forever (and
// a future decided/completed/seen row would decide state
// today); NaN/string times poison sort comparators. Skip
// the row whole — never clamp a fake time into place.
export function validStoredCreatedAt(
  value: unknown,
  nowMs: number = Date.now(),
): value is number {
  return typeof value === "number" && Number.isFinite(value)
    && value > 0 && Number.isFinite(nowMs)
    && value <= nowMs + 60_000;
}
