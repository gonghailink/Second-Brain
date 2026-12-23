import { describe, expect, it } from "vitest";
import { planDeployProbeCheck, evaluateDeployProbe } from "../../src/lib/deploy-probe-core";
import { buildCockpitBackendsBatch10 } from "../../src/lib/cockpit-ui-backends-batch10";
import { UI_WHITELIST } from "../../src/lib/cockpit-ui-api-core";
import client from "../../public/js/deploy-probe-check.js";
import { readFileSync } from "node:fs";
const member={userId:"usr-m",role:"member" as const,exp:1900000000};
const fakeEnv=()=>({DB:{prepare:()=>({bind(){return this;},async all(){return{results:[]};},async first(){return null;},async run(){return{success:true};}})}}) as never;
const PASS={health_face:200,auth_face_no_token:401,membership_panel:200,cockpit_panels:200,ticket_chain:200,price_null_guard:403,rollback_health:200,no_secret_leak:200,hologram_starmap_static:200};
describe("deploy probe check 部署探针核查 (local, no deploy)",()=>{
 it("default: probes pinned, none observed, never deployed",()=>{
  const r=planDeployProbeCheck() as any;
  expect(r.ok).toBe(true); expect(r.probe_passed).toBe(false);
  expect(r.probe_executed).toBe(false); expect(r.deployed).toBe(false);
  expect(r.price).toBeNull(); expect(r.purchasable).toBe(false);
  expect(r.probes).toHaveLength(9); expect(r.missing).toHaveLength(9);
  expect(r.probes[0].expected_status).toBe(200);
  expect(r.probes[8].key).toBe("hologram_starmap_static");
  expect(r.probes[8].probe_path).toBe("/js/cockpit-hologram-starmap.js");
 });
 it("observed matching expected passes; mismatch/missing/false claim throws",()=>{
  const r=evaluateDeployProbe({observed:PASS}) as any;
  expect(r.probe_passed).toBe(true); expect(r.missing).toEqual([]); expect(r.mismatched).toEqual([]);
  expect(r.deployed).toBe(false);
  const r2=evaluateDeployProbe({observed:{...PASS,health_face:500}}) as any;
  expect(r2.probe_passed).toBe(false); expect(r2.mismatched).toContain("health_face");
  expect(()=>evaluateDeployProbe({probe_passed:true})).toThrow();
  expect(()=>evaluateDeployProbe({observed:{health_face:"200"}})).toThrow();
  expect(()=>evaluateDeployProbe({observed:{unknown_face:200}})).toThrow();
  expect(()=>evaluateDeployProbe(null as any)).toThrow();
 });
 it("backend whitelisted read-only + frontend fail-closed + index wired",async()=>{
  expect(UI_WHITELIST["membership-switch"]).toContain("deploy_probe_check");
  const b=buildCockpitBackendsBatch10(fakeEnv()) as any;
  const r=await b["membership-switch"].deploy_probe_check({session:member});
  expect(r.probe_passed).toBe(false); expect(r.price).toBeNull();
  expect(client.renderDeployProbeCheck(r)).toContain("部署探针核查");
  expect(()=>client.validateDeployProbeCheck({...r,price:1})).toThrow();
  expect(()=>client.validateDeployProbeCheck({...r,deployed:true})).toThrow();
  expect(()=>client.validateDeployProbeCheck({...r,probe_passed:true})).toThrow();
  expect(()=>client.validateDeployProbeCheck({...r,probes:r.probes.map((p:any,i:number)=>i===8?{...p,probe_path:"/js/evil.js"}:p)})).toThrow();
  const html=readFileSync("public/index.html","utf8");
  expect(html).toContain("cockpit-membership-deploy-probe-check");
  expect(html).toContain('src="js/deploy-probe-check.js" defer');
 });
});
