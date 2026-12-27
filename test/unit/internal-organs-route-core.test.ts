import { describe, expect, it } from "vitest";
import { handleInternalOrgansRoute, internalOrgansDefaultLimiter, parseInternalOrgan } from "../../src/lib/internal-organs-route-core";
const admin = { userId: "u1", role: "admin" as const, exp: 9999999999 };
const member = { userId: "u2", role: "member" as const, exp: 9999999999 };
const req = (organ: string, m = "GET") => new Request(`https://x/cockpit/api/internal/${organ}`, { method: m });
const url = (organ: string) => new URL(`https://x/cockpit/api/internal/${organ}`);
describe("internal organs route", () => {
  it("parse three organs, reserved null", () => {
    expect(parseInternalOrgan("/cockpit/api/internal/audit")).toBe("audit");
    expect(parseInternalOrgan("/cockpit/api/internal/backup")).toBe("backup");
    expect(parseInternalOrgan("/cockpit/api/internal/developer")).toBe("developer");
    expect(parseInternalOrgan("/cockpit/api/internal/matrix")).toBeNull();
    expect(parseInternalOrgan("/cockpit/api/internal/call")).toBeNull();
  });
  it("other path null", async () => {
    expect(await handleInternalOrgansRoute(req("audit"), new URL("https://x/other"), admin)).toBeNull();
  });
  it("member 403 no rows", async () => {
    const r = await handleInternalOrgansRoute(req("audit"), url("audit"), member, { listRows: async () => [{ id: "1", title: "secret" }] });
    expect(r!.status).toBe(403);
    expect((await r!.json() as any).rows).toEqual([]);
  });
  it("absent source 503 honest", async () => {
    const r = await handleInternalOrgansRoute(req("backup"), url("backup"), admin);
    expect(r!.status).toBe(503);
    expect((await r!.json() as any).error).toBe("organ_not_connected");
  });
  it("admin dedup strip extras", async () => {
    const r = await handleInternalOrgansRoute(req("developer"), url("developer"), admin, {
      listRows: async () => [{ id: "1", title: "a", status: "ok" }, { id: "1", title: "a" }, { id: "2", title: "b" }],
    });
    const d = await r!.json() as any;
    expect(d.rows).toHaveLength(2);
    expect(d.organ).toBe("developer");
  });
  it("source fault 503", async () => {
    const r = await handleInternalOrgansRoute(req("audit"), url("audit"), admin, { listRows: async () => { throw new Error("x"); } });
    expect(r!.status).toBe(503);
  });
  it("unknown organ 404, POST 405, limiter 429", async () => {
    expect((await handleInternalOrgansRoute(req("matrix"), url("matrix"), admin))!.status).toBe(404);
    expect((await handleInternalOrgansRoute(req("audit", "POST"), url("audit"), admin))!.status).toBe(405);
    expect((await handleInternalOrgansRoute(req("audit"), url("audit"), admin, { limiter: { check: () => false } }))!.status).toBe(429);
  });
  it("read face bounded window, polluted fields rebuilt, non-array 503", async () => {
    const many = Array.from({ length: 600 }, (_, i) => ({ id: `r${i}`, title: "t".repeat(900), status: "s".repeat(200), ts: "x".repeat(100) }));
    const r = await handleInternalOrgansRoute(req("audit"), url("audit"), admin, { listRows: async () => many });
    const d = await r!.json() as any;
    expect(d.rows).toHaveLength(500);
    expect(d.rows[0].id).toBe("r0");
    expect(d.rows[0].title).toHaveLength(512);
    expect(d.rows[0].status).toHaveLength(128);
    expect(d.rows[0].ts).toHaveLength(64);
    const bad = await handleInternalOrgansRoute(req("audit"), url("audit"), admin, {
      listRows: async () => [
        { id: "1", title: { toJSON: () => "evil" }, status: 42, ts: null },
        { id: { toString: () => "2" }, title: "obj id" },
        { id: "y".repeat(300), title: "long id" },
        null,
      ] as any,
    });
    const bd = await bad!.json() as any;
    expect(bd.rows).toEqual([{ id: "1", title: "" }]);
    const na = await handleInternalOrgansRoute(req("audit"), url("audit"), admin, { listRows: async () => ({ rows: [] }) as any });
    expect(na!.status).toBe(503);
  });
  it("default limiter keys bounded, 60/min still enforced", () => {
    for (let i = 0; i < 10_050; i++) internalOrgansDefaultLimiter.check(`bound-${i}`);
    expect(internalOrgansDefaultLimiter.size).toBeLessThanOrEqual(10_000);
    for (let i = 0; i < 60; i++) expect(internalOrgansDefaultLimiter.check("bound-hot")).toBe(true);
    expect(internalOrgansDefaultLimiter.check("bound-hot")).toBe(false);
  });

  it("read face bounded slice never splits a surrogate pair", async () => {
    const title = "a".repeat(511) + "\u{1F600}" + "tail";
    const status = "s".repeat(127) + "\u{1F600}" + "tail";
    const r = await handleInternalOrgansRoute(req("audit"), url("audit"), admin, { listRows: async () => [{ id: "s1", title, status }] });
    const d = await r!.json() as any;
    expect(d.rows[0].title).toBe("a".repeat(511));
    expect(d.rows[0].status).toBe("s".repeat(127));
    const whole = await handleInternalOrgansRoute(req("audit"), url("audit"), admin, { listRows: async () => [{ id: "s2", title: "a".repeat(510) + "\u{1F600}" }] });
    expect(((await whole!.json()) as any).rows[0].title).toBe("a".repeat(510) + "\u{1F600}");
  });

  it("source lone surrogates stripped on read, lone id skipped", async () => {
    const r = await handleInternalOrgansRoute(req("audit"), url("audit"), admin, { listRows: async () => [
      { id: "l1", title: "审\ud800计\u{1F600}", status: "o\udc00k", ts: "2026\udfff" },
      { id: "bad\udc00id", title: "never" },
    ] });
    const d = await r!.json() as any;
    expect(d.rows).toHaveLength(1);
    expect(d.rows[0].title).toBe("审计\u{1F600}");
    expect(d.rows[0].status).toBe("ok");
    expect(d.rows[0].ts).toBe("2026");
  });
});
