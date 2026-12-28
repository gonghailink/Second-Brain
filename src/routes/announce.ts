// Fork patch #7: brain-activity announcer (协同通讯 T7, 2026-12-04).
// The brain reads its own entry_events ledger and broadcasts digests to the
// team mesh channel "brain-activity", replacing the commander-side polling
// script. Two tiers (T2 分级, canon in 《六弟交接区》 协同通讯调优单):
//   rt (real-time tier, poked every minute by the gw cron router):
//      created / shared / unshared / held / released / deleted / purged
//   dg (digest tier, poked every 15 minutes):
//      updated / appended / status_changed / insight_confirmed /
//      insight_dismissed / reverted / superseded / validity_changed /
//      flagged / jev_verdict
// Test/smoke entries never reach the broadcast (T9). The endpoint only
// accepts the dedicated announcer member or an admin; publishing uses the
// announcer member's own token (env.MESH_ANNOUNCE_TOKEN, a Worker secret).
import type { Env } from "../env";
import { json } from "../lib/http";
import { requireIdentity } from "../lib/identity";
import { checkAnnounceBrake, expensiveReadDenyResponse } from "../lib/expensive-read-firewall";
import { isHeld, parseStoredTagsStrict } from "../quarantine/tags";
import { hasLoneSurrogate, sliceWholeChars, stripLoneSurrogates } from "../text/chunk";

const TEAM_WS = "ws-b0cbfb3e-d55e-49b9-a2a9-4dbad2eea9af";
const ANNOUNCE_MEMBER_ID = "usr-e79a7487-9535-4627-9a44-2fb054c5cc0e";
const WM_KEY = "announce:wm:v1";
const MESH_URL = "https://gw.333200.xyz/mcp/mesh";

// Firewall (registry: announce mesh response body cap): the mesh
// endpoint is our own gateway, but the reply bytes are still
// upstream-controlled and only checked for "stored" — an unbounded
// resp.text() buffered a huge (or endless) body whole into isolate
// memory on every poke, the same shape capped on the ICS/IMAP/
// external-AI/Notion/Workers-AI faces. The real ack is a small
// JSON-RPC/SSE reply, far under this cap. An over-cap reply fails
// the publish and does not advance the watermark, so the next
// scheduled poke retries.
export const MAX_ANNOUNCE_RESPONSE_BYTES = 64 * 1024;

// Brain155: decode fatally — a bad-byte ack is unverifiable (null, retry
// next poke), never a U+FFFD-rewritten text checked for "stored".
export async function readAnnounceBody(resp: Response): Promise<string | null> {
  const declared = Number(resp.headers?.get?.("content-length"));
  if (Number.isFinite(declared) && declared > MAX_ANNOUNCE_RESPONSE_BYTES) {
    await resp.body?.cancel().catch(() => {});
    return null;
  }
  if (!resp.body) {
    const text = await resp.text();
    return new TextEncoder().encode(text).byteLength > MAX_ANNOUNCE_RESPONSE_BYTES ? null : text;
  }
  const reader = resp.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > MAX_ANNOUNCE_RESPONSE_BYTES) {
      await reader.cancel().catch(() => {});
      return null;
    }
    chunks.push(value);
  }
  const merged = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }
  try {
    return new TextDecoder("utf-8", { fatal: true, ignoreBOM: false }).decode(merged);
  } catch {
    return null;
  }
}

// The tier event lists live as literals in the two SQL statements below.
// Strongest verb wins when one entry has several events in the window.
const RT_PRIORITY = ["purged", "deleted", "held", "released", "shared", "unshared", "created"];
const DG_PRIORITY = [
  "jev_verdict", "held", "flagged", "superseded", "reverted", "validity_changed",
  "status_changed", "insight_confirmed", "insight_dismissed", "appended", "updated",
];

const VERB: Record<string, string> = {
  created: "新入脑", appended: "续写", updated: "修改", shared: "共享入团队层",
  unshared: "改回个人", deleted: "移入回收站", purged: "彻底删除", held: "被搁置",
  released: "已放行", status_changed: "状态变更", insight_confirmed: "洞察确认",
  insight_dismissed: "洞察忽略", reverted: "版本回退", superseded: "被取代",
  validity_changed: "有效期变更", flagged: "待核验", jev_verdict: "判决留痕",
};

