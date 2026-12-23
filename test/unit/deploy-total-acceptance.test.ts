import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { planDeployTotalAcceptance, evaluateDeployTotalAcceptance } from "../../src/lib/deploy-total-acceptance-core";
import { UI_COLUMNS, UI_WHITELIST } from "../../src/lib/cockpit-ui-api-core";
import { buildCockpitBackends } from "../../src/lib/cockpit-ui-backends";
// @ts-expect-error plain JS client
import client from "../../public/js/deploy-total-acceptance.js";
const member={userId:"usr-m",role:"member" as const,exp:1900000000};
const fakeEnv=()=>({DB:{prepare:()=>({bind(){return this;},async all(){return{results:[]};},async first(){return null;},async run(){return{success:true};}})}}) as never;
const fullBackends=()=>Object.fromEntries(UI_COLUMNS.map((c)=>[c,Object.fromEntries(UI_WHITELIST[c].map((m)=>[m,async()=>({})]))]));
const ALL={
 today:"2026-12-23",
 deploy:{user_deploy_nod:true,
  order:{ui_membership:true},
  checklist:{ui_membership_finished:true,probe_faces_rechecked_at_head:true,config_ids_gitignored:true,ticket_secret_both_sides:true,rollback_ready:true,d1_budget_checked:true,gw_branch_pushed:true},
  rollback:{prev_version_recorded:true,rollback_artifact_ready:true,db_backup_done:true,migration_reversible:true,config_snapshot_done:true,health_probe_defined:true,rollback_trigger_defined:true},
  probe:{observed:{health_face:200,auth_face_no_token:401,membership_panel:200,cockpit_panels:200,ticket_chain:200,price_null_guard:403,rollback_health:200,no_secret_leak:200}}},
};
describe("deploy total acceptance 部署总验收 (local, no deploy)",()=>{
 it("default: four faces aggregated, not ready, never deployed",()=>{
  const r=planDeployTotalAcceptance(fullBackends() as never,{today:"2026-12-23"}) as any;
  expect(r.ok).toBe(true); expect(r.total_ready).toBe(false);
  expect(r.total_acceptance_passed).toBe(false); expect(r.deployed).toBe(false);
  expect(r.price).toBeNull(); expect(r.purchasable).toBe(false);
  expect(r.faces.map((f:any)=>f.key)).toEqual(["cockpit_final","package_final","progress_alignment","deploy_acceptance"]);
  expect(r.faces.slice(0,3).every((f:any)=>f.passed)).toBe(true);
  expect(r.blockers.length).toBeGreaterThan(0);
  expect(r.pending).toContain("deployment");
 });
 it("all faces + deploy gates + probes only then total passes; lies throw",()=>{
  const r=evaluateDeployTotalAcceptance(fullBackends() as never,ALL) as any;
  expect(r.total_ready).toBe(true); expect(r.total_acceptance_passed).toBe(true);
  expect(r.blockers).toEqual([]); expect(r.deployed).toBe(false);
  expect(()=>evaluateDeployTotalAcceptance(fullBackends() as never,{total_acceptance_passed:true})).toThrow();
  expect(()=>evaluateDeployTotalAcceptance(fullBackends() as never,{total_ready:true})).toThrow();
  expect(()=>evaluateDeployTotalAcceptance(fullBackends() as never,null as any)).toThrow();
  expect(()=>evaluateDeployTotalAcceptance(fullBackends() as never,{today:"x"})).toThrow();
  // stale progress record flips total not ready honestly
  const stale=evaluateDeployTotalAcceptance(fullBackends() as never,{...ALL,today:"2026-12-30"}) as any;
  expect(stale.total_ready).toBe(false);
  expect(stale.blockers.some((b:string)=>b.startsWith("progress_alignment:"))).toBe(true);
 });
 it("backend whitelisted read-only + frontend fail-closed + index wired",async()=>{
  expect(UI_WHITELIST["admin-superset"]).toContain("deploy_total_acceptance");
  const b=buildCockpitBackends(fakeEnv()) as any;
  const r=await b["admin-superset"].deploy_total_acceptance({session:member});
  expect(r.total_ready).toBe(false); expect(r.price).toBeNull(); expect(r.deployed).toBe(false);
  expect(client.renderDeployTotalAcceptance(r)).toContain("部署总验收");
  expect(()=>client.validateDeployTotalAcceptance({...r,price:1})).toThrow();
  expect(()=>client.validateDeployTotalAcceptance({...r,deployed:true})).toThrow();
  expect(()=>client.validateDeployTotalAcceptance({...r,total_ready:true})).toThrow();
  expect(()=>client.validateDeployTotalAcceptance({...r,total_acceptance_passed:true})).toThrow();
  const html=readFileSync("public/index.html","utf8");
  expect(html).toContain("cockpit-membership-deploy-total-acceptance");
  expect(html).toContain('src="js/deploy-total-acceptance.js" defer');
 });
});
