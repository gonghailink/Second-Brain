/**
 * Brain170: the trash listing's stored face. Held state was read with a
 * bare JSON.parse that read every failure as not-held, so a string-form,
 * padded, or non-string-element tags value in row_json unmasked a held
 * row's preview in GET /trash and list_recent(in_trash). The deleted
 * event's client/channel and the row source were echoed unbounded with
 * lone surrogates intact. Unverifiable held state now masks like a
 * recognized hold; display text is rebuilt to producer shape.
 */
import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { makeSqliteD1, type SqliteD1 } from "../helpers/sqlite-d1";
import { makeTestEnv, makeMemoryKV } from "../helpers/make-env";
import { resetDatabaseInit, initializeDatabase } from "../../src/db/init";
import { ensureTenantBootstrap } from "../../src/lib/tenancy";
import { listTrash, trashRowHeld, parseDeletedEventFace } from "../../src/memory/trash-list";
import { DEFAULTS } from "../../src/config";
import type { Env } from "../../src/env";
import type { Identity } from "../../src/lib/identity";

const CONFIG = { ...DEFAULTS, TRASH_RETENTION_DAYS: 14 };

let sqlite: SqliteD1;
let env: Env;
let owner: Identity;

function seedTrashRaw(id: string, deletedAt: number, rowJson: unknown, content = `secret content for ${id}`) {
  sqlite.db.prepare(
    `INSERT INTO entries_trash (id, workspace_id, actor_id, content, row_json, edges_json, vector_ids, deleted_at, deleted_by, channel, reason, nonce)
     VALUES (?, ?, ?, ?, ?, '[]', '[]', ?, ?, 'rest', 'forget', ?)`,
  ).bind(
    id, owner.personalWorkspaceId, owner.userId, content,
    typeof rowJson === "string" ? rowJson : JSON.stringify(rowJson),
    deletedAt, owner.userId, `nonce-${id}`,
  ).run();
}

function seedDeletedEventRaw(entryId: string, at: number, payload: string) {
  sqlite.db.prepare(
    `INSERT INTO entry_events (id, entry_id, actor_id, event, payload, created_at) VALUES (?, ?, '', 'deleted', ?, ?)`,
  ).bind(`ev-${entryId}-${at}`, entryId, payload, at).run();
}

beforeEach(async () => {
  resetDatabaseInit();
  sqlite = makeSqliteD1();
  env = makeTestEnv(undefined, { DB: sqlite.db as unknown as Env["DB"], OAUTH_KV: makeMemoryKV() });
  await initializeDatabase(env);
  const roots = await ensureTenantBootstrap(env);
  owner = {
    userId: roots.ownerUserId, role: "admin",
    personalWorkspaceId: roots.ownerPersonalWorkspaceId,
    companyWorkspaceIds: [roots.companyWorkspaceId], defaultShare: "",
  };
});

afterEach(() => sqlite?.close());

describe("trash list stored face (brain170)", () => {
  it("masks unverifiable held state: string-form, padded, non-string, and object-form tags", async () => {
    seedTrashRaw("string-form", 1000, { source: "api", tags: " quarantine:instruction " });
    seedTrashRaw("padded", 2000, { source: "api", tags: [`quarantine:instruction${"x".repeat(600)}`] });
    seedTrashRaw("non-string", 3000, { source: "api", tags: [42, "quarantine:instruction"] });
    seedTrashRaw("object-form", 4000, { source: "api", tags: { "quarantine:instruction": true } });
    seedTrashRaw("clean-held", 5000, { source: "api", tags: ["quarantine:instruction", "status:draft"] });
    seedTrashRaw("legacy-no-tags", 6000, { source: "api" }, "an ordinary legacy note 😀");
    seedTrashRaw("clean-ordinary", 7000, { source: "api", tags: ["topic:notes"] }, "an ordinary trashed note 😀");

    const result = await listTrash(env, owner, { limit: 20, config: CONFIG });
    const byId = new Map(result.items.map((i) => [i.id, i]));
    for (const id of ["string-form", "padded", "non-string", "object-form", "clean-held"]) {
      expect(byId.get(id)!.held, id).toBe(true);
      expect(byId.get(id)!.preview, id).toBe("");
    }
    expect(byId.get("legacy-no-tags")!.held).toBe(false);
    expect(byId.get("legacy-no-tags")!.preview).toBe("an ordinary legacy note 😀");
    expect(byId.get("clean-ordinary")!.held).toBe(false);
    expect(byId.get("clean-ordinary")!.preview).toBe("an ordinary trashed note 😀");
    expect(JSON.stringify(result)).not.toContain("\uFFFD");
  });

  it("rebuilds deleted-event client/channel and row source to producer shape", async () => {
    seedTrashRaw("bad-client", 1000, { source: "api", tags: [] });
    seedDeletedEventRaw("bad-client", 1000, JSON.stringify({ client: "\ud800bad", channel: "rest" }));
    seedTrashRaw("oversized-payload", 2000, { source: "api", tags: [] });
    seedDeletedEventRaw("oversized-payload", 2000, JSON.stringify({ client: "x".repeat(20_000), channel: "rest" }));
    seedTrashRaw("bad-source", 3000, { source: "\ud800api", tags: [] });
    seedTrashRaw("clean-face", 4000, { source: "api", tags: [] });
    seedDeletedEventRaw("clean-face", 4000, JSON.stringify({ client: "Claude 😀", channel: "mcp" }));

    const result = await listTrash(env, owner, { limit: 20, config: CONFIG });
    const byId = new Map(result.items.map((i) => [i.id, i]));
    expect(byId.get("bad-client")!.client).toBeNull();
    expect(byId.get("bad-client")!.channel).toBe("rest");
    expect(byId.get("oversized-payload")!.client).toBeNull();
    expect(byId.get("oversized-payload")!.channel).toBeNull();
    expect(byId.get("bad-source")!.source).toBeNull();
    expect(byId.get("clean-face")!.client).toBe("Claude 😀");
    expect(byId.get("clean-face")!.channel).toBe("mcp");
    expect(byId.get("clean-face")!.source).toBe("api");
    expect(JSON.stringify(result)).not.toContain("\uFFFD");
  });

  it("helper faces: null tags read not-held, corrupt reads held, bad payloads read absent", () => {
    expect(trashRowHeld(null)).toBe(false);
    expect(trashRowHeld("[]")).toBe(false);
    expect(trashRowHeld('["quarantine:instruction"]')).toBe(true);
    expect(trashRowHeld("not json")).toBe(true);
    expect(trashRowHeld('" quarantine:instruction "')).toBe(true);
    expect(parseDeletedEventFace(null)).toEqual({ client: null, channel: null });
    expect(parseDeletedEventFace("[1,2]")).toEqual({ client: null, channel: null });
    expect(parseDeletedEventFace('{"client":"a\\nb","channel":"rest"}')).toEqual({ client: null, channel: "rest" });
  });
});
