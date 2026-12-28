/**
 * The read-side validity contract every entries-returning surface shares
 * (T-0089.2.1; spec 14 5.9): the same six fields on GET /recall, GET /list,
 * GET /entry, and the MCP get/list_recent/recall text. One function so the
 * four surfaces cannot drift on what "replaced" or "true since" mean.
 */
import { RETRACTED_SOURCE_TAG, UNKNOWN_START } from "../memory/validity";
import { getStatus } from "../memory/status";
import { hasLoneSurrogate } from "../text/chunk";

export type ValidityState = "current" | "replaced" | "ended" | "wrong";

export interface SupersededBy {
  id: string;
  preview: string;
}

export interface ValiditySummary {
  /** Effective start: COALESCE(valid_from, created_at). */
  validFrom: number;
  /** Whether valid_from was stated, not defaulted from created_at. */
  validFromStated: boolean;
  validUntil: number | null;
  validityState: ValidityState;
  /** The live closer, when validityState is "replaced"; null otherwise. */
  supersededBy: SupersededBy | null;
  retractedSource: boolean;
}

/**
 * Brain191: superseded_by_json was a bare unbounded JSON.parse cast — a
 * planted/legacy value could carry an oversized blob parsed on every
 * entries-returning surface, with unbounded id/preview (lone surrogates
 * included) echoed verbatim as the live closer. Producer shape only
 * (supersededBySql: json_object id + substr(content,1,60)): bounded blob,
 * plain object with exactly id/preview, clean bounded id, bounded preview;
 * unverifiable reads absent (validity degrades to "ended", never invents a
 * closer). Complete astral text stays.
 */
export function parseSupersededBy(raw: string | null | undefined): SupersededBy | null {
  if (!raw || raw.length > 4096) return null;
  let parsed: unknown;
  try { parsed = JSON.parse(raw); } catch { return null; }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return null;
  const keys = Object.keys(parsed);
  if (keys.length !== 2 || !keys.includes("id") || !keys.includes("preview")) return null;
  const { id, preview } = parsed as { id: unknown; preview: unknown };
  if (typeof id !== "string" || id.length === 0 || id.length > 128
    || hasLoneSurrogate(id) || id.includes("\uFFFD") || /[\u0000-\u001f\u007f]/.test(id)) return null;
  if (typeof preview !== "string" || preview.length > 240
    || hasLoneSurrogate(preview) || preview.includes("\uFFFD")) return null;
  return { id, preview };
}

export function validitySummary(row: {
  createdAt: number;
  validFrom?: number | null;
  validUntil?: number | null;
  tags: readonly string[];
  supersededBy?: SupersededBy | null;
}): ValiditySummary {
  // COALESCE(valid_from, created_at): only a NULL valid_from falls back.
  // UNKNOWN_START (0) is itself a stated column value ("true from before
  // any date this brain has", from an end-only fact) — real, but not a
  // date worth rendering as a start, so validFromStated is false for it too.
  const hasStatedFrom = row.validFrom !== null && row.validFrom !== undefined;
  const validFromStated = hasStatedFrom && row.validFrom !== UNKNOWN_START;
  const validUntil = row.validUntil ?? null;
  const supersededBy = row.supersededBy ?? null;
  const wrong = getStatus(row.tags as string[]) === "deprecated";
  const validityState: ValidityState =
    wrong ? "wrong" :
    validUntil !== null ? (supersededBy ? "replaced" : "ended") :
    "current";
  return {
    validFrom: hasStatedFrom ? (row.validFrom as number) : row.createdAt,
    validFromStated,
    validUntil,
    validityState,
    supersededBy,
    retractedSource: row.tags.includes(RETRACTED_SOURCE_TAG),
  };
}
