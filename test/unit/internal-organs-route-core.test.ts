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
  it("default limiter keys bounded, 60/min still enforced", () => {
    for (let i = 0; i < 10_050; i++) internalOrgansDefaultLimiter.check(`bound-${i}`);
    expect(internalOrgansDefaultLimiter.size).toBeLessThanOrEqual(10_000);
    for (let i = 0; i < 60; i++) expect(internalOrgansDefaultLimiter.check("bound-hot")).toBe(true);
    expect(internalOrgansDefaultLimiter.check("bound-hot")).toBe(false);
  });
});
