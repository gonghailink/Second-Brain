import { describe, expect, it } from "vitest";
import { handleInternalGroupsRoute } from "../../src/lib/internal-groups-route-core";
const admin = { userId: "u1", role: "admin" as const, exp: 9999999999 };
const member = { userId: "u2", role: "member" as const, exp: 9999999999 };
const req = (m="GET") => new Request("https://x/cockpit/api/groups/messages", { method: m });
const url = new URL("https://x/cockpit/api/groups/messages");
describe("internal groups route", () => {
  it("other path null", async () => { expect(await handleInternalGroupsRoute(req(), new URL("https://x/other"), admin)).toBeNull(); });
  it("member 403 no titles", async () => { const r = await handleInternalGroupsRoute(req(), url, member, { listMessages: async () => [{id:"1",from:"a",title:"secret"}] }); expect(r!.status).toBe(403); expect((await r!.json() as any).messages).toEqual([]); });
  it("admin honest empty absent source", async () => { const r = await handleInternalGroupsRoute(req(), url, admin); expect(r!.status).toBe(200); expect((await r!.json() as any).messages).toEqual([]); });
  it("admin dedup messages", async () => { const r = await handleInternalGroupsRoute(req(), url, admin, { listMessages: async () => [{id:"1",from:"liudi",title:"交付"},{id:"1",from:"liudi",title:"交付"},{id:"2",from:"deeprhys",title:"情况"}] }); const d = await r!.json() as any; expect(d.messages).toHaveLength(2); });
  it("source fault 503", async () => { const r = await handleInternalGroupsRoute(req(), url, admin, { listMessages: async () => { throw new Error("x"); } }); expect(r!.status).toBe(503); });
  it("POST 405", async () => { const r = await handleInternalGroupsRoute(req("POST"), url, admin); expect(r!.status).toBe(405); });
  it("limiter 429", async () => { const r = await handleInternalGroupsRoute(req(), url, admin, { limiter: { check: () => false } }); expect(r!.status).toBe(429); });
});
