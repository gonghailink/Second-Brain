import { describe, expect, it } from "vitest";
import { planDeployAcceptanceCheck, evaluateDeployAcceptance } from "../../src/lib/deploy-acceptance-core";
import { buildCockpitBackendsBatch10 } from "../../src/lib/cockpit-ui-backends-batch10";
import { UI_WHITELIST } from "../../src/lib/cockpit-ui-api-core";
// @ts-expect-error plain JS client
import client from "../../public/js/deploy-acceptance-check.js";
import { readFileSync } from "node:fs";
const member={userId:"usr-m",role:"member" as const,exp:1900000000};
const fakeEnv=()=>({DB:{prepare:()=>({bind(){return this;},async all(){return{results:[]};},async first(){return null;},async run(){return{success:true};}})}}) as never;
const ALL={
 user_deploy_nod:true,
 order:{ui_membership:true},
 checklist:{ui_membership_finished:true,probe_faces_rechecked_at_head:true,config_ids_gitignored:true,ticket_secret_both_sides:true,rollback_ready:true,d1_budget_checked:true,gw_branch_pushed:true},
 rollback:{prev_version_recorded:true,rollback_artifact_ready:true,db_backup_done:true,migration_reversible:true,config_snapshot_done:true,health_probe_defined:true,rollback_trigger_defined:true},
 probe:{observed:{health_face:200,auth_face_no_token:401,membership_panel:200,cockpit_panels:200,ticket_chain:200,price_null_guard:403,rollback_health:200,no_secret_leak:200}},
};
describe("deploy acceptance check 部署验收核查 (local, no deploy)",()=>{
 it("default: four faces aggregated, not ready, never deployed",()=>{
  const r=planDeployAcceptanceCheck() as any;
  expect(r.ok).toBe(true); expect(r.ready_for_deploy).toBe(false);
  expect(r.post_deploy_acceptance_passed).toBe(false); expect(r.deployed).toBe(false);
  expect(r.price).toBeNull(); expect(r.purchasable).toBe(false);
  expect(r.faces.map((f:any)=>f.key)).toEqual(["order","checklist","rollback","probe"]);
  expect(r.blockers.length).toBeGreaterThan(0);
 });
 it("all gates + probe pass only then acceptance; cross-face lies throw",()=>{
  const r=evaluateDeployAcceptance(ALL) as any;
  expect(r.ready_for_deploy).toBe(true); expect(r.post_deploy_acceptance_passed).toBe(true);
  expect(r.blockers).toEqual([]); expect(r.deployed).toBe(false);
  // checklist claims rollback ready but rollback checks open
  expect(()=>evaluateDeployAcceptance({...ALL,rollback:{}})).toThrow();
  // checklist claims ui finished but order says not done
  expect(()=>evaluateDeployAcceptance({...ALL,order:{ui_membership:false}})).toThrow();
  // false acceptance claim
  expect(()=>evaluateDeployAcceptance({post_deploy_acceptance_passed:true})).toThrow();
  expect(()=>evaluateDeployAcceptance({ready_for_deploy:true})).toThrow();
  expect(()=>evaluateDeployAcceptance(null as any)).toThrow();
  expect(()=>evaluateDeployAcceptance({order:"x"} as any)).toThrow();
 });
 it("backend whitelisted read-only + frontend fail-closed + index wired",async()=>{
  expect(UI_WHITELIST["membership-switch"]).toContain("deploy_acceptance_check");
  const b=buildCockpitBackendsBatch10(fakeEnv()) as any;
  const r=await b["membership-switch"].deploy_acceptance_check({session:member});
  expect(r.ready_for_deploy).toBe(false); expect(r.price).toBeNull();
  expect(client.renderDeployAcceptanceCheck(r)).toContain("部署验收核查");
  expect(()=>client.validateDeployAcceptanceCheck({...r,price:1})).toThrow();
  expect(()=>client.validateDeployAcceptanceCheck({...r,deployed:true})).toThrow();
  expect(()=>client.validateDeployAcceptanceCheck({...r,ready_for_deploy:true})).toThrow();
  expect(()=>client.validateDeployAcceptanceCheck({...r,post_deploy_acceptance_passed:true})).toThrow();
  const html=readFileSync("public/index.html","utf8");
  expect(html).toContain("cockpit-membership-deploy-acceptance-check");
  expect(html).toContain('src="js/deploy-acceptance-check.js" defer');
 });
});
