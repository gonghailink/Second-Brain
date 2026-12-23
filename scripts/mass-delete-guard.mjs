#!/usr/bin/env node
/**
 * Mass-delete guard: intercept accidental tree wipes before push.
 * Incident 2026-12-24: commit 684c144ef deleted 8,251 files / 1,248,926
 * lines (sparse-worktree mispush), including all 647 mesh letters.
 *
 * Usage: node scripts/mass-delete-guard.mjs [baseRef] [headRef]
 *   defaults: origin/main HEAD ; --staged checks the index instead.
 * Override (deliberate cleanup only): ALLOW_MASS_DELETE="<reason>" must be
 * a non-empty reason; it is printed, never silent.
 */
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

export const LIMITS = {
  deletedFiles: 50,
  deletedLines: 5000,
  deletedRatio: 0.02, // of base tree file count
  protectedDeleted: 10,
};
export const PROTECTED = [/^mesh\//, /^\.github\/workflows\//, /^src\//, /^test\//, /^db\//, /^wrangler/];

/** Pure judge. entries: [{status, path, added, deleted}] ; treeFiles: base count. */
export function judgeMassDelete(entries, treeFiles, overrideReason = "") {
  const dels = entries.filter((e) => e.status === "D");
  const deletedFiles = dels.length;
  const deletedLines = dels.reduce((s, e) => s + (e.deleted || 0), 0);
  const protectedDeleted = dels.filter((e) => PROTECTED.some((r) => r.test(e.path))).length;
  const ratio = treeFiles > 0 ? deletedFiles / treeFiles : 0;
  const breaches = [];
  if (deletedFiles > LIMITS.deletedFiles) breaches.push(`deleted_files=${deletedFiles}>${LIMITS.deletedFiles}`);
  if (deletedLines > LIMITS.deletedLines) breaches.push(`deleted_lines=${deletedLines}>${LIMITS.deletedLines}`);
  if (ratio > LIMITS.deletedRatio) breaches.push(`deleted_ratio=${ratio.toFixed(3)}>${LIMITS.deletedRatio}`);
  if (protectedDeleted > LIMITS.protectedDeleted)
    breaches.push(`protected_deleted=${protectedDeleted}>${LIMITS.protectedDeleted}`);
  const overridden = breaches.length > 0 && overrideReason.trim().length >= 8;
  return {
    ok: breaches.length === 0 || overridden,
    overridden,
    breaches,
    deletedFiles,
    deletedLines,
    protectedDeleted,
    ratio,
  };
}

function git(args) {
  return execFileSync("git", args, { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
}

export function collectEntries(base, head, staged) {
  const range = staged ? ["--cached"] : [`${base}...${head}`];
  const nameStatus = git(["diff", "--name-status", "-M", ...range]);
  const numstat = git(["diff", "--numstat", "-M", ...range]);
  const lines = new Map();
  for (const row of numstat.split("\n").filter(Boolean)) {
    const [a, d, ...p] = row.split("\t");
    lines.set(p.join("\t"), { added: a === "-" ? 0 : +a, deleted: d === "-" ? 0 : +d });
  }
  const entries = [];
  for (const row of nameStatus.split("\n").filter(Boolean)) {
    const parts = row.split("\t");
    const status = parts[0][0];
    const path = parts[parts.length - 1];
    const n = lines.get(path) || lines.get(parts.slice(1).join(" => ")) || { added: 0, deleted: 0 };
    entries.push({ status, path, ...n });
  }
  const treeFiles = staged
    ? git(["ls-files"]).split("\n").filter(Boolean).length
    : git(["ls-tree", "-r", "--name-only", base]).split("\n").filter(Boolean).length;
  return { entries, treeFiles };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const staged = args.includes("--staged");
  const refs = args.filter((a) => a !== "--staged");
  const [base = "origin/main", head = "HEAD"] = refs;
  const { entries, treeFiles } = collectEntries(base, head, staged);
  const verdict = judgeMassDelete(entries, treeFiles, process.env.ALLOW_MASS_DELETE || "");
  const tag = verdict.ok ? (verdict.overridden ? "OVERRIDDEN" : "OK") : "BLOCKED";
  console.log(
    `mass-delete-guard ${tag} deleted_files=${verdict.deletedFiles} deleted_lines=${verdict.deletedLines} ` +
      `protected=${verdict.protectedDeleted} ratio=${verdict.ratio.toFixed(4)} tree=${treeFiles}` +
      (verdict.breaches.length ? ` breaches=${verdict.breaches.join(",")}` : "") +
      (verdict.overridden ? ` reason="${process.env.ALLOW_MASS_DELETE}"` : ""),
  );
  if (!verdict.ok) {
    console.error('Refusing: looks like an accidental mass deletion. Deliberate? ALLOW_MASS_DELETE="<reason >=8 chars>"');
    process.exit(1);
  }
}
