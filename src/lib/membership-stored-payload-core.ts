// Shared stored-payload parser for membership center faces.
// Ledger payloads are small producer-shaped JSON objects;
// a polluted row (old writer, hand-edited DB) must not
// crash a whole face — payload "null" used to parse fine
// and then throw TypeError on the first field read — nor
// be parsed unbounded. Non-object JSON (null, array,
// scalar) is not a producer payload: skip the row.
export const MAX_STORED_PAYLOAD_CHARS = 16 * 1024;
// Deep face (2026-12-28): only the outer shape was checked
// — polluted rows carried lone surrogates/U+FFFD/control
// chars nested (echoed into center faces), __proto__ keys,
// 1e999 non-finite numbers, ~8000-deep nesting in the cap.
// Rebuild producer-shaped; unverifiable skips row whole.
const MAX_DEPTH = 32, MAX_NODES = 4096, MAX_KEY = 128;
function cleanText(s: string): boolean {
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    if (c === 0xfffd) return false;
    if (c < 0x20 && c !== 9 && c !== 10 && c !== 13) return false;
    if (c >= 0xd800 && c <= 0xdbff) {
      const n = s.charCodeAt(i + 1);
      if (!(n >= 0xdc00 && n <= 0xdfff)) return false;
      i++;
    } else if (c >= 0xdc00 && c <= 0xdfff) return false;
  }
  return true;
}
function rebuild(v: unknown, d: number, b: { n: number }): unknown {
  if (--b.n < 0 || d > MAX_DEPTH) return undefined;
  if (v === null || typeof v === "boolean") return v;
  if (typeof v === "number") return Number.isFinite(v) ? v : undefined;
  if (typeof v === "string") return cleanText(v) ? v : undefined;
  if (Array.isArray(v)) {
    const out: unknown[] = [];
    for (const item of v) {
      const r = rebuild(item, d + 1, b);
      if (r === undefined) return undefined;
      out.push(r);
    }
    return out;
  }
  if (typeof v === "object") {
    const out: Record<string, unknown> = Object.create(null);
    for (const k of Object.keys(v as object)) {
      if (k.length > MAX_KEY || !cleanText(k) || k === "__proto__"
        || k === "constructor" || k === "prototype") return undefined;
      const r = rebuild((v as Record<string, unknown>)[k], d + 1, b);
      if (r === undefined) return undefined;
      out[k] = r;
    }
    return out;
  }
  return undefined;
}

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
  const rebuilt = rebuild(parsed, 0, { n: MAX_NODES });
  return rebuilt === undefined ? null
    : rebuilt as Record<string, unknown>;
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
    (t): t is string => typeof t === "string" && t.length <= 512
      && cleanText(t));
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
