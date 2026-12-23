import { describe, expect, it } from "vitest";
import { judgeBareDeploy } from "../../scripts/predeploy-guard.mjs";

const PROD_CONFIG = `{
  "name": "second-brain",
  "routes": [{ "pattern": "brain.example.xyz", "custom_domain": true }],
  "d1_databases": [{ "binding": "DB", "database_id": "88791495-ec52-4bdd-89eb-8fa2bc5cd0dd" }],
  "kv_namespaces": [{ "binding": "OAUTH_KV", "id": "f417a33f7f2f4ae78d8d545d5359b583" }]
}`;
const FRESH_CONFIG = `{ "name": "second-brain", "d1_databases": [{ "binding": "DB", "database_name": "second-brain-db" }] }`;

describe("bare deploy guard", () => {
  it("blocks the production-shaped config (route + real IDs, no override file)", () => {
    const v = judgeBareDeploy({ files: ["wrangler.jsonc"], configText: PROD_CONFIG });
    expect(v.ok).toBe(false);
    expect(v.reasons.length).toBe(3);
  });
  it("blocks on a per-environment override alone", () => {
    expect(judgeBareDeploy({ files: ["wrangler.jsonc", "wrangler.personal.jsonc"], configText: FRESH_CONFIG }).ok).toBe(false);
  });
  it("lets a fresh self-host clone deploy normally", () => {
    expect(judgeBareDeploy({ files: ["wrangler.jsonc"], configText: FRESH_CONFIG }).ok).toBe(true);
    expect(judgeBareDeploy({ files: [], configText: "" }).ok).toBe(true);
  });
  it("a bare ALLOW_BARE_DEPLOY=1 no longer opens the gate", () => {
    expect(judgeBareDeploy({ files: [], configText: PROD_CONFIG, allow: "1" }).ok).toBe(false);
    expect(judgeBareDeploy({ files: [], configText: PROD_CONFIG, allow: "oops" }).ok).toBe(false);
  });
  it("a real reason overrides, and is marked overridden", () => {
    const v = judgeBareDeploy({ files: [], configText: PROD_CONFIG, allow: "owner ruled deploy, bookmark recorded" });
    expect(v.ok).toBe(true);
    expect(v.overridden).toBe(true);
  });
  it("placeholder IDs do not trip the guard", () => {
    const cfg = `{ "d1_databases": [{ "database_id": "REPLACE_ME" }], "kv_namespaces": [{ "id": "REPLACE_ME" }] }`;
    expect(judgeBareDeploy({ files: ["wrangler.jsonc"], configText: cfg }).ok).toBe(true);
  });
});

describe("bare deploy guard wiring", () => {
  it("npm predeploy lifecycle runs the guard before wrangler deploy", async () => {
    const { readFileSync } = await import("node:fs");
    const pkg = JSON.parse(readFileSync(new URL("../../package.json", import.meta.url).pathname, "utf8"));
    expect(pkg.scripts.predeploy).toContain("predeploy-guard.mjs");
    expect(pkg.scripts.deploy).toBe("wrangler deploy");
  });
});
