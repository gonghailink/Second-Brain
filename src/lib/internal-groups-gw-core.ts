// Internal two-groups true source: gw bus mesh ledger (mesh_read /
// mesh_publish).
// Cockpit internal functions dock to the gw bus (helmsman 2026-12-27):
// the daily/development groups read the same team ledger the seats
// write, no second message store. Server-side only: the browser
// never sees the gw address or token; it reads the same-origin
// /cockpit/api/groups/messages face. Internal collaboration has no
// layered permission inside the team; the route core's admin gate
// is the external boundary. Absent token / gw fault throws so the
// route answers 503 fail-closed, never fabricated messages.
import type { InternalGroupMessage } from "./internal-groups-route-core";

export const GW_MESH_URL = "https://gw.333200.xyz/mcp/mesh";
export const MAX_GROUPS_GW_RESPONSE_BYTES = 256 * 1024;
export const GROUPS_GW_LIMIT = 50;

export interface GroupsGwEnv {
  MESH_ANNOUNCE_TOKEN?: string;
}

type FetchFn = (url: string, init: RequestInit) => Promise<Response>;

interface MeshEventRow {
  id?: unknown;
  from_member?: unknown;
  body?: unknown;
  ts_bj?: unknown;
  topic?: unknown;
}

/**
 * Read one gw reply body under the byte cap while streaming: the
 * cap must bite during the read, not after a whole-body text read
 * has already buffered an unbounded reply into memory. Invalid
 * UTF-8 rejects (fatal decode) instead of collapsing distinct bad
 * bytes into U+FFFD text the ledger never sent. Over-cap cancels.
 */
export async function readGwReplyCapped(resp: Response, label: string): Promise<string> {
  if (!resp.body) return "";
  const reader = resp.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value) continue;
      total += value.byteLength;
      if (total > MAX_GROUPS_GW_RESPONSE_BYTES) {
        await reader.cancel().catch(() => undefined);
        throw new Error(`${label} reply over cap`);
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const buf = new Uint8Array(total);
  let off = 0;
  for (const c of chunks) { buf.set(c, off); off += c.byteLength; }
  return new TextDecoder("utf-8", { fatal: true, ignoreBOM: false }).decode(buf);
}

function titleOf(body: string): string {
  for (const line of body.split("\n")) {
    const t = line.replace(/^标题[:：]\s*/, "").trim();
    if (t) return t.slice(0, 120);
  }
  return "";
}

/** Map one gw mesh event row to the groups message shape; null = drop. */
export function mapMeshEvent(row: MeshEventRow): InternalGroupMessage | null {
  if (!row || typeof row.id !== "string" || !row.id) return null;
  const body = typeof row.body === "string" ? row.body : "";
  const title = titleOf(body);
  const group = row.topic === "cockpit-dev-group" || title.startsWith("【开发群】")
    ? "dev" as const
    : row.topic === "cockpit-daily-group" || title.startsWith("【日常群】")
      ? "daily" as const
      : undefined;
  return {
    id: row.id,
    from: typeof row.from_member === "string" ? row.from_member : "",
    title,
    group,
    body,
    ts: typeof row.ts_bj === "string" ? row.ts_bj : undefined,
  };
}

/** Extract events from a JSON-RPC / SSE MCP tools/call reply. */
export function parseMeshReadReply(text: string): InternalGroupMessage[] {
  const payloads: unknown[] = [];
  for (const line of text.split("\n")) {
    const t = line.trim();
    const raw = t.startsWith("data:") ? t.slice(5).trim() : t;
    if (!raw.startsWith("{")) continue;
    try {
      payloads.push(JSON.parse(raw));
    } catch {
      /* not a JSON line */
    }
  }
  for (const p of payloads) {
    const result = (p as { result?: unknown })?.result as
      | { structuredContent?: { events?: unknown }; content?: Array<{ text?: unknown }> }
      | undefined;
    const direct = result?.structuredContent?.events;
    if (Array.isArray(direct)) {
      return direct
        .map((r) => mapMeshEvent(r as MeshEventRow))
        .filter((m): m is InternalGroupMessage => m !== null);
    }
    for (const c of result?.content ?? []) {
      if (typeof c?.text !== "string") continue;
      try {
        const inner = JSON.parse(c.text) as { events?: unknown };
        if (Array.isArray(inner.events)) {
          return inner.events
            .map((r) => mapMeshEvent(r as MeshEventRow))
            .filter((m): m is InternalGroupMessage => m !== null);
        }
      } catch {
        /* not the events payload */
      }
    }
  }
  throw new Error("groups gw: unparseable mesh_read reply");
}

