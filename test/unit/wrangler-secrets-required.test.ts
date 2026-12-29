/**
 * Secret names declared in wrangler.jsonc `secrets.required` must match the
 * secret-typed fields in src/env.ts. Names only — values never enter the
 * repo. An undeclared secret deploys silently and only fail-closes at
 * runtime; a declared-but-unused name blocks deploys for nothing.
 */
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const ROOT = resolve(import.meta.dirname, "../..");

// Env fields documented in src/env.ts as Worker secrets (never vars).
// GW_ENGINES_BASE / PAYMENT_CHANNELS_ENABLED / VECTORIZE_GRACE_MS are vars
// and deliberately excluded.
const SECRET_ENV_FIELDS = [
  "AUTH_TOKEN",
  "EMBEDDING_API_KEY",
  "CHAT_API_KEY",
  "MESH_ANNOUNCE_TOKEN",
  "CAPABILITY_TICKET_SECRET",
  "STRIPE_WEBHOOK_SECRET",
];

function requiredSecrets(): string[] {
  const raw = readFileSync(resolve(ROOT, "wrangler.jsonc"), "utf8");
  const stripped = raw.replace(/^\s*\/\/.*$/gm, "");
  const config = JSON.parse(stripped);
  return config.secrets?.required ?? [];
}

describe("wrangler secrets.required", () => {
  it("declares exactly the secret-typed env fields", () => {
    expect([...requiredSecrets()].sort()).toEqual(
      [...SECRET_ENV_FIELDS].sort(),
    );
  });

  it("every declared name is a field in src/env.ts or the generated Env", () => {
    const envTs = readFileSync(resolve(ROOT, "src/env.ts"), "utf8");
    for (const name of requiredSecrets()) {
      // AUTH_TOKEN comes from the generated Cloudflare.Env; the rest are
      // declared explicitly in src/env.ts.
      if (name === "AUTH_TOKEN") continue;
      expect(envTs).toContain(`${name}?: string;`);
    }
  });

  it("carries names only, no values", () => {
    for (const name of requiredSecrets()) {
      expect(name).toMatch(/^[A-Z][A-Z0-9_]*$/);
    }
  });
});
