import { describe, it, expect } from "vitest";
import { createHash } from "node:crypto";
import { BRAIN_VERSION, EXPORT_SCHEMA_VERSION, buildExportMeta, exportVersionHeaders } from "../../src/version";
import { SB_VERSION } from "../../src/env";
import { parseImportBody } from "../../src/entries/import";
// @ts-expect-error plain mjs script, no types
import { buildManifest } from "../../scripts/backup-manifest.mjs";

const entries = Array.from({ length: 40 }, (_, i) => ({ id: `e${i}` }));
const exportJson = {
  ok: true,
  exported_at: 1798047000000,
  version: EXPORT_SCHEMA_VERSION,
  _meta: buildExportMeta(1798047000000, entries.length),
  entries,
  edges: [],
  projects: [],
};

describe("backup version self-report", () => {
  it("single source: BRAIN_VERSION is SB_VERSION, headers mirror _meta", () => {
    expect(BRAIN_VERSION).toBe(SB_VERSION);
    expect(BRAIN_VERSION).toMatch(/^\d+\.\d+\.\d+$/);
    expect(exportVersionHeaders()).toEqual({
      "x-brain-version": BRAIN_VERSION,
      "x-export-schema": String(EXPORT_SCHEMA_VERSION),
    });
    expect(exportJson._meta.brain_version).toBe(BRAIN_VERSION);
    expect(exportJson._meta.entries_count).toBe(40);
  });

  it("importer accepts _meta payloads and legacy payloads without _meta", () => {
    expect(parseImportBody(exportJson).ok).toBe(true);
    const { _meta, ...legacy } = exportJson;
    expect(parseImportBody(legacy).ok).toBe(true);
    expect(parseImportBody({ version: 2, entries }).ok).toBe(true);
  });

  it("manifest carries real sha256/bytes and null gateway when unprobed", () => {
    const ciphertext = Buffer.from("fake-gpg-bytes");
    const m = buildManifest({
      exportJson, ciphertext, date: "2026-12-24", gitSha: "abc123", runId: "42",
    });
    expect(m.brain_version).toBe(BRAIN_VERSION);
    expect(m.entries_count).toBe(40);
    expect(m.ciphertext_bytes).toBe(ciphertext.length);
    expect(m.ciphertext_sha256).toBe(createHash("sha256").update(ciphertext).digest("hex"));
    expect(m.gateway_version).toBeNull();
    expect(m.gateway_version_source).toBe("unreachable");
  });

  it("gate refuses legacy, count mismatch, and thin exports", () => {
    const ciphertext = Buffer.from("x");
    const base = { ciphertext, date: "2026-12-24", gitSha: "s", runId: "1" };
    const { _meta, ...legacy } = exportJson;
    expect(() => buildManifest({ ...base, exportJson: legacy })).toThrow(/legacy_unversioned/);
    expect(() => buildManifest({
      ...base,
      exportJson: { ...exportJson, _meta: { ...exportJson._meta, entries_count: 39 } },
    })).toThrow(/entries_count/);
    expect(() => buildManifest({
      ...base,
      exportJson: { ...exportJson, entries: entries.slice(0, 5), _meta: buildExportMeta(1, 5) },
    })).toThrow(/suspicious/);
  });
});
