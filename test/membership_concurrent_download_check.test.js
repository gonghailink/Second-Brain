'use strict';
const{test}=require('node:test');const assert=require('node:assert/strict');
const{validateConcurrentDownloadPolicy:validate,checkConcurrentDownload:check}=require('../scripts/membership_concurrent_download_check.js');
const D=d=>new Date(Date.UTC(2026,11,25)+d*24*3600*1000).toISOString();
const H='e'.repeat(64);
function base(){return {userId:'u1',tier:'medium',now:D(0),activeCount:3,addCount:1};}
test('ready derived',()=>{const r=check(base());assert.equal(r.decision,'download_start_ready_logic_only');assert.equal(r.derived.remainingAfter,1);assert.equal(r.concurrentDownloadDelivered,false);});
test('exceed stops',()=>{const i=base();i.addCount=3;assert.equal(check(i).reason,'concurrent_download_exceeded');assert.equal(check(i).derived.remaining,2);});
test('exact fill ok',()=>{const i=base();i.addCount=2;assert.equal(check(i).derived.remainingAfter,0);});
test('free limit',()=>{const i=base();i.tier='free';i.activeCount=0;i.addCount=1;assert.equal(check(i).derived.limit,1);});
test('zero add stops',()=>{const i=base();i.addCount=0;assert.equal(check(i).reason,'add_count_invalid');});
test('negative active stops',()=>{const i=base();i.activeCount=-1;assert.equal(check(i).reason,'used_count_invalid');});
test('custom limits',()=>{const i=base();i.policy={limits:[1,2,9,4]};assert.equal(check(i).derived.limit,9);});
test('reserved escalates',()=>{const i=base();i.feature='matrix_social';assert.equal(check(i).reason,'platform_reserved_escalate');});
test('policy bans unlimited',()=>{assert.equal(validate({unlimitedConcurrencyAllowed:true}).ok,false);assert.equal(validate({}).configIsDraft,true);});
test('forbidden by name only',()=>{const i=base();i.cookie='ZZSECRETZZ';const x=check(i);assert.equal(x.field,'cookie');assert.equal(JSON.stringify(x).includes('ZZSECRETZZ'),false);});
test('advanced limit',()=>{const i=base();i.tier='advanced';i.activeCount=9;i.addCount=1;assert.equal(check(i).derived.limit,10);});
test('bool stops',()=>{const i=base();i.activeCount=true;assert.equal(check(i).reason,'used_count_invalid');});
