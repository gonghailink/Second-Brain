import { describe, expect, it } from "vitest";
import { planPanelDeployChecklist, evaluatePanelDeployReadiness } from "../../src/lib/panel-deploy-checklist-core";
import { buildCockpitBackendsBatch10 } from "../../src/lib/cockpit-ui-backends-batch10";
import { UI_WHITELIST } from "../../src/lib/cockpit-ui-api-core";
// @ts-expect-error plain JS client
import client from "../../public/js/panel-deploy-checklist.js";
import { readFileSync } from "node:fs";
const member={userId:"usr-m",role:"member" as const,exp:1900000000};
const fakeEnv=()=>({DB:{prepare:()=>({bind(){return this;},async all(){return{results:[]};},async first(){return null;},async run(){return{success:true};}})}}) as never;
describe("panel deploy checklist 部署前核查 (local, no deploy)",()=>{
 it("default not ready: nod/probe/config/ticket/rollback gates open, price=null",()=>{
  const r=planPanelDeployChecklist() as any;
  expect(r.ok).toBe(true); expect(r.ready_to_deploy).toBe(false);
  expect(r.deployed).toBe(false); expect(r.price).toBeNull(); expect(r.purchasable).toBe(false);
  expect(r.package_aligned).toBe(true);
  const keys=r.items.map((i:any)=>i.key);
  for(const k of ["user_deploy_nod","ui_membership_finished","probe_faces_rechecked_at_head","config_ids_gitignored","ticket_secret_both_sides","stripe_secret_absent","price_null","rollback_ready","d1_budget_checked","gw_branch_pushed","no_bare_deploy"]) expect(keys).toContain(k);
  expect(r.blockers).toContain("user_deploy_nod");
  expect(r.blockers).toContain("probe_faces_rechecked_at_head");
  expect(r.items.find((i:any)=>i.key==="stripe_secret_absent").done).toBe(true);
  expect(r.items.find((i:any)=>i.key==="price_null").done).toBe(true);
 });
 it("ready only when every gate explicitly true; garbage throws",()=>{
  const all={user_deploy_nod:true,ui_membership_finished:true,probe_faces_rechecked_at_head:true,config_ids_gitignored:true,ticket_secret_both_sides:true,rollback_ready:true,d1_budget_checked:true,gw_branch_pushed:true};
  const r=evaluatePanelDeployReadiness(all) as any;
  expect(r.ready_to_deploy).toBe(true); expect(r.blockers).toEqual([]);
  expect(r.deployed).toBe(false); // checklist never deploys
  expect((evaluatePanelDeployReadiness({...all,user_deploy_nod:false}) as any).ready_to_deploy).toBe(false);
  expect(()=>evaluatePanelDeployReadiness({user_deploy_nod:"yes"} as any)).toThrow();
  expect(()=>evaluatePanelDeployReadiness(null as any)).toThrow();
 });
 it("backend whitelisted read-only + frontend fail-closed + index wired",async()=>{
  expect(UI_WHITELIST["membership-switch"]).toContain("panel_deploy_checklist");
  const b=buildCockpitBackendsBatch10(fakeEnv()) as any;
  const r=await b["membership-switch"].panel_deploy_checklist({session:member});
  expect(r.ready_to_deploy).toBe(false); expect(r.price).toBeNull();
  expect(client.renderPanelDeployChecklist(r)).toContain("部署前核查");
  expect(()=>client.validatePanelDeployChecklist({...r,price:1})).toThrow();
  expect(()=>client.validatePanelDeployChecklist({...r,deployed:true})).toThrow();
  expect(()=>client.validatePanelDeployChecklist({...r,ready_to_deploy:true})).toThrow();
  const html=readFileSync("public/index.html","utf8");
  expect(html).toContain("cockpit-membership-panel-deploy-checklist");
  expect(html).toContain('src="js/panel-deploy-checklist.js" defer');
 });
});