/**
 * Latest team-ledger messages from the gw bus, newest first
 * (mesh_read order=desc). Throws on absent token, non-200,
 * over-cap body, or unparseable reply: caller fails closed 503.
 */
export async function listGwGroupMessages(
  env: GroupsGwEnv,
  fetchFn: FetchFn = fetch,
): Promise<InternalGroupMessage[]> {
  if (!env.MESH_ANNOUNCE_TOKEN) {
    throw new Error("groups gw: MESH_ANNOUNCE_TOKEN not configured");
  }
  const resp = await fetchFn(GW_MESH_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${env.MESH_ANNOUNCE_TOKEN}`,
      "Content-Type": "application/json",
      "User-Agent": "NexusPrime/1.0",
      Accept: "application/json, text/event-stream",
    },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: 1,
      method: "tools/call",
      params: {
        name: "mesh_read",
        arguments: { order: "desc", limit: GROUPS_GW_LIMIT },
      },
    }),
  });
  const text = await readGwReplyCapped(resp, "groups gw: mesh_read");
  if (!resp.ok) throw new Error(`groups gw: mesh_read HTTP ${resp.status}`);
  return parseMeshReadReply(text);
}

/** Extract published event id from a mesh_publish reply; throws if absent. */
export function parseMeshPublishReply(text: string): string {
  for (const line of text.split("\n")) {
    const t = line.trim();
    const raw = t.startsWith("data:") ? t.slice(5).trim() : t;
    if (!raw.startsWith("{")) continue;
    let p: unknown;
    try { p = JSON.parse(raw); } catch { continue; }
    const result = (p as { result?: unknown })?.result as
      | { structuredContent?: Record<string, unknown>; content?: Array<{ text?: unknown }> }
      | undefined;
    const sc = result?.structuredContent;
    for (const k of ["id", "event_id", "eventId"]) {
      if (typeof sc?.[k] === "string" && sc[k]) return sc[k] as string;
    }
    for (const c of result?.content ?? []) {
      if (typeof c?.text !== "string") continue;
      try {
        const inner = JSON.parse(c.text) as Record<string, unknown>;
        for (const k of ["id", "event_id", "eventId"]) {
          if (typeof inner[k] === "string" && inner[k]) return inner[k] as string;
        }
      } catch { /* not the publish payload */ }
    }
  }
  throw new Error("groups gw: unparseable mesh_publish reply");
}

/**
 * Publish one @ message to the gw bus mesh ledger (mesh_publish,
 * broadcast team ledger; sender decided by token, no recipient
 * field). Topic routes the two groups; title prefix keeps the
 * cockpit keyword routing honest (dev title carries 开发).
 * Throws on absent token / gw fault / no event id: caller 503.
 */
export async function sendGwGroupMessage(
  env: GroupsGwEnv,
  msg: { group: "daily" | "dev"; mention: string; body: string },
  fetchFn: FetchFn = fetch,
): Promise<{ id: string }> {
  if (!env.MESH_ANNOUNCE_TOKEN) {
    throw new Error("groups gw: MESH_ANNOUNCE_TOKEN not configured");
  }
  const label = msg.group === "dev" ? "开发群" : "日常群";
  const resp = await fetchFn(GW_MESH_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${env.MESH_ANNOUNCE_TOKEN}`,
      "Content-Type": "application/json",
      "User-Agent": "NexusPrime/1.0",
      Accept: "application/json, text/event-stream",
    },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: 1,
      method: "tools/call",
      params: {
        name: "mesh_publish",
        arguments: {
          level: "routine",
          kind: "message",
          topic: msg.group === "dev" ? "cockpit-dev-group" : "cockpit-daily-group",
          body: `标题：【${label}】${msg.body}`,
        },
      },
    }),
  });
  const text = await readGwReplyCapped(resp, "groups gw: mesh_publish");
  if (!resp.ok) throw new Error(`groups gw: mesh_publish HTTP ${resp.status}`);
  return { id: parseMeshPublishReply(text) };
}
