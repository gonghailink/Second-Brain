import { describe, expect, it } from "vitest";
import {
  UI_COLUMNS,
  connectedColumns,
  handleCockpitApi,
} from "../../src/lib/cockpit-ui-api-core";

const session = { userId: "usr-m", role: "member" as const, exp: 1_900_000_000 };
const health = {
  health: { check: async () => ({ ok: true, d1: "reachable" }) },
};

function req(path: string, init?: RequestInit): Request {
  return new Request(`https://brain.example${path}`, init);
}
function call(body: unknown): Request {
  return req("/cockpit/api/call", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("cockpit UI production API", () => {
  it("columns lists 20, production_connected counts injected only", async () => {
    expect(UI_COLUMNS).toHaveLength(20);
    const r = await handleCockpitApi(
      req("/cockpit/api/columns"),
      new URL("https://brain.example/cockpit/api/columns"),
      session,
      health,
    );
    const d = (await r!.json()) as {
      columns: string[];
      production_connected: string;
      connected: string[];
    };
    expect(r!.status).toBe(200);
    expect(d.columns).toHaveLength(20);
    expect(d.production_connected).toBe("1/20");
    expect(d.connected).toEqual(["health"]);
    expect(connectedColumns({})).toEqual([]);
  });

  it("wired health backend really runs, session passed through", async () => {
    let seenRole = "";
    const backends = {
      health: {
        check: async (...args: unknown[]) => {
          seenRole = (args[args.length - 1] as { session: typeof session })
            .session.role;
          return { ok: true };
        },
      },
    };
    const r = await handleCockpitApi(
      call({ column: "health", method: "check" }),
      new URL("https://brain.example/cockpit/api/call"),
      session,
      backends,
    );
    expect(r!.status).toBe(200);
    expect(seenRole).toBe("member");
  });

  it("unwired column fails closed 503, never fake success", async () => {
    const r = await handleCockpitApi(
      call({ column: "junshi", method: "assess" }),
      new URL("https://brain.example/cockpit/api/call"),
      session,
      health,
    );
    expect(r!.status).toBe(503);
    const d = (await r!.json()) as { production_connected: string };
    expect(d.production_connected).toBe("1/20");
  });

  it("dangerous non-whitelist methods 403, unknown column 404", async () => {
    for (const [column, method] of [
      ["erp", "set_tier"],
      ["auth", "freeze"],
      ["chart", "trade"],
      ["audit", "delete"],
    ]) {
      const r = await handleCockpitApi(
        call({ column, method }),
        new URL("https://brain.example/cockpit/api/call"),
        session,
        health,
      );
      expect(r!.status).toBe(403);
    }
    const r = await handleCockpitApi(
      call({ column: "nope", method: "check" }),
      new URL("https://brain.example/cockpit/api/call"),
      session,
      health,
    );
    expect(r!.status).toBe(404);
  });

  it("non-API cockpit paths untouched (static assets keep serving)", async () => {
    const r = await handleCockpitApi(
      req("/cockpit/index.html"),
      new URL("https://brain.example/cockpit/index.html"),
      session,
      health,
    );
    expect(r).toBeNull();
  });
});
