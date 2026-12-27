import { describe, expect, it } from "vitest";
import {
  listGwGroupMessages,
  mapMeshEvent,
  parseMeshReadReply,
} from "../../src/lib/internal-groups-gw-core";

const events = [
  { id: "01B", from_member: "liudi", body: "标题：【交付】骨架\n正文", ts_bj: "2026-12-27T14:00:00+08:00" },
  { id: "01A", from_member: "deeprhys", body: "情况说明", ts_bj: "2026-12-27T13:00:00+08:00" },
];
const reply = (ev: unknown) =>
  JSON.stringify({
    jsonrpc: "2.0",
    id: 1,
    result: { content: [{ type: "text", text: JSON.stringify({ events: ev, latest_id: "01B" }) }] },
  });

describe("internal groups gw source", () => {
  it("maps mesh row title/from/ts", () => {
    expect(mapMeshEvent(events[0])).toEqual({
      id: "01B", from: "liudi", title: "【交付】骨架",
      body: "标题：【交付】骨架\n正文", ts: "2026-12-27T14:00:00+08:00",
    });
    expect(mapMeshEvent({ body: "x" })).toBeNull();
  });
  it("parses JSON-RPC content payload", () => {
    const out = parseMeshReadReply(reply(events));
    expect(out.map((m) => m.id)).toEqual(["01B", "01A"]);
  });
  it("parses SSE data line", () => {
    const out = parseMeshReadReply(`event: message\ndata: ${reply(events)}\n`);
    expect(out).toHaveLength(2);
  });
  it("unparseable reply throws", () => {
    expect(() => parseMeshReadReply("nope")).toThrow();
  });
  it("absent token throws fail-closed", async () => {
    await expect(listGwGroupMessages({}, async () => new Response(reply(events)))).rejects.toThrow();
  });
  it("calls mesh_read desc on gw bus", async () => {
    let seen = "";
    const out = await listGwGroupMessages({ MESH_ANNOUNCE_TOKEN: "t" }, async (url, init) => {
      seen = `${url} ${String(init.body)}`;
      return new Response(reply(events));
    });
    expect(out).toHaveLength(2);
    expect(seen).toContain("gw.333200.xyz/mcp/mesh");
    expect(seen).toContain("mesh_read");
    expect(seen).toContain('"order":"desc"');
  });
  it("gw HTTP fault throws", async () => {
    await expect(
      listGwGroupMessages({ MESH_ANNOUNCE_TOKEN: "t" }, async () => new Response("x", { status: 502 })),
    ).rejects.toThrow();
  });
});
