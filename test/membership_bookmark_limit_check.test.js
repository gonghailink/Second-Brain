'use strict';
const{test}=require('node:test');const assert=require('node:assert/strict');
const{validateBookmarkLimitPolicy:validate,checkBookmarkLimit:check}=require('../scripts/membership_bookmark_limit_check.js');
const D=d=>new Date(Date.UTC(2026,11,25)+d*24*3600*1000).toISOString();
const H='e'.repeat(64);
function base(){return {userId:'u1',tier:'medium',now:D(0),usedCount:4000,addCount:500};}
test('ready derived',()=>{const i=base();const r=check(i);assert.equal(r.decision,'bookmark_add_ready_logic_only');assert.equal(r.derived.remainingAfter,500);assert.equal(r.derived.usageRate,90);assert.equal(r.price,null);assert.equal(r.bookmarkLimitDelivered,false);assert.equal(r.matrixSocial,'OFF_RESERVED');});
test('exceed stops',()=>{const i=base();const r=check(i);i.addCount=1001;assert.equal(check(i).reason,'bookmark_limit_exceeded');assert.equal(check(i).derived.remaining,1000);});
test('exact fill ok',()=>{const i=base();const r=check(i);i.addCount=1000;assert.equal(check(i).derived.remainingAfter,0);});
test('free limit derived',()=>{const i=base();const r=check(i);i.tier='free';i.usedCount=90;i.addCount=10;assert.equal(check(i).derived.limit,100);});
test('zero add stops',()=>{const i=base();const r=check(i);i.addCount=0;assert.equal(check(i).reason,'add_count_invalid');});
test('negative used stops',()=>{const i=base();const r=check(i);i.usedCount=-1;assert.equal(check(i).reason,'used_count_invalid');});
test('custom limits',()=>{const i=base();const r=check(i);i.policy={limits:[1,2,10000,4]};assert.equal(check(i).derived.limit,10000);});
test('reserved escalates',()=>{const i=base();const r=check(i);i.feature='matrix_social';assert.equal(check(i).reason,'platform_reserved_escalate');});
test('policy bans unlimited',()=>{const i=base();const r=check(i);assert.equal(validate({unlimitedBookmarksAllowed:true}).ok,false);assert.equal(validate({limits:[1]}).ok,false);assert.equal(validate({}).configIsDraft,true);});
test('forbidden by name only',()=>{const i=base();const r=check(i);i.secret='ZZSECRETZZ';const x=check(i);assert.equal(x.field,'secret');assert.equal(JSON.stringify(x).includes('ZZSECRETZZ'),false);});
test('advanced limit',()=>{const i=base();const r=check(i);i.tier='advanced';i.usedCount=0;i.addCount=1;assert.equal(check(i).derived.limit,20000);});
test('bool count stops',()=>{const i=base();const r=check(i);i.usedCount=true;assert.equal(check(i).reason,'used_count_invalid');});
