'use strict';
const{test}=require('node:test');const assert=require('node:assert/strict');
const{validateComputeQuotaPolicy,checkComputeQuota}=require('../scripts/membership_compute_quota_check.js');
const D=d=>new Date(Date.UTC(2026,11,25)+d*24*3600*1000).toISOString();
function base(){return{userId:'u1',tier:'entry',usedUnits:100,requestUnits:50,resetAt:D(30)};}
test('ok derived',()=>{const r=checkComputeQuota(base());assert.equal(r.decision,'compute_quota_ok_logic_only');assert.equal(r.derived.quotaUnits,1000);assert.equal(r.derived.remainingUnits,900);assert.equal(r.derived.usagePercent,10);assert.equal(r.price,null);assert.equal(r.computeQuotaDelivered,false);assert.equal(r.matrixSocial,'OFF_RESERVED');});
test('warning at threshold',()=>{const i=base();i.usedUnits=800;assert.equal(checkComputeQuota(i).decision,'compute_quota_warning_logic_only');});
test('exceeded named',()=>{const i=base();i.usedUnits=980;i.requestUnits=50;assert.equal(checkComputeQuota(i).decision,'compute_quota_exceeded_logic_only');});
test('essential never blocked',()=>{const i=base();i.usedUnits=9999;i.essential=true;assert.equal(checkComputeQuota(i).decision,'compute_essential_allowed_logic_only');});
test('free quota draft',()=>{const i=base();i.tier='free';i.usedUnits=0;i.requestUnits=10;assert.equal(checkComputeQuota(i).derived.quotaUnits,100);});
test('advanced quota draft',()=>{const i=base();i.tier='advanced';assert.equal(checkComputeQuota(i).derived.quotaUnits,20000);});
test('used invalid',()=>{const i=base();i.usedUnits=-1;assert.equal(checkComputeQuota(i).reason,'used_units_invalid');});
test('request invalid',()=>{const i=base();i.requestUnits=0;assert.equal(checkComputeQuota(i).reason,'request_units_invalid');});
test('reserved escalates',()=>{const i=base();i.feature='matrix_social';assert.equal(checkComputeQuota(i).reason,'platform_reserved_escalate');});
test('policy monotonic quotas',()=>{assert.equal(validateComputeQuotaPolicy({quotas:{entry:1}}).ok,false);assert.equal(validateComputeQuotaPolicy({essentialBlockedWhenOver:true}).ok,false);assert.equal(validateComputeQuotaPolicy({warnPercent:100}).ok,false);assert.equal(validateComputeQuotaPolicy({}).configIsDraft,true);});
test('forbidden by name only',()=>{const i=base();i.apiKey='x';const r=checkComputeQuota(i);assert.equal(r.field,'apiKey');assert.equal(JSON.stringify(r).includes('"x"'),false);});
test('exact quota allowed',()=>{const i=base();i.usedUnits=950;i.requestUnits=50;assert.notEqual(checkComputeQuota(i).decision,'compute_quota_exceeded_logic_only');});
