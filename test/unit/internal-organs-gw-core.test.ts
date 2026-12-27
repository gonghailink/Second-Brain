import { describe, expect, it } from "vitest";
import { listInternalOrganRows, WIRED_INTERNAL_ORGANS } from "../../src/lib/internal-organs-gw-core";

const reply = (events: unknown[]) =>
  new Response(
    JSON.stringify({
      jsonrpc: "2.0",
      id: 1,
      result: { structuredContent: { events } },
    }),
    { status: 200, headers: { "content-type": "application/json" } },
  );

describe("internal organs gw true source", () => {
  it("audit wired only", () => {
    expect(WIRED_INTERNAL_ORGANS).toEqual(["audit"]);
  });
  it("audit maps mesh ledger rows", async () => {
    const rows = await listInternalOrganRows(
      { MESH_ANNOUNCE_TOKEN: "t" },
      "audit",
      async () =>
        reply([
          { id: "LIUDI1", from_member: "liudi", body: "标题：【交付】x\n正文", ts_bj: "2026-12-27T14:00:00+08:00" },
          { id: "CMD1", from_member: "deeprhys", body: "【验收】y", ts_bj: "2026-12-27T14:01:00+08:00" },
        ]),
    );
    expect(rows).toHaveLength(2);
    expect(rows[0]).toEqual({
      id: "LIUDI1",
      title: "【交付】x",
      status: "liudi",
      ts: "2026-12-27T14:00:00+08:00",
    });
  });
  it("backup/developer not connected throw (503 honest)", async () => {
    await expect(
      listInternalOrganRows({ MESH_ANNOUNCE_TOKEN: "t" }, "backup", async () => reply([])),
    ).rejects.toThrow("not connected");
    await expect(
      listInternalOrganRows({ MESH_ANNOUNCE_TOKEN: "t" }, "developer", async () => reply([])),
    ).rejects.toThrow("not connected");
  });
  it("absent token throws fail-closed", async () => {
    await expect(listInternalOrganRows({}, "audit")).rejects.toThrow("not configured");
  });
});
