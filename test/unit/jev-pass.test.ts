import { describe, it, expect } from "vitest";
import { runJevPass } from "../../src/jev/pass";
import type { JevJudgment } from "../../src/jev/criteria";
import { writeOverrides } from "../../src/config";
import { makeMemoryKV, makeVectorizeMock, ownedBy } from "../helpers/make-env";
import type { Env } from "../../src/env";

// A bespoke in-memory D1 implementing exactly the statements runJevPass
// issues (the shared D1Mock is pattern-matched to other passes' SQL).
interface Row { id: string; content: string; tags: string; source: string; actor_id: string; vector_ids: string; workspace_id: string; created_at: number }
interface Ev { entry_id: string; event: string; payload: string }

class FakeDb {
  entries = new Map<string, Row>();
  events: Ev[] = [];
  prepare(sql: string) {
    const db = this;
    let args: unknown[] = [];
    const stmt: any = {
      bind(...a: unknown[]) { args = a; return stmt; },
      async all() {
        if (sql.includes("COUNT(*) AS c FROM entry_events")) {
          const ids = args as string[];
          const counts = new Map<string, number>();
          for (const e of db.events) if (e.event === "jev_verdict" && ids.includes(e.entry_id)) counts.set(e.entry_id, (counts.get(e.entry_id) ?? 0) + 1);
          return { results: [...counts.entries()].map(([entry_id, c]) => ({ entry_id, c })) };
        }
        if (sql.includes("WHERE id IN")) {
          const ids = args as string[];
          // Copies, like a real D1 read: a later stored-row mutation must
          // NOT be visible through the candidate the pass already read.
          return { results: ids.map(id => db.entries.get(id)).filter(Boolean).map(r => ({ ...r! })) };
        }
        // nightly candidate sweep
        const since = args[0] as number; const lim = args[1] as number;
        const final = new Set(db.events.filter(e => e.event === "jev_verdict" && JSON.parse(e.payload).final === 1).map(e => e.entry_id));
        const rows = [...db.entries.values()]
          .filter(r => r.created_at >= since && !final.has(r.id))
          .sort((a, b) => a.created_at - b.created_at)
          .slice(0, lim)
          .map(r => ({ ...r }));
        return { results: rows };
      },
      async first() {
        if (sql.includes("WHERE id = ?")) {
          const r = db.entries.get(args[0] as string);
          return r ? { ...r } : null;
        }
        throw new Error("FakeDb: unhandled first SQL: " + sql.slice(0, 60));
      },
      async run() {
        if (sql.startsWith("UPDATE entries SET tags")) {
          const [tags, vectorIds, id, tagsGuard, contentGuard, vectorIdsGuard, workspaceGuard] = args as string[];
          const row = db.entries.get(id);
          if (!row || row.tags !== tagsGuard || row.content !== contentGuard
            || row.vector_ids !== vectorIdsGuard || row.workspace_id !== workspaceGuard) return { meta: { changes: 0 } };
          row.tags = tags; row.vector_ids = vectorIds;
          return { meta: { changes: 1 } };
        }
        if (sql.startsWith("INSERT INTO entry_events")) {
          const [, entry_id, , event, payload] = args as string[];
          db.events.push({ entry_id, event, payload });
          return { meta: { changes: 1 } };
        }
        throw new Error("FakeDb: unhandled run SQL: " + sql.slice(0, 60));
      },
    };
    return stmt;
  }
  async batch(stmts: any[]) {
    const out = [];
    for (const s of stmts) out.push(await s.run());
    return out;
  }
}

const OWNER = "usr-050d1afa-0941-42c5-ae45-803c1db3fa02";
const ALADDIN = "usr-0b3d1042-f4c6-4243-8c54-b08730d09f7f";
const NOW = 1_800_000_000_000;

function judgment(verdict: "pass" | "review" | "reject", score: number): JevJudgment {
  return {
    verdict, score, modelScore: score,
    breakdown: { coverage: score, hardness: score, consistency: score, timeliness: score },
    hardGate: verdict === "reject" ? "FAIL(未打标关键数字 100%>30%)" : "PASS",
    predictionIssue: false, divergence: false, reasons: ["test"], risks: [],
  };
}

async function setup(mode: string) {
  const db = new FakeDb();
  const env = {
    DB: db,
    OAUTH_KV: makeMemoryKV(),
    VECTORIZE: makeVectorizeMock({ getByIds: ownedBy({ v1: "m-bad" }) }),
  } as unknown as Env;
  await writeOverrides(env, { CHAT_PROVIDER: "external", JEV_GATE_MODE: mode } as any);
  return { db, env };
}

