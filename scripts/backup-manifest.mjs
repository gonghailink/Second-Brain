#!/usr/bin/env node
/**
 * Backup manifest sidecar (version self-report, design 2026-12-24).
 * Pure builder + CLI the brain-backup workflow calls after encrypting:
 *   node scripts/backup-manifest.mjs --export-json raw.json \
 *     --ciphertext backups/brain-DATE.json.gpg --date DATE \
 *     --git-sha SHA --run-id ID [--gateway-version X] --out manifest.json
 * Gate: _meta must exist and match the real entry count (>=30); the
 * ciphertext sha256/bytes are computed from the file, never hand-filled.
 * gateway_version is null + source "unreachable" unless probed live —
 * never guessed, never carried over from a previous day.
 */
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";

export function buildManifest({ exportJson, ciphertext, date, gitSha, runId, gatewayVersion = null }) {
  const meta = exportJson?._meta;
  if (!meta || typeof meta !== "object") {
    throw new Error("export has no _meta (legacy_unversioned); refusing to fabricate a manifest");
  }
  const entries = Array.isArray(exportJson.entries) ? exportJson.entries : [];
  if (entries.length < 30) throw new Error(`entry count suspicious: ${entries.length}`);
  if (meta.entries_count !== entries.length) {
    throw new Error(`_meta.entries_count ${meta.entries_count} != real ${entries.length}`);
  }
  if (typeof meta.brain_version !== "string" || !/^\d+\.\d+\.\d+$/.test(meta.brain_version)) {
    throw new Error(`_meta.brain_version not semver: ${meta.brain_version}`);
  }
  if (!Number.isInteger(meta.export_schema_version) || meta.export_schema_version < 1) {
    throw new Error(`_meta.export_schema_version invalid: ${meta.export_schema_version}`);
  }
  if (exportJson.version !== undefined && exportJson.version !== meta.export_schema_version) {
    throw new Error(`body version ${exportJson.version} != _meta schema ${meta.export_schema_version}`);
  }
  return {
    schema_version: 1,
    date,
    brain_version: meta.brain_version,
    export_schema_version: meta.export_schema_version,
    gateway_version: gatewayVersion ?? null,
    gateway_version_source: gatewayVersion ? "probed" : "unreachable",
    git_sha: gitSha,
    workflow_run_id: runId,
    entries_count: entries.length,
    ciphertext_bytes: ciphertext.length,
    ciphertext_sha256: createHash("sha256").update(ciphertext).digest("hex"),
    exported_at_utc: new Date(meta.exported_at).toISOString(),
  };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const args = {};
  for (let i = 2; i < process.argv.length; i += 2) args[process.argv[i].replace(/^--/, "")] = process.argv[i + 1];
  const manifest = buildManifest({
    exportJson: JSON.parse(readFileSync(args["export-json"], "utf8")),
    ciphertext: readFileSync(args.ciphertext),
    date: args.date,
    gitSha: args["git-sha"],
    runId: args["run-id"],
    gatewayVersion: args["gateway-version"],
  });
  writeFileSync(args.out, JSON.stringify(manifest, null, 2) + "\n");
  console.log(`manifest: brain ${manifest.brain_version} schema ${manifest.export_schema_version} entries ${manifest.entries_count} sha256 ${manifest.ciphertext_sha256.slice(0, 12)}…`);
}
