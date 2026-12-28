import { describe, expect, it } from "vitest";
import { makeSqliteD1 } from "../helpers/sqlite-d1";
import { makeTestEnv } from "../helpers/make-env";
import { D1Mock } from "../helpers/d1-mock";
import { initializeDatabase, resetDatabaseInit } from "../../src/db/init";
import type { Env } from "../../src/env";
import {
  hashToken,
  parseCompanyWorkspaces,
  resolveIdentityFromToken,
} from "../../src/lib/identity";
import { ensureTenantBootstrap } from "../../src/lib/tenancy";

// Brain169: companyWorkspaceIds is a scope grant packed by GROUP_CONCAT
// into comma-joined `id@created_at` segments. A planted workspace id
// containing a comma used to inject a fake segment naming a workspace
// the user never joined; text/negative created_at faked "oldest" and
// became the default team workspace.
describe("identity company workspaces packed face", () => {
  it("a comma-bearing planted workspace id cannot inject a victim segment", async () => {
    const d1 = makeSqliteD1();
    const env = { ...makeTestEnv(d1.db as unknown as D1Mock), AUTH_TOKEN: "owner-token" } as Env;
    resetDatabaseInit();
    await initializeDatabase(env);
    const roots = await ensureTenantBootstrap(env);
    const memberToken = "member-packed-token";
    const memberId = "usr-member-packed";
    const now = Date.now();
    await env.DB.batch([
      env.DB.prepare(
        `INSERT INTO users (id, name, role, token_hash, suspended, created_at) VALUES (?, 'Ada', 'member', ?, 0, ?)`,
      ).bind(memberId, await hashToken(memberToken), now),
      env.DB.prepare(`INSERT INTO workspaces (id, kind, name, created_at) VALUES ('ws-ada', 'personal', 'Ada', ?)`).bind(now),
      env.DB.prepare(`INSERT INTO memberships (user_id, workspace_id, created_at) VALUES (?, 'ws-ada', ?)`).bind(memberId, now),
      env.DB.prepare(`INSERT INTO memberships (user_id, workspace_id, created_at) VALUES (?, ?, ?)`).bind(memberId, roots.companyWorkspaceId, now),
      // Victim company workspace the member never joined.
      env.DB.prepare(`INSERT INTO workspaces (id, kind, name, created_at) VALUES ('ws-victim', 'company', 'Victim', ?)`).bind(now - 1000),
      // Planted company workspace the member DOES belong to, whose id
      // smuggles a `ws-victim@<created_at>` segment into the pack.
      env.DB.prepare(`INSERT INTO workspaces (id, kind, name, created_at) VALUES ('x,ws-victim', 'company', 'Plant', ?)`).bind(now),
      env.DB.prepare(`INSERT INTO memberships (user_id, workspace_id, created_at) VALUES (?, 'x,ws-victim', ?)`).bind(memberId, now),
      // Text created_at must not fake "oldest" (SQLite type order puts
      // text above every integer, and Number('0') sorted it first).
      env.DB.prepare(`INSERT INTO workspaces (id, kind, name, created_at) VALUES ('ws-text-time', 'company', 'Text', '0')`),
      env.DB.prepare(`INSERT INTO memberships (user_id, workspace_id, created_at) VALUES (?, 'ws-text-time', ?)`).bind(memberId, now),
    ]);
    const identity = await resolveIdentityFromToken(memberToken, env);
    expect(identity?.companyWorkspaceIds).toEqual([roots.companyWorkspaceId]);
    expect(identity?.companyWorkspaceIds).not.toContain("ws-victim");
    expect(identity?.companyWorkspaceIds).not.toContain("x");
    expect(identity?.companyWorkspaceIds).not.toContain("ws-text-time");
  });

  it("parse keeps only strict producer-shape segments, oldest first", () => {
    const now = Date.now();
    const packed = [
      `ws-new@${now}`,
      `ws-old@${now - 60_000}`,
      `ws-old@${now - 30_000}`, // duplicate: earliest claim wins
      "no-separator",
      `ws-zero@0`,
      `ws-negative@-5`,
      `ws-future@${now + 3_600_000}`,
      `ws-huge@9999999999999999`,
      `ws-text@abc`,
      `@${now}`,
      `${"w".repeat(129)}@${now}`,
      `ws-lone\ud800@${now}`,
      `ws-astral-\u{1f600}@${now - 120_000}`,
    ].join(",");
    const ids = parseCompanyWorkspaces(packed);
    expect(ids).toEqual(["ws-astral-\u{1f600}", "ws-old", "ws-new"]);
    expect(ids.join(",")).not.toContain("\ufffd");
    expect(parseCompanyWorkspaces(null)).toEqual([]);
    expect(parseCompanyWorkspaces(undefined)).toEqual([]);
    expect(parseCompanyWorkspaces("")).toEqual([]);
    expect(parseCompanyWorkspaces("x".repeat(1024 * 1024 + 1))).toEqual([]);
  });
});