function add(db: FakeDb, row: Partial<Row> & { id: string }) {
  db.entries.set(row.id, {
    content: "body", tags: "[]", source: "api", actor_id: OWNER, vector_ids: "[]", workspace_id: "ws-1",
    created_at: NOW - 1000, ...row,
  });
}

describe("runJevPass modes (D7 two-stage gate)", () => {
  it("off: judges nothing", async () => {
    const { db, env } = await setup("off");
    add(db, { id: "m1", actor_id: ALADDIN, source: "aladdin-engine" });
    const s = await runJevPass(env, { now: NOW, judge: async () => judgment("reject", 0.1) });
    expect(s.judged).toBe(0);
    expect(db.events).toHaveLength(0);
  });

  it("shadow: audits a machine REJECT without tagging or holding", async () => {
    const { db, env } = await setup("shadow");
    add(db, { id: "m1", actor_id: ALADDIN, source: "aladdin-engine", vector_ids: "[\"v1\"]" });
    const s = await runJevPass(env, { now: NOW, judge: async () => judgment("reject", 0.1) });
    expect(s.judged).toBe(1);
    expect(s.held).toBe(0);
    expect(db.entries.get("m1")!.tags).toBe("[]");
    expect(db.entries.get("m1")!.vector_ids).toBe("[\"v1\"]");
    const ev = db.events.find(e => e.entry_id === "m1")!;
    expect(JSON.parse(ev.payload).action).toBe("shadow");
  });

  it("tag (stage 1): a human REJECT is tagged, never held", async () => {
    const { db, env } = await setup("tag");
    add(db, { id: "h1", actor_id: OWNER, source: "memos-api" });
    const s = await runJevPass(env, { now: NOW, judge: async () => judgment("reject", 0.1) });
    expect(s.held).toBe(0);
    const tags = JSON.parse(db.entries.get("h1")!.tags) as string[];
    expect(tags).toContain("jev:reject");
    expect(tags).toContain("jev:score-10");
    expect(tags.some(t => t.startsWith("quarantine:"))).toBe(false);
  });

  it("gate (stage 2): a machine REJECT is held out of recall, vectors cleared", async () => {
    const { db, env } = await setup("gate");
    add(db, { id: "m-bad", actor_id: ALADDIN, source: "aladdin-engine", vector_ids: "[\"v1\"]" });
    const s = await runJevPass(env, { now: NOW, judge: async () => judgment("reject", 0.1) });
    expect(s.held).toBe(1);
    const row = db.entries.get("m-bad")!;
    const tags = JSON.parse(row.tags) as string[];
    expect(tags).toContain("quarantine:jev");
    expect(tags).toContain("jev:reject");
    expect(row.vector_ids).toBe("[]");
    expect(JSON.parse(db.events.find(e => e.entry_id === "m-bad")!.payload).action).toBe("held");
  });

  it("gate: a machine PASS is tagged only; a human REJECT is tagged only (the red line)", async () => {
    const { db, env } = await setup("gate");
    add(db, { id: "m-good", actor_id: ALADDIN, source: "aladdin-engine" });
    add(db, { id: "h-bad", actor_id: OWNER, source: "memos-api" });
    const s = await runJevPass(env, {
      now: NOW, limit: 5,
      judge: async (e) => e.source === "aladdin-engine" ? judgment("pass", 0.95) : judgment("reject", 0.05),
    });
    expect(s.held).toBe(0);
    expect(JSON.parse(db.entries.get("m-good")!.tags)).toContain("jev:pass");
    const hTags = JSON.parse(db.entries.get("h-bad")!.tags) as string[];
    expect(hTags).toContain("jev:reject");
    expect(hTags.some(t => t.startsWith("quarantine:"))).toBe(false);
  });

  it("never sends the key vault to the judge", async () => {
    const { db, env } = await setup("gate");
    add(db, { id: "e5dc39ff-0000-4000-8000-000000000000", actor_id: ALADDIN, source: "aladdin-engine" });
    let called = 0;
    const s = await runJevPass(env, { now: NOW, judge: async () => { called++; return judgment("reject", 0); } });
    expect(called).toBe(0);
    expect(s.skipped).toBe(1);
  });

  it("CAS retry: tags moved during the judgement, content identical — the verdict commits against the fresh tags", async () => {
    const { db, env } = await setup("tag");
    add(db, { id: "m1", actor_id: ALADDIN, source: "aladdin-engine", tags: "[\"orig\"]" });
    const s = await runJevPass(env, {
      now: NOW,
      judge: async () => {
        // A concurrent writer (capture-time classify) retags mid-judgement.
        db.entries.get("m1")!.tags = "[\"orig\",\"kind:episodic\"]";
        return judgment("pass", 0.9);
      },
    });
    expect(s.judged).toBe(1);
    expect(s.passed).toBe(1);
    expect(s.skipped).toBe(0);
    const tags = JSON.parse(db.entries.get("m1")!.tags) as string[];
    expect(tags).toContain("kind:episodic");
    expect(tags).toContain("jev:pass");
    expect(JSON.parse(db.events[0].payload).final).toBe(1);
  });

  it("CAS drop: content moved during the judgement — no verdict commits, the attempt stays on the record", async () => {
    const { db, env } = await setup("gate");
    add(db, { id: "m1", actor_id: ALADDIN, source: "aladdin-engine", tags: "[\"orig\"]" });
    const s = await runJevPass(env, {
      now: NOW,
      judge: async () => {
        db.entries.get("m1")!.content = "rewritten while the court deliberated";
        return judgment("reject", 0.1);
      },
    });
    expect(s.judged).toBe(0);
    expect(s.rejected).toBe(0);
    expect(s.held).toBe(0);
    expect(s.skipped).toBe(1);
    expect(JSON.parse(db.entries.get("m1")!.tags)).toEqual(["orig"]);
    const ev = JSON.parse(db.events[0].payload);
    expect(ev.final).toBe(0);
    expect(ev.cas_conflict).toBe(true);
  });

  it("a judge failure is an audit row and a retry, never a verdict", async () => {
    const { db, env } = await setup("tag");
    add(db, { id: "m1", actor_id: ALADDIN, source: "aladdin-engine" });
    const s = await runJevPass(env, {
      now: NOW,
      judge: async () => { throw new Error("court unreachable"); },
    });
    expect(s.errors).toBe(1);
    expect(s.judged).toBe(0);
    expect(db.entries.get("m1")!.tags).toBe("[]");
    expect(JSON.parse(db.events[0].payload).final).toBe(0);
  });

  it("body116: reasons/risks/error caps never split an astral pair into the audit payload", async () => {
    const { db, env } = await setup("tag");
    add(db, { id: "m1", actor_id: ALADDIN, source: "aladdin-engine" });
    const crossing = "x".repeat(299) + "\u{1F600}" + "tail";
    const inside = "x".repeat(298) + "\u{1F600}";
    const j = judgment("pass", 0.9);
    j.reasons = [crossing, inside];
    j.risks = [crossing];
    await runJevPass(env, { now: NOW, judge: async () => j });
    const payload = JSON.parse(db.events[0].payload);
    expect(payload.reasons[0]).toBe("x".repeat(299));
    expect(payload.reasons[1]).toBe(inside);
    expect(payload.risks[0]).toBe("x".repeat(299));

    const second = await setup("tag");
    add(second.db, { id: "m2", actor_id: ALADDIN, source: "aladdin-engine" });
    await runJevPass(second.env, {
      now: NOW,
      judge: async () => { throw new Error(crossing); },
    });
    expect(JSON.parse(second.db.events[0].payload).error).toBe("x".repeat(299));
  });

  it("body135: unverifiable stored tags are never judged, clean rows still are", async () => {
    const { db, env } = await setup("gate");
    add(db, { id: "bad-json", actor_id: ALADDIN, source: "aladdin-engine", tags: "{oops" });
    add(db, { id: "string-form", actor_id: ALADDIN, source: "aladdin-engine", tags: '"quarantine:jev"' });
    add(db, { id: "object-form", actor_id: ALADDIN, source: "aladdin-engine", tags: '{"quarantine:jev":1}' });
    add(db, { id: "clean", actor_id: ALADDIN, source: "aladdin-engine", tags: '["topic:😀"]' });
    const judged: string[] = [];
    const s = await runJevPass(env, {
      now: NOW, entryIds: ["bad-json", "string-form", "object-form", "clean"],
      judge: async (input: any) => { judged.push(input.content); return judgment("pass", 0.9); },
    });
    expect(judged).toHaveLength(1);
    expect(s.judged).toBe(1);
    expect(s.skipped).toBe(3);
    // Corrupt columns untouched -- no verdict write overwrote them.
    expect(db.entries.get("bad-json")!.tags).toBe("{oops");
    expect(db.entries.get("string-form")!.tags).toBe('"quarantine:jev"');
    expect(JSON.parse(db.entries.get("clean")!.tags)).toContain("jev:pass");
  });
});
