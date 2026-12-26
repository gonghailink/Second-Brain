'use strict';
const{test}=require('node:test');const assert=require('node:assert/strict');
const{validateAttachmentLimitPolicy:validate,checkAttachmentLimit:check}=require('../scripts/membership_attachment_limit_check.js');
const D=d=>new Date(Date.UTC(2026,11,25)+d*24*3600*1000).toISOString();
const H='e'.repeat(64);
function base(){return {userId:'u1',tier:'medium',now:D(0),usedCount:400,addCount:50,fileSizeMB:80};}
test('ready derived',()=>{const r=check(base());assert.equal(r.decision,'attachment_add_ready_logic_only');assert.equal(r.derived.remainingAfter,50);assert.equal(r.derived.maxSizeMB,100);assert.equal(r.price,null);assert.equal(r.attachmentLimitDelivered,false);});
test('exceed stops',()=>{const i=base();i.addCount=101;assert.equal(check(i).reason,'attachment_limit_exceeded');assert.equal(check(i).derived.remaining,100);});
test('size exceed stops',()=>{const i=base();i.fileSizeMB=101;assert.equal(check(i).reason,'attachment_size_exceeded');});
test('free limits',()=>{const i=base();i.tier='free';i.usedCount=9;i.addCount=1;i.fileSizeMB=5;assert.equal(check(i).derived.limit,10);});
test('zero add stops',()=>{const i=base();i.addCount=0;assert.equal(check(i).reason,'add_count_invalid');});
test('negative used stops',()=>{const i=base();i.usedCount=-1;assert.equal(check(i).reason,'used_count_invalid');});
test('custom limits',()=>{const i=base();i.policy={limits:[1,2,10000,4]};assert.equal(check(i).derived.limit,10000);});
test('reserved escalates',()=>{const i=base();i.feature='matrix_social';assert.equal(check(i).reason,'platform_reserved_escalate');});
test('policy bans unlimited',()=>{assert.equal(validate({unlimitedAttachmentsAllowed:true}).ok,false);assert.equal(validate({limits:[1]}).ok,false);assert.equal(validate({}).configIsDraft,true);});
test('forbidden by name only',()=>{const i=base();i.secret='ZZSECRETZZ';const x=check(i);assert.equal(x.field,'secret');assert.equal(JSON.stringify(x).includes('ZZSECRETZZ'),false);});
test('advanced size',()=>{const i=base();i.tier='advanced';i.usedCount=0;i.addCount=1;i.fileSizeMB=500;assert.equal(check(i).derived.maxSizeMB,500);});
test('bool count stops',()=>{const i=base();i.usedCount=true;assert.equal(check(i).reason,'used_count_invalid');});
