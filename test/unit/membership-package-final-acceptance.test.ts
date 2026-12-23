import { describe, expect, it } from "vitest";
import { planPackageFinalAcceptance } from "../../src/lib/package-final-acceptance-core";
import { buildCockpitBackendsBatch10 } from "../../src/lib/cockpit-ui-backends-batch10";
import { UI_WHITELIST } from "../../src/lib/cockpit-ui-api-core";
// @ts-expect-error plain JS client
import client from "../../public/js/membership-package-final-acceptance.js";
import { readFileSync } from "node:fs";
const member={userId:"usr-m",role:"member" as const,exp:1900000000};
const fakeEnv=()=>({DB:{prepare:()=>({bind(){return this;},async all(){return{results:[]};},async first(){return null;},async run(){return{success:true};}})}}) as never;
describe("package final acceptance 定版总验收 (price=null)",()=>{
 it("all 定版 faces align in one verdict",()=>{
  const r=planPackageFinalAcceptance() as any;
  expect(r.ok).toBe(true); expect(r.aligned).toBe(true);
  expect(r.price).toBeNull(); expect(r.purchasable).toBe(false);
  expect(r.checks.length).toBeGreaterThanOrEqual(12);
  expect(r.checks.every((c:any)=>c.pass===true)).toBe(true);
  expect(r.tiers.map((t:any)=>t.storage_label)).toEqual(["4M","300M","1G","10G"]);
  expect(r.tiers.map((t:any)=>t.group_quota)).toEqual([0,0,1,10]);
  expect(r.terms.map((t:any)=>t.months_granted)).toEqual([1,3,6,12]);
  expect(r.pending).toContain("final_price");
  expect(r.pending).toContain("payment_opening");
 });
 it("backend whitelisted read-only",async()=>{
  expect(UI_WHITELIST["membership-switch"]).toContain("package_final_acceptance");
  const b=buildCockpitBackendsBatch10(fakeEnv()) as any;
  const r=await b["membership-switch"].package_final_acceptance({session:member});
  expect(r.aligned).toBe(true); expect(r.price).toBeNull();
 });
 it("frontend fail-closed and index wired",()=>{
  const r=planPackageFinalAcceptance() as any;
  expect(client.renderPackageFinalAcceptance(r)).toContain("套餐完整定版验收");
  expect(()=>client.validatePackageFinalAcceptance({...r,price:1})).toThrow();
  expect(()=>client.validatePackageFinalAcceptance({...r,aligned:false})).toThrow();
  expect(()=>client.validatePackageFinalAcceptance({...r,checks:[{name:"x",pass:false}]})).toThrow();
  const html=readFileSync("public/index.html","utf8");
  expect(html).toContain("cockpit-membership-package-final-acceptance");
  expect(html).toContain('src="js/membership-package-final-acceptance.js" defer');
 });
});