const ACTORS: Record<string, string> = {
  "usr-050d1afa": "掌舵人", "usr-db02a2a6": "DeepRhys", "usr-42df8d4a": "六弟",
  "usr-1c4ea95b": "总工程师", "usr-851769fb": "哨兵", "usr-0b3d1042": "阿拉丁",
  "usr-16b22174": "gw", "usr-3ffa9d02": "调度官", "usr-e79a7487": "播报员",
};

function actorName(actorId: string | null): string {
  if (!actorId) return "系统";
  return ACTORS[actorId.slice(0, 12)] ?? `成员${actorId.slice(4, 12)}`;
}

// Brain157: this mask was a bare JSON.parse — a string-form column
// ('" quarantine:instruction "') parsed to a bare string, a hold tag padded
// past 512 chars was no producer shape at all, and a corrupt column
// fell through the catch, all reading as not held and leaking the
// held entry's title into the mesh broadcast. Brain152/153 sealed
// the re-embed and MCP faces with the strict producer-shape parse;
// the broadcast face was the remaining leak. Unverifiable held state
// masks the title, same as a recognized hold. The title cut also
// split astral pairs at 42 chars and shipped stored lone surrogates
// to be rewritten U+FFFD downstream; whole-char slice + strip now.
export function titleOf(content: string | null, tagsRaw?: string | null): string {
  // Held (quarantined) entries never leak their title to the broadcast:
  // the event verb and actor are announced, the content stays masked.
  const tags = parseStoredTagsStrict(tagsRaw);
  if (tags === null || isHeld(tags)) return "（已搁置条目）";
  if (!content) return "（已删除条目）";
  for (const line of content.split("\n")) {
    const t = stripLoneSurrogates(line.replace(/^#+\s*/, "").trim());
    if (t) return sliceWholeChars(t, 42);
  }
  return "（无标题）";
}

export function isTestEntry(tagsRaw: string | null): boolean {
  // Brain157: same bare parse, plus a substring fallback that let a
  // planted '"smoke"' anywhere in a corrupt column suppress a real
  // entry's announcement. Only a strict producer-shape tag list can
  // mark an entry as test traffic; unverifiable announces (masked).
  const tags = parseStoredTagsStrict(tagsRaw);
  return tags !== null && tags.some((t) => t === "smoke" || t === "test");
}

interface Wm { rt: [number, string]; dg: [number, string] }

// Brain161: the watermark blob was a bare JSON.parse cast checked only
// with Array.isArray — a planted future timestamp (or a string one,
// which SQLite type ordering ranks above every integer created_at)
// stuck that tier's announcer forever, silently: every poke scanned
// past nothing and announced 0. A non-string/huge id did the same at
// equal timestamps, and the blob itself was parsed unbounded. The
// producer writes exactly {rt:[ms,eventId],dg:[ms,eventId]} (initial
// [0,""]); rebuild only that shape, per tier, so one poisoned tier
// restarts from zero (bounded re-announce, LIMIT 300) without
// dragging the healthy tier back with it.
// Brain234: the 4096-char cap still let a planted KV blob nest ~2000
// brackets deep inside the budget and hand JSON.parse a depth bomb on
// every announcer poke, though the producer shape is depth 2. Pre-scan
// bracket depth (strings/escapes not counted); over-cap reads fresh,
// same fail-closed shape as an unverifiable blob.
function announceWmTooDeep(raw: string): boolean {
  let depth = 0, inStr = false, esc = false;
  for (const ch of raw) {
    if (inStr) { if (esc) esc = false; else if (ch === "\\") esc = true; else if (ch === '"') inStr = false; continue; }
    if (ch === '"') inStr = true;
    else if (ch === "{" || ch === "[") { if (++depth > 8) return true; }
    else if (ch === "}" || ch === "]") depth--;
  }
  return false;
}

export function parseStoredAnnounceWm(raw: string | null, now = Date.now()): Wm {
  const fresh = (): Wm => ({ rt: [0, ""], dg: [0, ""] });
  if (!raw || raw.length > 4096 || announceWmTooDeep(raw)) return fresh();
  let p: unknown;
  try { p = JSON.parse(raw); } catch { return fresh(); }
  if (!p || typeof p !== "object" || Array.isArray(p)) return fresh();
  const tier = (v: unknown): [number, string] => {
    if (!Array.isArray(v) || v.length !== 2) return [0, ""];
    const [ts, id] = v;
    if (!Number.isSafeInteger(ts) || ts < 0 || ts > now + 60_000) return [0, ""];
    if (typeof id !== "string" || id.length > 128 || hasLoneSurrogate(id)
      || /[\u0000-\u001f\u007f]/.test(id)) return [0, ""];
    if (ts === 0 && id !== "") return [0, ""];
    return [ts, id];
  };
  const o = p as Record<string, unknown>;
  return { rt: tier(o.rt), dg: tier(o.dg) };
}

async function loadWm(env: Env): Promise<Wm> {
  try {
    return parseStoredAnnounceWm(await env.OAUTH_KV.get(WM_KEY));
  } catch { /* start fresh */ }
  return { rt: [0, ""], dg: [0, ""] };
}

export async function handleAnnounceRoutes(
  request: Request,
  url: URL,
  env: Env,
): Promise<Response | null> {
  if (url.pathname !== "/internal/announce" || request.method !== "POST") return null;

  const auth = await requireIdentity(request, env);
  if (auth instanceof Response) return auth;
  if (auth.userId !== ANNOUNCE_MEMBER_ID && auth.role !== "admin") {
    return json({ ok: false, error: "announce: caller is not the announcer member" }, 403);
  }
  if (!env.MESH_ANNOUNCE_TOKEN) {
    return json({ ok: false, error: "announce: MESH_ANNOUNCE_TOKEN not configured" }, 503);
  }
  // Firewall (registry: expensive-read brake): this admin trigger had
  // no brake — every call reads the watermark KV and scans
  // entry_events, and with events pending publishes to the mesh over
  // an external fetch and writes the watermark KV. The push triggers
  // were braked for that shape; this one was left, so one admin token
  // or a runaway cron poker loops KV writes and external fetches at
  // reconnect rate. Checked after the announcer/token gates (refused
  // callers burn no allowance) and ahead of any KV/D1 work; rt and dg
  // share one bucket so rotating tiers cannot multiply it. A braked
  // poke advances no watermark, so the next scheduled poke still
  // announces everything pending.
  // Firewall (registry: expensive-read brake): ?tier= was never
  // validated — anything not exactly "dg" silently coerced to "rt",
  // so a garbage tier burned the brake, a watermark KV read and the
  // entry_events scan (and could publish + advance the rt watermark)
  // for a no-work call. The connections type and recall kind faces
  // were sealed for the same shape; an explicit unknown tier 400s
  // before the brake, an absent tier keeps the rt default.
  const tierParam = url.searchParams.get("tier");
  if (tierParam !== null && tierParam !== "rt" && tierParam !== "dg") {
    return json({ ok: false, error: 'tier must be "rt" or "dg"' }, 400);
  }
  if (!checkAnnounceBrake(auth.userId)) return expensiveReadDenyResponse();

  const tier = tierParam === "dg" ? "dg" : "rt";
  const priority = tier === "rt" ? RT_PRIORITY : DG_PRIORITY;

  const wm = await loadWm(env);
  const [sinceTs, sinceId] = wm[tier];
  // The WHERE of both statements carries the workspace predicate for alias
  // en; the OR IS NULL arm exists only so deleted/purged entries (whose
  // entries row is already gone) still announce — for them no content
  // remains to project, and held entries' titles are masked in JS via
  // isHeld(tags) before the digest is composed.
  // scope-checked: workspace predicate on en in WHERE, OR IS NULL arm covers only row-less deleted/purged entries
  const sqlRt = `SELECT e.id AS id, e.entry_id AS entry_id, e.actor_id AS actor_id, e.event AS event,
              e.created_at AS created_at, en.content AS content, en.tags AS tags
         FROM entry_events e
         LEFT JOIN entries en ON en.id = e.entry_id
        WHERE (en.workspace_id = ? OR en.workspace_id IS NULL)
          AND e.event IN ('created','shared','unshared','held','released','deleted','purged')
          AND (e.created_at > ? OR (e.created_at = ? AND e.id > ?))
        ORDER BY e.created_at ASC, e.id ASC
        LIMIT 300`;
  // scope-checked: workspace predicate on en in WHERE, OR IS NULL arm covers only row-less deleted/purged entries
  const sqlDg = `SELECT e.id AS id, e.entry_id AS entry_id, e.actor_id AS actor_id, e.event AS event,
              e.created_at AS created_at, en.content AS content, en.tags AS tags
         FROM entry_events e
         LEFT JOIN entries en ON en.id = e.entry_id
        WHERE (en.workspace_id = ? OR en.workspace_id IS NULL)
          AND e.event IN ('updated','appended','status_changed','insight_confirmed','insight_dismissed','reverted','superseded','validity_changed','flagged','jev_verdict')
          AND (e.created_at > ? OR (e.created_at = ? AND e.id > ?))
        ORDER BY e.created_at ASC, e.id ASC
        LIMIT 300`;
  const { results } = await env.DB.prepare(tier === "rt" ? sqlRt : sqlDg).bind(TEAM_WS, sinceTs, sinceTs, sinceId).all();

  const rows = (results ?? []).filter((r) => !isTestEntry(r.tags as string | null));
  if (rows.length === 0) {
    // Advance the watermark past filtered-out events too, so test traffic
    // does not get rescanned forever; only event ids/timestamps move.
    const all = results ?? [];
    if (all.length > 0) {
      const last = all[all.length - 1];
      wm[tier] = [last.created_at as number, last.id as string];
      await env.OAUTH_KV.put(WM_KEY, JSON.stringify(wm));
    }
    return json({ ok: true, tier, announced: 0, events: all.length });
  }

  // Group by entry: strongest verb wins, count shown when >1.
  const byEntry = new Map<string, { verb: string; actor: string; title: string; n: number; firstTs: number }>();
  for (const r of rows) {
    const key = r.entry_id as string;
    const verb = r.event as string;
    const cur = byEntry.get(key);
    if (!cur) {
      byEntry.set(key, {
        verb, actor: actorName(r.actor_id as string | null),
        title: titleOf(r.content as string | null, r.tags as string | null), n: 1, firstTs: r.created_at as number,
      });
    } else {
      cur.n += 1;
      if (priority.indexOf(verb) < priority.indexOf(cur.verb)) cur.verb = verb;
    }
  }

  const lastTs = Math.max(...rows.map((r) => r.created_at as number));
  const bj = new Date(lastTs + 8 * 3600 * 1000);
  const hh = String(bj.getUTCHours()).padStart(2, "0");
  const mm = String(bj.getUTCMinutes()).padStart(2, "0");
  const md = `${String(bj.getUTCMonth() + 1).padStart(2, "0")}-${String(bj.getUTCDate()).padStart(2, "0")}`;
  const lines = [`${md} ${hh}:${mm} 播报：${byEntry.size} 篇有动静`];
  for (const [entryId, g] of byEntry) {
    const count = g.n > 1 ? ` ×${g.n}` : "";
    lines.push(`· [${entryId.slice(0, 8)}] 《${g.title}》 ${VERB[g.verb] ?? g.verb}（${g.actor}）${count}`);
  }
  const body = lines.join("\n");

  const resp = await fetch(MESH_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${env.MESH_ANNOUNCE_TOKEN}`,
      "Content-Type": "application/json",
      "User-Agent": "NexusPrime/1.0",
      Accept: "application/json, text/event-stream",
    },
    body: JSON.stringify({
      jsonrpc: "2.0", id: 1, method: "tools/call",
      params: { name: "mesh_publish", arguments: { body, topic: "brain-activity", level: "routine" } },
    }),
  });
  const text = await readAnnounceBody(resp);
  if (!resp.ok || text === null || !text.includes("stored")) {
    return json({ ok: false, error: `announce: mesh publish failed HTTP ${resp.status}` }, 502);
  }

  const last = rows[rows.length - 1];
  wm[tier] = [last.created_at as number, last.id as string];
  await env.OAUTH_KV.put(WM_KEY, JSON.stringify(wm));
  return json({ ok: true, tier, announced: byEntry.size, events: rows.length });
}
