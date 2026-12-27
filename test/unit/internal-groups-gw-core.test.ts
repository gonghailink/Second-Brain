import { describe, expect, it } from "vitest";
import {
  listGwGroupMessages,
  mapMeshEvent,
  parseMeshPublishReply,
  parseMeshReadReply,
  sendGwGroupMessage,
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
  it("keeps explicit group from topic/prefix over keywords", () => {
    expect(mapMeshEvent({ id: "1", topic: "cockpit-daily-group", body: "标题：【日常群】@六弟 开发进度怎样" })?.group).toBe("daily");
    expect(mapMeshEvent({ id: "2", body: "标题：【开发群】@指挥官 在吗" })?.group).toBe("dev");
    expect(mapMeshEvent(events[0])?.group).toBeUndefined();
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

  it("publishes @ message via mesh_publish with group topic/title", async () => {
    let seen = "";
    const out = await sendGwGroupMessage(
      { MESH_ANNOUNCE_TOKEN: "t" },
      { group: "dev", mention: "指挥官", body: "@指挥官 看进度" },
      async (url, init) => {
        seen = `${url} ${String(init.body)}`;
        return new Response(JSON.stringify({
          jsonrpc: "2.0", id: 1,
          result: { content: [{ type: "text", text: JSON.stringify({ id: "01C" }) }] },
        }));
      },
    );
    expect(out).toEqual({ id: "01C" });
    expect(seen).toContain("mesh_publish");
    expect(seen).toContain("cockpit-dev-group");
    expect(seen).toContain("【开发群】@指挥官 看进度");
  });
  it("publish absent token / no id / HTTP fault throw fail-closed", async () => {
    const msg = { group: "daily" as const, mention: "六弟", body: "@六弟 在吗" };
    await expect(sendGwGroupMessage({}, msg, async () => new Response("{}"))).rejects.toThrow();
    await expect(
      sendGwGroupMessage({ MESH_ANNOUNCE_TOKEN: "t" }, msg, async () =>
        new Response(JSON.stringify({ result: { content: [{ text: "{}" }] } }))),
    ).rejects.toThrow();
    await expect(
      sendGwGroupMessage({ MESH_ANNOUNCE_TOKEN: "t" }, msg, async () =>
        new Response("err", { status: 500 })),
    ).rejects.toThrow();
    expect(() => parseMeshPublishReply("nope")).toThrow();
  });
});
