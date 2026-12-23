import { describe, expect, it } from "vitest";
import { planPackageDetails } from "../../src/lib/package-details-core";
import { buildCockpitBackendsBatch10 } from "../../src/lib/cockpit-ui-backends-batch10";
import { UI_WHITELIST } from "../../src/lib/cockpit-ui-api-core";
// @ts-expect-error plain JS client
import client from "../../public/js/membership-package-details.js";
import { readFileSync } from "node:fs";
const member={userId:"usr-m",role:"member" as const,exp:1900000000};
const fakeEnv=()=>({DB:{prepare:()=>({bind(){return this;},async all(){return{results:[]};},async first(){return null;},async run(){return{success:true};}})}}) as never;
describe("package 8 details (CMD053, price=null)",()=>{
 it("all 8 rulings encoded",()=>{
  const r=planPackageDetails() as any;
  expect(r.ok).toBe(true); expect(r.price).toBeNull(); expect(r.purchasable).toBe(false);
  expect(r.items.map((i:any)=>i.key)).toEqual(["data_quota","byo_source_security","iot_device_count","free_abuse_control","upgrade_downgrade_refund","trial_annual","shop_ads_split","junshi_boundary"]);
  const by=Object.fromEntries(r.items.map((i:any)=>[i.key,i]));
  expect(by.data_quota.over_quota).toBe("throttle_no_extra_charge_first");
  expect(by.byo_source_security.keys_in).toBe("user_layer");
  expect(by.byo_source_security.reject).toEqual(expect.arrayContaining(["ssrf","private_network","credentials"]));
  expect(by.iot_device_count.devices).toEqual({free:0,entry:2,medium:5,advanced:100});
  expect(by.free_abuse_control.one_email_one_account).toBe(true);
  expect(by.upgrade_downgrade_refund.upgrade).toBe("immediate_prorated");
  expect(by.upgrade_downgrade_refund.downgrade).toBe("at_expiry");
  expect(by.trial_annual).toMatchObject({advanced_trial_days:7,annual_pay_months:10,annual_use_months:12});
  expect(by.shop_ads_split.platform_share_pct).toEqual({low:60,high:70});
  expect(by.junshi_boundary).toMatchObject({junshi_sold:false,data_only:true});
  expect(r.copy.cost_exposed).toBe(false);
 });
 it("backend whitelisted",async()=>{
  expect(UI_WHITELIST["membership-switch"]).toContain("package_details");
  const b=buildCockpitBackendsBatch10(fakeEnv()) as any;
  const r=await b["membership-switch"].package_details({session:member});
  expect(r.items.length).toBe(8); expect(r.price).toBeNull();
 });
 it("frontend fail-closed and index wired",()=>{
  const r=planPackageDetails() as any;
  expect(client.renderPackageDetails(r)).toContain("套餐细则");
  expect(()=>client.validatePackageDetails({...r,price:1})).toThrow();
  expect(()=>client.validatePackageDetails({...r,items:r.items.slice(0,7)})).toThrow();
  const html=readFileSync("public/index.html","utf8");
  expect(html).toContain("cockpit-membership-package-details");
  expect(html).toContain('src="js/membership-package-details.js" defer');
 });
});
