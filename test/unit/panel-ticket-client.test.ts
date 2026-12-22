import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// Load the shipped browser client exactly as served (public/js), in a
// sandbox global, so the test covers the real artifact not a copy.
function loadClient() {
  const src = readFileSync("public/js/panel-ticket-client.js", "utf8");
  const g: any = {};
  new Function("window", "globalThis", src)(g, g);
  return g.PanelTicketClient;
}

function jsonRes(status: number, body: unknown) {
  return { ok: status < 300, status, json: async () => body };
}

const ticketBody = (over: Record<string, unknown> = {}) => ({
  ok: true, ticket: "t.sig", exp: Date.now() + 300_000, role: "user",
  lit: ["semantic-column", "chart"],
  withheld: [{ id: "data-sale", reason: "switch_off" },
             { id: "call-placeholder", reason: "platform_off" }],
  gw_base: "https://gw.333200.xyz/engines", header: "x-capability-ticket",
  ...over,
});

describe("panel ticket client (shipped public/js)", () => {
  it("fetches ticket once, caches, calls lit engine on gw origin with header, no cookies", async () => {
    const calls: any[] = [];
    const fetchImpl = async (url: string, init: any) => {
      calls.push([url, init]);
      return url.includes("gw-ticket")
        ? jsonRes(200, ticketBody())
        : jsonRes(200, { ok: true, hits: [] });
    };
    const c = loadClient().createTicketClient({ fetchImpl });
    const [a, b] = await Promise.all([
      c.callEngine("semantic-column", "search", { q: "x" }),
      c.callEngine("chart", "render", {}),
    ]);
    expect(a.ok && b.ok).toBe(true);
    expect(calls.filter(([u]) => u.includes("gw-ticket"))).toHaveLength(1); // single-flight
    const mint = calls.find(([u]) => u.includes("gw-ticket"));
    expect(mint[1].headers["content-type"]).toBe("application/json");
    expect(mint[1].body).toBe("{}");
    const gw = calls.filter(([u]) => u.startsWith("https://gw.333200.xyz/engines/"));
    expect(gw).toHaveLength(2);
    expect(gw[0][1].headers["x-capability-ticket"]).toBe("t.sig");
    expect(gw[0][1].credentials).toBe("omit");
    expect(c.nodeState("data-sale")).toEqual({ state: "locked", reason: "switch_off" });
  });

  it("locked node refused locally, zero engine requests", async () => {
    const calls: string[] = [];
    const fetchImpl = async (url: string) => {
      calls.push(url);
      return jsonRes(200, ticketBody());
    };
    const c = loadClient().createTicketClient({ fetchImpl });
    await expect(c.callEngine("data-sale", "catalogue")).rejects.toMatchObject({
      code: "node_locked:switch_off", status: 403,
    });
    expect(calls).toEqual(["/cockpit/api/gw-ticket"]);
  });

  it("503 ticket_channel_closed fail-closed: no engine call, no cached ticket", async () => {
    const calls: string[] = [];
    const fetchImpl = async (url: string) => {
      calls.push(url);
      return jsonRes(503, { error: "ticket_channel_closed" });
    };
    const c = loadClient().createTicketClient({ fetchImpl });
    await expect(c.callEngine("chart", "render")).rejects.toMatchObject({
      code: "ticket_channel_closed", status: 503,
    });
    expect(c.peek()).toBeNull();
    expect(calls).toHaveLength(1);
  });

  it("relative/http gw_base rejected (wrong-door guard)", async () => {
    for (const gw_base of ["/engines", "http://gw.333200.xyz/engines"]) {
      const fetchImpl = async () => jsonRes(200, ticketBody({ gw_base }));
      const c = loadClient().createTicketClient({ fetchImpl });
      await expect(c.ensureTicket()).rejects.toMatchObject({ status: 200 });
      expect(c.peek()).toBeNull();
    }
  });

  it("401 mid-flight refetches once and retries once", async () => {
    let tickets = 0, engines = 0;
    const fetchImpl = async (url: string) => {
      if (url.includes("gw-ticket")) return jsonRes(200, ticketBody({ ticket: `t${++tickets}.sig` }));
      engines++;
      return engines === 1 ? jsonRes(401, { error: "unauthorized" }) : jsonRes(200, { ok: true });
    };
    const c = loadClient().createTicketClient({ fetchImpl });
    expect((await c.callEngine("chart", "render")).ok).toBe(true);
    expect([tickets, engines]).toEqual([2, 2]);
  });

  it("refreshes inside 30s margin, reuses outside it", async () => {
    let tickets = 0;
    let clock = 1_000_000;
    const fetchImpl = async () =>
      jsonRes(200, ticketBody({ exp: clock + 300_000, ticket: `t${++tickets}.sig` }));
    const c = loadClient().createTicketClient({ fetchImpl, now: () => clock });
    await c.ensureTicket(); await c.ensureTicket();
    expect(tickets).toBe(1);
    clock += 280_000; // 20s left -> refresh
    await c.ensureTicket();
    expect(tickets).toBe(2);
  });
});
