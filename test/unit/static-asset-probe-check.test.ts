import { describe, expect, it } from "vitest";
import { planStaticAssetProbeCheck, evaluateStaticAssetProbe, STATIC_ASSET_PATHS } from "../../src/lib/static-asset-probe-core";
import { buildCockpitBackendsBatch10 } from "../../src/lib/cockpit-ui-backends-batch10";
import { UI_WHITELIST } from "../../src/lib/cockpit-ui-api-core";
// @ts-expect-error plain client js
import client from "../../public/js/static-asset-probe-check.js";
import { existsSync, readFileSync } from "node:fs";
const member={userId:"usr-m",role:"member" as const,exp:1900000000};
const fakeEnv=()=>({DB:{prepare:()=>({bind(){return this;},async all(){return{results:[]};},async first(){return null;},async run(){return{success:true};}})}}) as never;
const okObs=()=>Object.fromEntries(STATIC_ASSET_PATHS.map(p=>[p,{status:200,content_type:"text/javascript; charset=utf-8",bytes:4096}]));
describe("static asset probe check 静态资源探活 (local, no deploy)",()=>{
 it("default: registry pinned, none observed, never deployed",()=>{
  const r=planStaticAssetProbeCheck() as any;
  expect(r.ok).toBe(true); expect(r.probe_passed).toBe(false);
  expect(r.probe_executed).toBe(false); expect(r.deployed).toBe(false);
  expect(r.price).toBeNull(); expect(r.purchasable).toBe(false);
  expect(r.asset_count).toBe(STATIC_ASSET_PATHS.length);
  expect(r.missing).toHaveLength(STATIC_ASSET_PATHS.length);
  expect(STATIC_ASSET_PATHS).toContain("js/cockpit-hologram-starmap.js");
 });
 it("registry matches index.html cockpit scripts and files exist",()=>{
  const html=readFileSync("public/index.html","utf8");
  const referenced=[...new Set([...html.matchAll(/js\/(cockpit-[a-z-]+\.js)/g)].map(m=>"js/"+m[1]))].sort();
  expect([...STATIC_ASSET_PATHS].sort()).toEqual(referenced);
  for(const p of STATIC_ASSET_PATHS) expect(existsSync("public/"+p)).toBe(true);
 });
 it("all observed ok passes; 404/html-fallback/tiny/false claim fail loud",()=>{
  const r=evaluateStaticAssetProbe({observed:okObs()}) as any;
  expect(r.probe_passed).toBe(true); expect(r.missing).toEqual([]); expect(r.mismatched).toEqual([]);
  const bad=okObs(); bad["js/cockpit-hologram-starmap.js"]={status:404,content_type:"text/html",bytes:512};
  const r2=evaluateStaticAssetProbe({observed:bad}) as any;
  expect(r2.probe_passed).toBe(false); expect(r2.mismatched).toContain("js/cockpit-hologram-starmap.js");
  expect(r2.assets.find((a:any)=>a.path.endsWith("hologram-starmap.js")).fail_reasons).toEqual(["status","content_type"]);
  const tiny=okObs(); tiny["js/cockpit-starfield.js"]={status:200,content_type:"application/javascript",bytes:12};
  expect((evaluateStaticAssetProbe({observed:tiny}) as any).mismatched).toContain("js/cockpit-starfield.js");
  expect(()=>evaluateStaticAssetProbe({probe_passed:true})).toThrow();
  expect(()=>evaluateStaticAssetProbe({observed:{"js/unknown.js":{status:200,content_type:"text/javascript",bytes:999}}})).toThrow();
  expect(()=>evaluateStaticAssetProbe({observed:{"js/cockpit-starfield.js":{status:"200",content_type:"text/javascript",bytes:999}}})).toThrow();
  expect(()=>evaluateStaticAssetProbe(null as any)).toThrow();
 });
 it("backend whitelisted read-only + frontend fail-closed + index wired",async()=>{
  expect(UI_WHITELIST["membership-switch"]).toContain("static_asset_probe_check");
  expect(UI_WHITELIST["membership-switch"]).toContain("can_use");
  const b=buildCockpitBackendsBatch10(fakeEnv()) as any;
  const r=await b["membership-switch"].static_asset_probe_check({session:member});
  expect(r.probe_passed).toBe(false); expect(r.price).toBeNull();
  expect(client.renderStaticAssetProbeCheck(r)).toContain("静态资源探活");
  expect(()=>client.validateStaticAssetProbeCheck({...r,price:1})).toThrow();
  expect(()=>client.validateStaticAssetProbeCheck({...r,deployed:true})).toThrow();
  expect(()=>client.validateStaticAssetProbeCheck({...r,probe_passed:true})).toThrow();
  const html=readFileSync("public/index.html","utf8");
  expect(html).toContain("cockpit-membership-static-asset-probe-check");
  expect(html).toContain("js/static-asset-probe-check.js");
 });
});
