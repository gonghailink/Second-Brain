import { describe, expect, it } from "vitest";
import { planDeployOrderCheck, evaluateDeployOrder } from "../../src/lib/deploy-order-core";
import { buildCockpitBackendsBatch10 } from "../../src/lib/cockpit-ui-backends-batch10";
import { UI_WHITELIST } from "../../src/lib/cockpit-ui-api-core";
// @ts-expect-error plain JS client
import client from "../../public/js/deploy-order-check.js";
import { readFileSync } from "node:fs";
const member={userId:"usr-m",role:"member" as const,exp:1900000000};
const fakeEnv=()=>({DB:{prepare:()=>({bind(){return this;},async all(){return{results:[]};},async first(){return null;},async run(){return{success:true};}})}}) as never;
describe("deploy order check 部署顺序核查 (local, no deploy)",()=>{
 it("default: five stages in order, deploy/income not reached, price=null",()=>{
  const r=planDeployOrderCheck() as any;
  expect(r.ok).toBe(true); expect(r.deployed).toBe(false);
  expect(r.price).toBeNull(); expect(r.purchasable).toBe(false);
  expect(r.stages.map((s:any)=>s.key)).toEqual(["skeleton","organs","ui_membership","deploy","income"]);
  expect(r.order_ok).toBe(true);
  expect(r.next_stage).toBe("ui_membership");
  expect(r.can_deploy).toBe(false); expect(r.can_open_income).toBe(false);
 });
 it("out-of-order claims fail loudly; in-order advance only",()=>{
  expect(()=>evaluateDeployOrder({deploy:true})).toThrow();
  expect(()=>evaluateDeployOrder({income:true,deploy:true,ui_membership:true,organs:true,skeleton:true})).toThrow(); // price/payment nod missing
  expect(()=>evaluateDeployOrder({skeleton:"yes"})).toThrow();
  const r=evaluateDeployOrder({skeleton:true,organs:true,ui_membership:true}) as any;
  expect(r.next_stage).toBe("deploy"); expect(r.can_deploy).toBe(false); // nod still missing
  const r2=evaluateDeployOrder({skeleton:true,organs:true,ui_membership:true,user_deploy_nod:true}) as any;
  expect(r2.can_deploy).toBe(true); expect(r2.deployed).toBe(false); expect(r2.can_open_income).toBe(false);
 });
 it("backend whitelisted read-only + frontend fail-closed + index wired",async()=>{
  expect(UI_WHITELIST["membership-switch"]).toContain("deploy_order_check");
  const b=buildCockpitBackendsBatch10(fakeEnv()) as any;
  const r=await b["membership-switch"].deploy_order_check({session:member});
  expect(r.can_deploy).toBe(false); expect(r.price).toBeNull();
  expect(client.renderDeployOrderCheck(r)).toContain("部署顺序核查");
  expect(()=>client.validateDeployOrderCheck({...r,price:1})).toThrow();
  expect(()=>client.validateDeployOrderCheck({...r,deployed:true})).toThrow();
  expect(()=>client.validateDeployOrderCheck({...r,stages:[...r.stages].reverse()})).toThrow();
  const html=readFileSync("public/index.html","utf8");
  expect(html).toContain("cockpit-membership-deploy-order-check");
  expect(html).toContain('src="js/deploy-order-check.js" defer');
 });
});
