import { describe, expect, it } from "vitest";
import { planDevelopmentProgress } from "../../src/lib/development-progress-core";
import { buildCockpitBackendsBatch10 } from "../../src/lib/cockpit-ui-backends-batch10";
import { UI_WHITELIST } from "../../src/lib/cockpit-ui-api-core";
// @ts-expect-error plain JS client
import client from "../../public/js/membership-development-progress.js";
import { readFileSync } from "node:fs";
const member={userId:"usr-m",role:"member" as const,exp:1900000000};
const fakeEnv=()=>({DB:{prepare:()=>({bind(){return this;},async all(){return{results:[]};},async first(){return null;},async run(){return{success:true};}})}}) as never;
describe("development progress 开发进展记录 (price=null)",()=>{
 it("order skeleton organ ui membership deploy income, never claim deployed",()=>{
  const r=planDevelopmentProgress() as any;
  expect(r.aligned).toBe(true); expect(r.price).toBeNull(); expect(r.purchasable).toBe(false);
  expect(r.stages.map((s:any)=>s.key)).toEqual(["skeleton","organs","cockpit_ui","public_membership","deployment","income"]);
  expect(r.stages[0].status).toBe("done");
  expect(r.stages[4].status).toBe("pending_reserved");
  expect(r.stages[5].status).toBe("pending_reserved");
  expect(r.deployed).toBe(false); expect(r.sellable).toBe(0);
  expect(r.checks.every((c:any)=>c.pass)).toBe(true);
 });
 it("backend whitelisted read-only",async()=>{
  expect(UI_WHITELIST["membership-switch"]).toContain("development_progress");
  const b=buildCockpitBackendsBatch10(fakeEnv()) as any;
  const r=await b["membership-switch"].development_progress({session:member});
  expect(r.aligned).toBe(true);
 });
 it("frontend fail-closed and index wired",()=>{
  const r=planDevelopmentProgress() as any;
  expect(client.renderDevelopmentProgress(r)).toContain("开发进展记录");
  expect(()=>client.validateDevelopmentProgress({...r,price:1})).toThrow();
  expect(()=>client.validateDevelopmentProgress({...r,deployed:true})).toThrow();
  expect(()=>client.validateDevelopmentProgress({...r,stages:[...r.stages].reverse()})).toThrow();
  const html=readFileSync("public/index.html","utf8");
  expect(html).toContain("cockpit-membership-development-progress");
  expect(html).toContain('src="js/membership-development-progress.js" defer');
 });
});
