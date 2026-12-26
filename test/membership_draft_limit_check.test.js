'use strict';
const{test}=require('node:test');const assert=require('node:assert/strict');
const{validateDraftLimitPolicy:validate,checkDraftLimit:check}=require('../scripts/membership_draft_limit_check.js');
const D=d=>new Date(Date.UTC(2026,11,25)+d*24*3600*1000).toISOString();
const H='e'.repeat(64);
function base(){return {userId:'u1',tier:'medium',now:D(0),usedCount:150,addCount:10};}
test('ready derived',()=>{const r=check(base());assert.equal(r.decision,'draft_create_ready_logic_only');assert.equal(r.derived.remainingAfter,40);assert.equal(r.dataRetained,true);assert.equal(r.draftLimitDelivered,false);});
test('exceed stops',()=>{const i=base();i.addCount=51;assert.equal(check(i).reason,'draft_limit_exceeded');assert.equal(check(i).derived.remaining,50);});
test('exact fill ok',()=>{const i=base();i.addCount=50;assert.equal(check(i).derived.remainingAfter,0);});
test('free limit',()=>{const i=base();i.tier='free';i.usedCount=4;i.addCount=1;assert.equal(check(i).derived.limit,5);});
test('zero add stops',()=>{const i=base();i.addCount=0;assert.equal(check(i).reason,'add_count_invalid');});
test('negative used stops',()=>{const i=base();i.usedCount=-1;assert.equal(check(i).reason,'used_count_invalid');});
test('custom limits',()=>{const i=base();i.policy={limits:[1,2,999,4]};assert.equal(check(i).derived.limit,999);});
test('reserved escalates',()=>{const i=base();i.feature='matrix_social';assert.equal(check(i).reason,'platform_reserved_escalate');});
test('policy bans unlimited',()=>{assert.equal(validate({unlimitedDraftsAllowed:true}).ok,false);assert.equal(validate({}).configIsDraft,true);});
test('forbidden by name only',()=>{const i=base();i.password='ZZSECRETZZ';const x=check(i);assert.equal(x.field,'password');assert.equal(JSON.stringify(x).includes('ZZSECRETZZ'),false);});
test('advanced limit',()=>{const i=base();i.tier='advanced';i.usedCount=0;i.addCount=1;assert.equal(check(i).derived.limit,1000);});
test('bool count stops',()=>{const i=base();i.addCount=true;assert.equal(check(i).reason,'add_count_invalid');});
