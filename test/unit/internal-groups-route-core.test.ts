import { describe, expect, it } from "vitest";
import { handleInternalGroupsRoute, internalGroupsDefaultLimiter } from "../../src/lib/internal-groups-route-core";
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
  it("read face bounded newest window, polluted fields rebuilt", async () => {
    const many = Array.from({ length: 250 }, (_, i) => ({ id: `m${i}`, from: "liudi", title: `t${i}` }));
    const r = await handleInternalGroupsRoute(req(), url, admin, { listMessages: async () => many });
    const d = await r!.json() as any;
    expect(d.messages).toHaveLength(200);
    expect(d.messages[0].id).toBe("m50");
    expect(d.messages[199].id).toBe("m249");
    const bad = await handleInternalGroupsRoute(req(), url, admin, { listMessages: async () => [{ id: "x", from: { evil: 1 }, title: "y".repeat(600), body: { evil: 1 }, ts: 123 } as any, { id: 42 } as any] });
    const bd = await bad!.json() as any;
    expect(bd.messages).toHaveLength(1);
    expect(bd.messages[0].from).toBe("");
    expect(bd.messages[0].title).toHaveLength(512);
    expect(bd.messages[0].body).toBeUndefined();
    expect(bd.messages[0].ts).toBeUndefined();
    const notArr = await handleInternalGroupsRoute(req(), url, admin, { listMessages: async () => ({}) as any });
    expect(notArr!.status).toBe(503);
  });
  const post = (body: unknown) => new Request("https://x/cockpit/api/groups/messages", { method: "POST", headers: {"content-type":"application/json", origin:"https://x"}, body: JSON.stringify(body) });
  it("POST cross-origin / simple-request / missing origin 403 before send", async () => { let sent = false; const deps = { sendMessage: async () => { sent = true; return {id:"1"}; } }; const body = JSON.stringify({group:"dev",body:"@指挥官 hi"}); for (const headers of [{"content-type":"application/json",origin:"https://evil.example"},{"content-type":"text/plain",origin:"https://x"},{"content-type":"application/json"}] as Record<string,string>[]) { const r = await handleInternalGroupsRoute(new Request("https://x/cockpit/api/groups/messages", { method:"POST", headers, body }), url, admin, deps); expect(r!.status).toBe(403); expect((await r!.json() as any).error).toBe("cross_origin"); } expect(sent).toBe(false); });
  it("POST member 403", async () => { const r = await handleInternalGroupsRoute(post({group:"daily",body:"@六弟 hi"}), url, member, { sendMessage: async () => ({id:"1"}) }); expect(r!.status).toBe(403); });
  it("POST no mention 400", async () => { const r = await handleInternalGroupsRoute(post({group:"daily",body:"hi"}), url, admin, { sendMessage: async () => ({id:"1"}) }); expect(r!.status).toBe(400); });
  it("POST absent write face honest 503", async () => { const r = await handleInternalGroupsRoute(post({group:"dev",body:"@指挥官 情况"}), url, admin); expect(r!.status).toBe(503); });
  it("POST send ok", async () => { const r = await handleInternalGroupsRoute(post({group:"dev",body:"@指挥官 情况"}), url, admin, { sendMessage: async (_s,m) => ({id:"m1"}) }); expect(r!.status).toBe(200); expect((await r!.json() as any).mention).toBe("指挥官"); });
  it("POST oversized body 413 before send", async () => { let sent = false; const r = await handleInternalGroupsRoute(post({group:"dev",body:"@指挥官 " + "x".repeat(20_000)}), url, admin, { sendMessage: async () => { sent = true; return {id:"1"}; } }); expect(r!.status).toBe(413); expect(sent).toBe(false); });
  it("POST null/array payload 400 not 500", async () => { for (const b of [null, [], "x", 1]) { const r = await handleInternalGroupsRoute(post(b), url, admin, { sendMessage: async () => ({id:"1"}) }); expect(r!.status).toBe(400); } });
  it("polluted source shape: throwing getter 503, sent id rebuilt", async () => {
    const evil: any = { id: "e1" };
    Object.defineProperty(evil, "title", { get() { throw new Error("boom"); } });
    const r = await handleInternalGroupsRoute(req(), url, admin, { listMessages: async () => [evil] });
    expect(r!.status).toBe(503);
    expect((await r!.json() as any).messages).toEqual([]);
    for (const badId of [{ evil: 1 }, "x".repeat(129), "", 42]) {
      const s = await handleInternalGroupsRoute(post({group:"dev",body:"@指挥官 hi"}), url, admin, { sendMessage: async () => ({ id: badId }) as any });
      expect(s!.status).toBe(200);
      expect((await s!.json() as any).id).toBeNull();
    }
    const ok = await handleInternalGroupsRoute(post({group:"dev",body:"@指挥官 hi"}), url, admin, { sendMessage: async () => ({ id: "m9" }) });
    expect((await ok!.json() as any).id).toBe("m9");
  });
  it("PUT 405", async () => { const r = await handleInternalGroupsRoute(req("PUT"), url, admin); expect(r!.status).toBe(405); });
  it("limiter 429", async () => { const r = await handleInternalGroupsRoute(req(), url, admin, { limiter: { check: () => false } }); expect(r!.status).toBe(429); });
  it("default limiter keys bounded, 60/min still enforced", () => {
    for (let i = 0; i < 10_050; i++) internalGroupsDefaultLimiter.check(`bound-${i}`);
    expect(internalGroupsDefaultLimiter.size).toBeLessThanOrEqual(10_000);
    for (let i = 0; i < 60; i++) expect(internalGroupsDefaultLimiter.check("bound-hot")).toBe(true);
    expect(internalGroupsDefaultLimiter.check("bound-hot")).toBe(false);
  });

  it("read face bounded slice never splits a surrogate pair", async () => {
    const title = "a".repeat(511) + "\u{1F600}" + "tail";
    const body = "b".repeat(7_999) + "\u{1F600}" + "tail";
    const r = await handleInternalGroupsRoute(req(), url, admin, { listMessages: async () => [{ id: "s1", from: "liudi", title, body }] });
    const d = await r!.json() as any;
    expect(d.messages[0].title).toBe("a".repeat(511));
    expect(d.messages[0].body).toBe("b".repeat(7_999));
    const whole = await handleInternalGroupsRoute(req(), url, admin, { listMessages: async () => [{ id: "s2", from: "liudi", title: "a".repeat(510) + "\u{1F600}" }] });
    expect(((await whole!.json()) as any).messages[0].title).toBe("a".repeat(510) + "\u{1F600}");
  });

  it("source lone surrogates stripped on read, lone id skipped, write refused", async () => {
    const r = await handleInternalGroupsRoute(req(), url, admin, { listMessages: async () => [
      { id: "l1", from: "liu\ud800di", title: "交\udc00付\u{1F600}", body: "a\ud800b", ts: "2026\udfff" },
      { id: "bad\ud800id", from: "liudi", title: "never" },
    ] });
    const d = await r!.json() as any;
    expect(d.messages).toHaveLength(1);
    expect(d.messages[0].from).toBe("liudi");
    expect(d.messages[0].title).toBe("交付\u{1F600}");
    expect(d.messages[0].body).toBe("ab");
    expect(d.messages[0].ts).toBe("2026");
    let sent = false;
    const deps = { sendMessage: async () => { sent = true; return { id: "1" }; } };
    for (const body of ["@指挥官 hi\ud800", "@指挥官 \udc00hi"]) {
      const s = await handleInternalGroupsRoute(post({ group: "dev", body }), url, admin, deps);
      expect(s!.status).toBe(400);
    }
    expect(sent).toBe(false);
    const ok = await handleInternalGroupsRoute(post({ group: "dev", body: "@指挥官 hi\u{1F600}" }), url, admin, deps);
    expect(ok!.status).toBe(200);
    expect(sent).toBe(true);
    const badSentId = await handleInternalGroupsRoute(post({ group: "dev", body: "@指挥官 hi" }), url, admin, { sendMessage: async () => ({ id: "m\ud800" }) });
    expect(((await badSentId!.json()) as any).id).toBeNull();
  });

  it("invalid UTF-8 POST bytes refused, never collapse to U+FFFD ledger text", async () => {
    let sent = false;
    const deps = { sendMessage: async () => { sent = true; return { id: "1" }; } };
    for (const bad of [0xff, 0xfe, 0xc3]) {
      const bytes = new Uint8Array([
        ...new TextEncoder().encode('{"group":"dev","body":"@指挥官 '), bad,
        ...new TextEncoder().encode('"}'),
      ]);
      const r = await handleInternalGroupsRoute(new Request("https://x/cockpit/api/groups/messages", {
        method: "POST",
        headers: { "content-type": "application/json", origin: "https://x" },
        body: bytes,
      }), url, admin, deps);
      expect(r!.status).toBe(400);
      expect((await r!.json() as any).error).toBe("bad_json");
    }
    expect(sent).toBe(false);
    // The same text named in valid UTF-8 still sends.
    const ok = await handleInternalGroupsRoute(post({ group: "dev", body: "@指挥官 �" }), url, admin, deps);
    expect(ok!.status).toBe(200);
    expect(sent).toBe(true);
  });
});
