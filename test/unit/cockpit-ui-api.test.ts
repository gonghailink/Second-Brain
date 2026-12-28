import { describe, expect, it } from "vitest";
import {
  UI_COLUMNS,
  connectedColumns,
  createCockpitApiLimiter,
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
    headers: { "content-type": "application/json", origin: "https://brain.example" },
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


  it("call face: missing/foreign Origin or non-JSON refused before backend", async () => {
    let ran = false;
    const backends = { health: { check: async () => { ran = true; return { ok: true }; } } };
    const url = new URL("https://brain.example/cockpit/api/call");
    const body = JSON.stringify({ column: "health", method: "check" });
    const headerSets: Record<string, string>[] = [
      { "content-type": "application/json" },
      { "content-type": "application/json", origin: "https://evil.example" },
      { "content-type": "text/plain", origin: "https://brain.example" },
    ];
    for (const headers of headerSets) {
      const r = await handleCockpitApi(
        req("/cockpit/api/call", { method: "POST", headers, body }),
        url, session, backends,
      );
      expect(r!.status).toBe(403);
      expect(r!.headers.get("cache-control")).toBe("private, no-store");
    }
    expect(ran).toBe(false);
  });

  it("call face: oversized body, unknown field, bad args refused", async () => {
    const url = new URL("https://brain.example/cockpit/api/call");
    const big = await handleCockpitApi(
      call({ column: "health", method: "check", args: ["x".repeat(70_000)] }),
      url, session, health,
    );
    expect(big!.status).toBe(413);
    const smuggled = await handleCockpitApi(
      call({ column: "health", method: "check", role: "admin" }),
      url, session, health,
    );
    expect(smuggled!.status).toBe(400);
    const badArgs = await handleCockpitApi(
      call({ column: "health", method: "check", args: "nope" }),
      url, session, health,
    );
    expect(badArgs!.status).toBe(400);
    const manyArgs = await handleCockpitApi(
      call({ column: "health", method: "check", args: Array(17).fill(1) }),
      url, session, health,
    );
    expect(manyArgs!.status).toBe(400);
  });

  it("call/batch invalid UTF-8 refused zero dispatch, valid U+FFFD runs", async () => {
    let ran = 0;
    const backends = {
      health: { check: async () => { ran++; return { ok: true }; } },
    };
    const enc = new TextEncoder();
    const mk = (path: string, prefix: string, byte: number, suffix: string) =>
      req(path, {
        method: "POST",
        headers: { "content-type": "application/json", origin: "https://brain.example" },
        body: new Uint8Array([...enc.encode(prefix), byte, ...enc.encode(suffix)]),
      });
    for (const byte of [0xff, 0xfe, 0xc3]) {
      const r = await handleCockpitApi(
        mk("/cockpit/api/call",
          '{"column":"health","method":"check","args":["', byte, '"]}'),
        new URL("https://brain.example/cockpit/api/call"),
        session, backends,
      );
      expect(r!.status).toBe(400);
    }
    const b = await handleCockpitApi(
      mk("/cockpit/api/batch",
        '{"calls":[{"column":"health","method":"check","args":["', 0xff, '"]}]}'),
      new URL("https://brain.example/cockpit/api/batch"),
      session, backends,
    );
    expect(b!.status).toBe(400);
    expect(ran).toBe(0);
    const ok = await handleCockpitApi(
      call({ column: "health", method: "check", args: ["\uFFFD"] }),
      new URL("https://brain.example/cockpit/api/call"),
      session, backends,
    );
    expect(ok!.status).toBe(200);
    expect(ran).toBe(1);
  });

  it("call/batch lone-surrogate args refused zero dispatch, astral pair runs", async () => {
    let ran = 0;
    const backends = {
      health: { check: async () => { ran++; return { ok: true }; } },
    };
    const url = new URL("https://brain.example/cockpit/api/call");
    // Top-level, nested value, nested key, and batch forms: the
    // JSON "\ud800" escape is legal bytes, so only the deep scan
    // keeps tampered text out of state-changing backends.
    for (const args of [
      ["a\ud800b"],
      [{ note: "a\udc00b" }],
      [{ ["k\ud800"]: 1 }],
      [["deep", { x: ["\ud800"] }]],
    ]) {
      const r = await handleCockpitApi(
        call({ column: "health", method: "check", args }),
        url, session, backends,
      );
      expect(r!.status).toBe(400);
    }
    const b = await handleCockpitApi(
      req("/cockpit/api/batch", {
        method: "POST",
        headers: { "content-type": "application/json", origin: "https://brain.example" },
        body: JSON.stringify({
          calls: [{ column: "health", method: "check", args: ["\ud800"] }],
        }),
      }),
      new URL("https://brain.example/cockpit/api/batch"),
      session, backends,
    );
    const bd = (await b!.json()) as { results: { status: number }[] };
    expect(bd.results[0].status).toBe(400);
    // Oversized column/method names are bad shape, not echoed back.
    const bigName = await handleCockpitApi(
      call({ column: "x".repeat(5000), method: "check" }),
      url, session, backends,
    );
    expect(bigName!.status).toBe(400);
    expect((await bigName!.text()).length).toBeLessThan(200);
    expect(ran).toBe(0);
    const ok = await handleCockpitApi(
      call({ column: "health", method: "check", args: [{ note: "ok 😀" }] }),
      url, session, backends,
    );
    expect(ok!.status).toBe(200);
    expect(ran).toBe(1);
  });

  it("per-user brake: call 60/min and read 120/min separate buckets", () => {
    let t = 1_000_000;
    const limiter = createCockpitApiLimiter(() => t);
    for (let i = 0; i < 60; i++) expect(limiter.check("usr-a", "POST")).toBe(true);
    expect(limiter.check("usr-a", "POST")).toBe(false);
    // Reads are a separate bucket: call spam does not eat panel polling,
    // and another user is unaffected.
    for (let i = 0; i < 120; i++) expect(limiter.check("usr-a", "GET")).toBe(true);
    expect(limiter.check("usr-a", "GET")).toBe(false);
    expect(limiter.check("usr-b", "POST")).toBe(true);
    t += 60_000;
    expect(limiter.check("usr-a", "POST")).toBe(true);
  });

  it("backend error echo bounded/clean, circular/BigInt/lone result 502 not crash", async () => {
    const url = new URL("https://brain.example/cockpit/api/call");
    const throwing = {
      health: {
        check: async () => {
          throw new Error(`bad \ud800 row 😀 ${"y".repeat(5000)}`);
        },
      },
    };
    const r = await handleCockpitApi(
      call({ column: "health", method: "check" }), url, session, throwing);
    expect(r!.status).toBe(400);
    const text = await r!.text();
    expect(text.length).toBeLessThan(700);
    expect(text).not.toContain("\\ud800");
    expect(text).toContain("😀");
    // Non-Error throw: bounded string face, no String(object) blowup.
    const stringThrow = {
      health: { check: async () => { throw `x\udc00${"z".repeat(5000)}`; } },
    };
    const r2 = await handleCockpitApi(
      call({ column: "health", method: "check" }), url, session, stringThrow);
    expect(r2!.status).toBe(400);
    expect((await r2!.text()).length).toBeLessThan(700);
    // Circular / BigInt / lone-surrogate results: per-call 502,
    // batch siblings survive, clean astral result rides.
    const circular: Record<string, unknown> = { ok: true };
    circular.self = circular;
    for (const bad of [circular, { n: 1n }, { note: "a\ud800b" }, { ["k\ud800"]: 1 }]) {
      const backends = { health: { check: async () => bad } };
      const rb = await handleCockpitApi(
        call({ column: "health", method: "check" }), url, session, backends);
      expect(rb!.status).toBe(502);
      expect(((await rb!.json()) as { error: string }).error)
        .toBe("backend_bad_result");
    }
    let flip = false;
    const mixed = {
      health: {
        check: async () => (flip = !flip) ? circular : { ok: true, note: "好 😀" },
      },
    };
    const batch = await handleCockpitApi(
      req("/cockpit/api/batch", {
        method: "POST",
        headers: { "content-type": "application/json", origin: "https://brain.example" },
        body: JSON.stringify({ calls: [
          { column: "health", method: "check" },
          { column: "health", method: "check" },
        ] }),
      }),
      new URL("https://brain.example/cockpit/api/batch"),
      session, mixed,
    );
    expect(batch!.status).toBe(200);
    const bd = (await batch!.json()) as { results: { status: number }[] };
    expect(bd.results.map((x) => x.status)).toEqual([502, 200]);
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
