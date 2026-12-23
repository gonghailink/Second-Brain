import { SB_VERSION } from "./env";

/**
 * Backup version self-report (design 2026-12-24): one source of truth.
 * BRAIN_VERSION is the Worker version itself (SB_VERSION in env.ts, echoed
 * by /health and MCP initialize) — never a second hand-written number.
 * EXPORT_SCHEMA_VERSION is the /export payload format version (the body's
 * `version` field); bump it only when the export shape changes, and teach
 * parseImportBody the new value in the same change.
 */
export const BRAIN_VERSION = SB_VERSION;
export const EXPORT_SCHEMA_VERSION = 3;

export interface ExportMeta {
  brain_version: string;
  export_schema_version: number;
  exported_at: number;
  entries_count: number;
}

export function buildExportMeta(exportedAt: number, entriesCount: number): ExportMeta {
  return {
    brain_version: BRAIN_VERSION,
    export_schema_version: EXPORT_SCHEMA_VERSION,
    exported_at: exportedAt,
    entries_count: entriesCount,
  };
}

/** Response headers mirroring _meta, so a backup job can read the version
 *  without decrypting or parsing the payload. */
export function exportVersionHeaders(): Record<string, string> {
  return {
    "x-brain-version": BRAIN_VERSION,
    "x-export-schema": String(EXPORT_SCHEMA_VERSION),
  };
}
