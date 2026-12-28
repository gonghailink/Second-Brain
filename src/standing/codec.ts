import { hasLoneSurrogate } from "../text/chunk";

/**
 * The standing cache's on-disk shape (Design 2.3). Holds ids, project scopes and vectors only, never memory
 * text (P7.4): a stale cache can then never render a stopped, forgotten, deprecated, moved or held memory,
 * because the text that fires is always re-read from D1 at hydration time.
 */
export interface StandingCacheItem {
  id: string;
  /** Lowercase project slugs from `project:<slug>` tags. Empty means the item fires in any recall. */
  projects: string[];
  createdAt: number;
  /** Base64, little-endian float32, one per chunk (at most 2). */
  vecs: string[];
}

export interface StandingCacheV1 {
  v: 1;
  /** cfg.EMBEDDING_MODEL at build time. */
  model: string;
  dim: number;
  builtAt: number;
  /** Set when a vector was not yet readable at build time; revalidate after this. */
  retryAt?: number;
  items: StandingCacheItem[];
}

/** Base64-encodes a vector as little-endian float32 bytes. */
export function encodeVector(values: ArrayLike<number>): string {
  const f32 = Float32Array.from(values);
  const bytes = new Uint8Array(f32.buffer, f32.byteOffset, f32.byteLength);
  let binary = "";
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary);
}

/** Decodes a vector encoded by {@link encodeVector}. Throws on a byte length that is not float32-aligned. */
export function decodeVector(base64: string): Float32Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  if (bytes.byteLength % 4 !== 0) throw new Error(`decodeVector: ${bytes.byteLength} bytes is not float32-aligned`);
  return new Float32Array(bytes.buffer, bytes.byteOffset, bytes.byteLength / 4);
}

/** Producer entry-id shape: bounded, no whitespace/control/lone surrogate
 * (a lone surrogate UTF-8-encodes to U+FFFD and collapses distinct ids). */
export function isStandingEntryId(id: unknown): id is string {
  return typeof id === "string" && id.length > 0 && id.length <= 256
    && !/[\s\u0000-\u001f\u007f]/.test(id) && !hasLoneSurrogate(id);
}

/** Producer project-slug grammar (src/tags/system.ts PROJECT_SLUG_RE). */
export const STANDING_PROJECT_SLUG_RE = /^[a-z0-9][a-z0-9_-]{0,63}$/;

const isEpochMs = (n: unknown): n is number =>
  typeof n === "number" && Number.isSafeInteger(n) && n >= 0;

/** A stored vec is producer-shaped only at exactly dim float32s, finite. */
function isStoredVec(vec: unknown, dim: number): vec is string {
  if (typeof vec !== "string") return false;
  const bytes = dim * 4;
  if (vec.length !== Math.ceil(bytes / 3) * 4 || !/^[A-Za-z0-9+/]+={0,2}$/.test(vec)) return false;
  try {
    const decoded = decodeVector(vec);
    return decoded.length === dim && decoded.every(Number.isFinite);
  } catch { return false; }
}

/**
 * Parses a raw KV value as a StandingCacheV1. A model or dimension mismatch against `expected` is treated as
 * "no cache" (Design 2.3): the caller rebuilds rather than trusting vectors from a different embedding space.
 *
 * Brain151: this was a bare cast — a polluted/hand-edited KV blob kept
 * unbounded items, lone-surrogate ids, non-slug projects and vecs of any
 * shape (decodeVector then threw at fire time, killing the recall), and
 * builtAt:Infinity read as never stale so the cache never rebuilt. The
 * blob is now rebuilt to producer shape: unverifiable items drop whole
 * (never stripped into a colliding id), a bad retryAt drops alone, and
 * an unverifiable header is no cache at all.
 */
export function parseStandingCache(raw: unknown, expected: { model: string; dim: number }): StandingCacheV1 | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  if (typeof expected.model !== "string" || !expected.model || expected.model.length > 256
    || hasLoneSurrogate(expected.model)
    || !Number.isSafeInteger(expected.dim) || expected.dim < 1 || expected.dim > 4096) return null;
  const v = raw as Partial<StandingCacheV1>;
  if (v.v !== 1 || v.model !== expected.model || v.dim !== expected.dim
    || !Array.isArray(v.items) || !isEpochMs(v.builtAt)) return null;
  const items: StandingCacheItem[] = [];
  const seen = new Set<string>();
  // Producer builds at most STANDING_MAX (config-capped at 100) items;
  // 1000 is a sanity bound far past it, so the fire loop stays bounded.
  for (const rawItem of v.items.slice(0, 1000)) {
    if (!rawItem || typeof rawItem !== "object" || Array.isArray(rawItem)) continue;
    const item = rawItem as Partial<StandingCacheItem>;
    if (!isStandingEntryId(item.id) || seen.has(item.id) || !isEpochMs(item.createdAt)) continue;
    if (!Array.isArray(item.projects) || !Array.isArray(item.vecs)) continue;
    const projects: string[] = [];
    for (const p of item.projects.slice(0, 64)) {
      if (typeof p === "string" && STANDING_PROJECT_SLUG_RE.test(p) && !projects.includes(p)) projects.push(p);
    }
    if (item.vecs.length < 1 || item.vecs.length > 2 || !item.vecs.every(vec => isStoredVec(vec, expected.dim))) continue;
    seen.add(item.id);
    items.push({ id: item.id, projects, createdAt: item.createdAt, vecs: [...item.vecs] });
  }
  return {
    v: 1, model: expected.model, dim: expected.dim, builtAt: v.builtAt,
    ...(isEpochMs(v.retryAt) ? { retryAt: v.retryAt } : {}),
    items,
  };
}
