'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');

const {validateStorageQuotaPolicy,checkStorageQuota}=require('../scripts/membership_storage_quota_check.js');
function base(){return{userId:'u1',tier:'entry',usedMBx100:10000};}
test('within quota logic only',()=>{const r=checkStorageQuota(base());
 assert.equal(r.decision,'within_quota_logic_only');assert.equal(r.derived.quotaMB,300);
 assert.equal(r.price,null);assert.equal(r.storageQuotaDelivered,false);});
test('warning at 80 pct',()=>{const i=base();i.usedMBx100=24000;
 assert.equal(checkStorageQuota(i).decision,'quota_warning_logic_only');});
test('over quota readonly data retained',()=>{const i=base();i.usedMBx100=30000;
 const r=checkStorageQuota(i);assert.equal(r.decision,'over_quota_readonly_logic_only');
 assert.equal(r.derived.uploadAllowed,false);assert.equal(r.dataRetained,true);});
test('free quota 4mb',()=>{const i=base();i.tier='free';i.usedMBx100=100;
 assert.equal(checkStorageQuota(i).derived.quotaMB,4);});
test('advanced quota 10240mb',()=>{const i=base();i.tier='advanced';
 assert.equal(checkStorageQuota(i).derived.quotaMB,10240);});
test('used pct derived',()=>{const i=base();i.usedMBx100=15000;
 assert.equal(checkStorageQuota(i).derived.usedPct,50);});
test('unknown tier stops',()=>{const i=base();i.tier='vip';
 assert.equal(checkStorageQuota(i).reason,'unknown_tier');});
test('negative used stops',()=>{const i=base();i.usedMBx100=-1;
 assert.equal(checkStorageQuota(i).reason,'used_must_be_nonnegative_integer_centi_mb');});
test('reserved feature escalates',()=>{const i=base();i.feature='matrix_social';
 assert.equal(checkStorageQuota(i).reason,'platform_reserved_escalate');});
test('policy bans deleting over quota',()=>{
 assert.equal(validateStorageQuotaPolicy({overQuotaDeletesData:true}).ok,false);
 assert.equal(validateStorageQuotaPolicy({warnPct:10}).ok,false);
 assert.equal(validateStorageQuotaPolicy({}).configIsDraft,true);});
test('forbidden field by name only',()=>{const i=base();i.token='x';
 const r=checkStorageQuota(i);assert.equal(r.field,'token');
 assert.equal(JSON.stringify(r).includes('"x"'),false);});
test('configurable warn line',()=>{const i=base();i.usedMBx100=18000;i.policy={warnPct:50};
 assert.equal(checkStorageQuota(i).decision,'quota_warning_logic_only');});
