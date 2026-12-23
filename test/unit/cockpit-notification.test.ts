import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
// @ts-expect-error plain JS client, no types
import client from "../../public/js/cockpit-notification.js";

const inbox = (over: Record<string, unknown> = {}) => ({
  inbox: [{ id: "ev-1", entry_id: "en-1", actor_id: "usr-2", event: "created", created_at: 1766534400000, read: false }],
  limit: 50, read_state: "ack_ledger", scope: "session_workspaces", ...over,
});
const unread = (over: Record<string, unknown> = {}) => ({
  unread: 3, since: 1766448000000,
  read_state: "ack_ledger", scope: "session_workspaces", ...over,
});
const okFetch = (result: unknown, capture?: (b: any) => void) =>
  async (_url: string, init: any) => {
    if (capture) capture(JSON.parse(init.body));
    return { ok: true, json: async () => ({ ok: true, result }) };
  };

describe("cockpit notification panel frontend", () => {
  it("callInbox posts notification/list_inbox clamped, renders metadata only", async () => {
    let body: any;
    const r = await client.callInbox(okFetch(inbox(), (b) => (body = b)), 9999);
    expect(body).toEqual({ column: "notification", method: "list_inbox", args: [200] });
    const html = client.renderInbox(r);
    expect(html).toContain("created");
    expect(html).toContain("usr-2");
    expect(html).toContain("未读");
    expect(html).toContain('data-ack="ev-1"');
    const empty = await client.callInbox(okFetch(inbox({ inbox: [] })), 50);
    expect(client.renderInbox(empty)).toContain("暂无通知");
  });
  it("callUnread posts since window, renders count with ack-ledger read state", async () => {
    let body: any;
    const r = await client.callUnread(okFetch(unread(), (b) => (body = b)), 1766448000000);
    expect(body).toEqual({ column: "notification", method: "unread", args: [1766448000000] });
    const html = client.renderUnread(r);
    expect(html).toContain("未读 3");
    expect(html).toContain("近24小时窗口");
    expect(html).toContain("已读不计");
    expect(html).not.toContain("待接");
  });
  it("callAck posts notification/ack, mismatched ack refused whole", async () => {
    let body: any;
    const r = await client.callAck(
      okFetch({ ok: true, ack_event_id: "ev-1", event_id: "ack-1", price: null }, (b) => (body = b)),
      "ev-1",
    );
    expect(body).toEqual({ column: "notification", method: "ack", args: ["ev-1"] });
    expect(r.event_id).toBe("ack-1");
    await expect(client.callAck(
      okFetch({ ok: true, ack_event_id: "ev-9", event_id: "ack-1" }), "ev-1",
    )).rejects.toThrow("bad_notification_response");
    await expect(client.callAck(okFetch({}), "")).rejects.toThrow("BAD_ID");
  });
  it("garbage since refused locally, zero requests", async () => {
    let calls = 0;
    const fake = async () => { calls += 1; throw new Error("should not fetch"); };
    await expect(client.callUnread(fake, -1)).rejects.toThrow("BAD_SINCE");
    await expect(client.callUnread(fake, "x")).rejects.toThrow("BAD_SINCE");
    expect(calls).toBe(0);
  });
  it("malformed payloads refused whole (fail-closed)", async () => {
    await expect(client.callInbox(okFetch(inbox({ scope: "all" })), 50)).rejects.toThrow("bad_notification_response");
    await expect(client.callInbox(okFetch(inbox({ inbox: [{ id: "ev-1" }] })), 50)).rejects.toThrow("bad_notification_response");
    await expect(client.callUnread(okFetch(unread({ unread: "3" })), 1)).rejects.toThrow("bad_notification_response");
    await expect(client.callUnread(okFetch(unread({ read_state: "read" })), 1)).rejects.toThrow("bad_notification_response");
  });
  it("index.html wires notification section+script, columns entry scrolls", () => {
    const html = readFileSync(new URL("../../public/index.html", import.meta.url), "utf8");
    expect(html).toContain('id="cockpit-notification-wrap"');
    expect(html).toContain('id="cockpit-notification"');
    expect(html).toContain("js/cockpit-notification.js");
    const cols = readFileSync(new URL("../../public/js/cockpit-columns.js", import.meta.url), "utf8");
    expect(cols).toContain("target: 'cockpit-notification-wrap'");
    const src = readFileSync(new URL("../../public/js/cockpit-notification.js", import.meta.url), "utf8");
    expect(src).not.toMatch(/api[_-]?key|secret/i);
  });
});
