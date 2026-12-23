import { describe, expect, it } from "vitest";
import { planDeployRollbackCheck, evaluateDeployRollback } from "../../src/lib/deploy-rollback-core";
import { buildCockpitBackendsBatch10 } from "../../src/lib/cockpit-ui-backends-batch10";
import { UI_WHITELIST } from "../../src/lib/cockpit-ui-api-core";
// @ts-expect-error plain JS client
import client from "../../public/js/deploy-rollback-check.js";
import { readFileSync } from "node:fs";
const member={userId:"usr-m",role:"member" as const,exp:1900000000};
const fakeEnv=()=>({DB:{prepare:()=>({bind(){return this;},async all(){return{results:[]};},async first(){return null;},async run(){return{success:true};}})}}) as never;
const ALL={prev_version_recorded:true,rollback_artifact_ready:true,db_backup_done:true,migration_reversible:true,config_snapshot_done:true,health_probe_defined:true,rollback_trigger_defined:true};
describe("deploy rollback check 部署回滚核查 (local, no deploy)",()=>{
 it("default: not ready, missing listed, never deployed/rolled back",()=>{
  const r=planDeployRollbackCheck() as any;
  expect(r.ok).toBe(true); expect(r.rollback_ready).toBe(false);
  expect(r.deployed).toBe(false); expect(r.rollback_executed).toBe(false);
  expect(r.price).toBeNull(); expect(r.purchasable).toBe(false);
  expect(r.checks).toHaveLength(7);
  expect(r.missing).toContain("prev_version_recorded");
  expect(r.can_deploy).toBe(false);
 });
 it("all checks + user nod => rollback_ready, still not deployed; false claims throw",()=>{
  const r=evaluateDeployRollback(ALL) as any;
  expect(r.rollback_ready).toBe(true); expect(r.missing).toEqual([]);
  expect(r.can_deploy).toBe(false); // nod missing
  const r2=evaluateDeployRollback({...ALL,user_deploy_nod:true}) as any;
  expect(r2.can_deploy).toBe(true); expect(r2.deployed).toBe(false); expect(r2.rollback_executed).toBe(false);
  expect(()=>evaluateDeployRollback({rollback_ready:true})).toThrow();
  expect(()=>evaluateDeployRollback({db_backup_done:"yes"})).toThrow();
  expect(()=>evaluateDeployRollback(null as any)).toThrow();
 });
 it("backend whitelisted read-only + frontend fail-closed + index wired",async()=>{
  expect(UI_WHITELIST["membership-switch"]).toContain("deploy_rollback_check");
  const b=buildCockpitBackendsBatch10(fakeEnv()) as any;
  const r=await b["membership-switch"].deploy_rollback_check({session:member});
  expect(r.rollback_ready).toBe(false); expect(r.price).toBeNull();
  expect(client.renderDeployRollbackCheck(r)).toContain("部署回滚核查");
  expect(()=>client.validateDeployRollbackCheck({...r,price:1})).toThrow();
  expect(()=>client.validateDeployRollbackCheck({...r,deployed:true})).toThrow();
  expect(()=>client.validateDeployRollbackCheck({...r,rollback_executed:true})).toThrow();
  expect(()=>client.validateDeployRollbackCheck({...r,rollback_ready:true})).toThrow();
  const html=readFileSync("public/index.html","utf8");
  expect(html).toContain("cockpit-membership-deploy-rollback-check");
  expect(html).toContain('src="js/deploy-rollback-check.js" defer');
 });
});
