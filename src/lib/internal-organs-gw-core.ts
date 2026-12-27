// Internal organs true source via gw bus (bus blueprint).
// Audit organ reads the same gw mesh ledger the seats write
// (mesh_read, internal direct); developer reads the gw MCP
// tools/list catalogue on the same bus endpoint; backup has no
// true source wired yet and throws so the route answers 503 honest,
// never fabricated rows. Token stays server-side (reused from
// the groups gw core); bus never self-judges membership.
import {
  GW_MESH_URL,
  MAX_GROUPS_GW_RESPONSE_BYTES,
  listGwGroupMessages,
  type GroupsGwEnv,
} from "./internal-groups-gw-core";
import type { InternalOrgan, InternalOrganRow } from "./internal-organs-route-core";

export type InternalOrgansGwEnv = GroupsGwEnv;

type FetchFn = (url: string, init: RequestInit) => Promise<Response>;

/** Organs with a gw true source wired today. */
export const WIRED_INTERNAL_ORGANS: readonly InternalOrgan[] = ["audit", "developer"];

export async function listInternalOrganRows(
  env: InternalOrgansGwEnv,
  organ: InternalOrgan,
  fetchFn?: FetchFn,
): Promise<InternalOrganRow[]> {
  if (organ === "developer") return listGwToolCatalogue(env, fetchFn);
  if (organ !== "audit") {
    throw new Error(`internal organs gw: ${organ} not connected`);
  }
  const messages = fetchFn
    ? await listGwGroupMessages(env, fetchFn)
    : await listGwGroupMessages(env);
  return messages.map((m) => ({
    id: m.id,
    title: m.title,
    status: m.from || undefined,
    ts: m.ts,
  }));
}

/** Extract tool rows from a JSON-RPC / SSE MCP tools/list reply. */
export function parseToolsListReply(text: string): InternalOrganRow[] {
  for (const line of text.split("\n")) {
    const t = line.trim();
    const raw = t.startsWith("data:") ? t.slice(5).trim() : t;
    if (!raw.startsWith("{")) continue;
    let p: unknown;
    try { p = JSON.parse(raw); } catch { continue; }
    const tools = (p as { result?: { tools?: unknown } })?.result?.tools;
    if (!Array.isArray(tools)) continue;
    const rows: InternalOrganRow[] = [];
    for (const tool of tools) {
      const name = (tool as { name?: unknown })?.name;
      if (typeof name !== "string" || !name) continue;
      const desc = (tool as { description?: unknown })?.description;
      rows.push({
        id: name,
        title: typeof desc === "string" ? desc.slice(0, 120) : name,
        status: "gw",
      });
    }
    return rows;
  }
  throw new Error("internal organs gw: unparseable tools/list reply");
}

/**
 * Developer organ true source: gw bus MCP tools/list catalogue.
 * Throws on absent token, non-200, over-cap, unparseable: 503.
 */
export async function listGwToolCatalogue(
  env: InternalOrgansGwEnv,
  fetchFn: FetchFn = fetch,
): Promise<InternalOrganRow[]> {
  if (!env.MESH_ANNOUNCE_TOKEN) {
    throw new Error("internal organs gw: MESH_ANNOUNCE_TOKEN not configured");
  }
  const resp = await fetchFn(GW_MESH_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${env.MESH_ANNOUNCE_TOKEN}`,
      "Content-Type": "application/json",
      "User-Agent": "NexusPrime/1.0",
      Accept: "application/json, text/event-stream",
    },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list", params: {} }),
  });
  const text = await resp.text();
  if (new TextEncoder().encode(text).byteLength > MAX_GROUPS_GW_RESPONSE_BYTES) {
    throw new Error("internal organs gw: tools/list reply over cap");
  }
  if (!resp.ok) throw new Error(`internal organs gw: tools/list HTTP ${resp.status}`);
  return parseToolsListReply(text);
}
