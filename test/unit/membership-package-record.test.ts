import { describe, expect, it } from "vitest";
import { planPackageRecord } from "../../src/lib/package-record-core";
import { buildCockpitBackendsBatch10 } from "../../src/lib/cockpit-ui-backends-batch10";
import { UI_WHITELIST } from "../../src/lib/cockpit-ui-api-core";
// @ts-expect-error plain JS client
import client from "../../public/js/membership-package-record.js";
import { readFileSync } from "node:fs";
const member={userId:"usr-m",role:"member" as const,exp:1900000000};
const fakeEnv=()=>({DB:{prepare:()=>({bind(){return this;},async all(){return{results:[]};},async first(){return null;},async run(){return{success:true};}})}}) as never;
describe("package record 套餐定版记录 (price=null)",()=>{
 it("record ledger settled vs reserved pending",()=>{
  const r=planPackageRecord() as any;
  expect(r.ok).toBe(true); expect(r.aligned).toBe(true);
  expect(r.price).toBeNull(); expect(r.purchasable).toBe(false);
  expect(r.record_date).toBe("2026-12-23");
  expect(r.entries.length).toBeGreaterThanOrEqual(10);
  expect(r.entries.every((e:any)=>e.date&&e.ruling_zh&&e.source)).toBe(true);
  const settled=r.entries.filter((e:any)=>e.status==="settled");
  const pending=r.entries.filter((e:any)=>e.status==="pending_reserved");
  expect(settled.length).toBeGreaterThanOrEqual(8);
  expect(pending.map((e:any)=>e.key)).toEqual(expect.arrayContaining(["final_price","payment_opening","deployment"]));
  expect(r.cost_exposed).toBe(false);
  expect(r.checks.every((c:any)=>c.pass===true)).toBe(true);
 });
 it("backend whitelisted read-only",async()=>{
  expect(UI_WHITELIST["membership-switch"]).toContain("package_record");
  const b=buildCockpitBackendsBatch10(fakeEnv()) as any;
  const r=await b["membership-switch"].package_record({session:member});
  expect(r.aligned).toBe(true); expect(r.price).toBeNull();
 });
 it("frontend fail-closed and index wired",()=>{
  const r=planPackageRecord() as any;
  expect(client.renderPackageRecord(r)).toContain("套餐定版记录");
  expect(()=>client.validatePackageRecord({...r,price:1})).toThrow();
  expect(()=>client.validatePackageRecord({...r,cost_exposed:true})).toThrow();
  expect(()=>client.validatePackageRecord({...r,entries:r.entries.filter((e:any)=>e.status==="settled")})).toThrow();
  const html=readFileSync("public/index.html","utf8");
  expect(html).toContain("cockpit-membership-package-record");
  expect(html).toContain('src="js/membership-package-record.js" defer');
 });
});
