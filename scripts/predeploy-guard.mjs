#!/usr/bin/env node
/**
 * Runs automatically before `npm run deploy` (npm's `predeploy` lifecycle hook).
 * A non-zero exit here stops the deploy.
 *
 * WHAT THIS PROTECTS AGAINST
 *
 * A bare `wrangler deploy` against the shared wrangler.jsonc. That config now
 * carries the production custom-domain route and real D1/KV resource IDs, so
 * a bare deploy from any checkout targets the live Worker — with whatever
 * half-finished local state happens to be in the tree. Deployment is a ruled
 * act (checklist + owner nod + reversible bookmark first), never a routine
 * command someone or some agent fires because the build went green.
 *
 * HOW IT TELLS A SAFE DEPLOY FROM A BARE ONE
 *
 * It reads wrangler.jsonc itself. A fresh self-host clone whose config has no
 * custom-domain route and no real resource IDs deploys normally — nothing to
 * protect yet. The moment the config points at production (custom_domain
 * route, a UUID database_id, or a 32-hex KV namespace id), a bare deploy is
 * refused. A per-environment override file (wrangler.<env>.jsonc) also
 * refuses: that machine has a deliberate deploy path and must use it.
 *
 * Escape hatch (deliberate, auditable, never a bare "1"):
 *
 *   ALLOW_BARE_DEPLOY="<reason, at least 8 characters>" npm run deploy
 */

import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export const MIN_REASON_LENGTH = 8;

const UUID_RE = /"database_id"\s*:\s*"[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}"/i;
const KV_ID_RE = /"kv_namespaces"[\s\S]*?"id"\s*:\s*"[0-9a-f]{32}"/i;
const CUSTOM_DOMAIN_RE = /"custom_domain"\s*:\s*true/;
const OVERRIDE_RE = /^wrangler\.[A-Za-z0-9_-]+\.jsonc$/;

/**
 * Pure verdict, unit-tested. `files` is the repo-root listing, `configText`
 * the wrangler.jsonc contents ("" when absent), `allow` the raw
 * ALLOW_BARE_DEPLOY value.
 * @param {{ files?: string[], configText?: string, allow?: string }} [input]
 * @returns {{ ok: boolean, overridden: boolean, reasons: string[] }}
 */
export function judgeBareDeploy({ files = [], configText = "", allow = "" } = {}) {
  const reasons = [];
  const overrides = files.filter((f) => OVERRIDE_RE.test(f));
  if (overrides.length > 0) reasons.push(`per-environment override present: ${overrides.join(", ")}`);
  if (CUSTOM_DOMAIN_RE.test(configText)) reasons.push("wrangler.jsonc carries a production custom-domain route");
  if (UUID_RE.test(configText)) reasons.push("wrangler.jsonc carries a real D1 database_id");
  if (KV_ID_RE.test(configText)) reasons.push("wrangler.jsonc carries a real KV namespace id");

  if (reasons.length === 0) return { ok: true, overridden: false, reasons };
  if (typeof allow === "string" && allow.trim().length >= MIN_REASON_LENGTH) {
    return { ok: true, overridden: true, reasons };
  }
  return { ok: false, overridden: false, reasons };
}

function main() {
  const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
  const configPath = resolve(root, "wrangler.jsonc");
  const verdict = judgeBareDeploy({
    files: readdirSync(root),
    configText: existsSync(configPath) ? readFileSync(configPath, "utf8") : "",
    allow: process.env.ALLOW_BARE_DEPLOY ?? "",
  });
  if (verdict.ok) {
    if (verdict.overridden) {
      console.error(`⚠ Bare deploy allowed by explicit reason: ${process.env.ALLOW_BARE_DEPLOY}`);
    }
    process.exit(0);
  }
  console.error(`
✖ Refusing a bare deploy: this checkout points at production.

${verdict.reasons.map((r) => `  - ${r}`).join("\n")}

  A bare deploy ships whatever is in this tree straight to the live Worker.
  Deployment goes through the ruled path instead: deploy checklist green,
  owner nod, D1 Time Travel bookmark + current Worker version recorded
  first so the deploy stays reversible.

  If this bare deploy is genuinely the ruled one, say why:

    ALLOW_BARE_DEPLOY="<reason, at least ${MIN_REASON_LENGTH} characters>" npm run deploy
`);
  process.exit(1);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
