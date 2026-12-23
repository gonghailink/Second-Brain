import { describe, expect, it } from "vitest";
import { planPackageAlignment } from "../../src/lib/package-alignment-core";
import { buildCockpitBackendsBatch10 } from "../../src/lib/cockpit-ui-backends-batch10";
import { UI_WHITELIST } from "../../src/lib/cockpit-ui-api-core";
// @ts-expect-error plain JS client
import client from "../../public/js/membership-package-alignment.js";
import { readFileSync } from "node:fs";
const member={userId:"usr-m",role:"member" as const,exp:1900000000};
const fakeEnv=()=>({DB:{prepare:()=>({bind(){return this;},async all(){return{results:[]};},async first(){return null;},async run(){return{success:true};}})}}) as never;
describe("package complete alignment acceptance (price=null)",()=>{
 it("all faces align: tiers storage groups anchors addons data secret",()=>{
  const r=planPackageAlignment() as any;
  expect(r.ok).toBe(true); expect(r.aligned).toBe(true); expect(r.price).toBeNull(); expect(r.purchasable).toBe(false);
  expect(r.checks.length).toBeGreaterThanOrEqual(8);
  expect(r.checks.every((c:any)=>c.pass===true)).toBe(true);
  expect(r.tiers.map((t:any)=>t.storage_label)).toEqual(["4M","300M","1G","10G"]);
  expect(r.tiers.map((t:any)=>t.group_quota)).toEqual([0,0,1,10]);
  expect(r.tiers[1].anchor).toEqual({low:9,high:15}); expect(r.tiers[2].anchor).toEqual({low:20,high:30});
  expect(r.tiers[3].anchor).toEqual({low:50,high:60});
 });
 it("backend whitelisted",async()=>{
  expect(UI_WHITELIST["membership-switch"]).toContain("package_alignment");
  const b=buildCockpitBackendsBatch10(fakeEnv()) as any;
  const r=await b["membership-switch"].package_alignment({session:member});
  expect(r.aligned).toBe(true); expect(r.price).toBeNull();
 });
 it("frontend fail-closed and index wired",()=>{
  const r=planPackageAlignment() as any;
  expect(client.renderPackageAlignment(r)).toContain("套餐完整对齐");
  expect(()=>client.validatePackageAlignment({...r,price:1})).toThrow();
  expect(()=>client.validatePackageAlignment({...r,aligned:false})).toThrow();
  const html=readFileSync("public/index.html","utf8");
  expect(html).toContain("cockpit-membership-package-alignment");
  expect(html).toContain('src="js/membership-package-alignment.js" defer');
 });
});
