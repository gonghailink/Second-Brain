'use strict';
const{test}=require('node:test');const assert=require('node:assert/strict');
const{validateStickerPackPolicy:validate,checkStickerPack:check}=require('../scripts/membership_sticker_pack_check.js');
const D=d=>new Date(Date.UTC(2026,11,25)+d*24*3600*1000).toISOString();
const H='e'.repeat(64);
function base(){return {userId:'u1',tier:'medium',now:D(0),usedCount:80,addCount:10,packHash:H};}
test('ready derived',()=>{const r=check(base());assert.equal(r.decision,'sticker_pack_add_ready_logic_only');assert.equal(r.derived.remainingAfter,10);assert.equal(r.stickerPackDelivered,false);});
test('exceed stops',()=>{const i=base();i.addCount=21;assert.equal(check(i).reason,'sticker_pack_limit_exceeded');});
test('free not entitled',()=>{const i=base();i.tier='free';i.usedCount=0;i.addCount=1;assert.equal(check(i).reason,'tier_not_entitled');});
test('entry limit',()=>{const i=base();i.tier='entry';i.usedCount=19;i.addCount=1;assert.equal(check(i).derived.limit,20);});
test('bad hash stops',()=>{const i=base();i.packHash='abc';assert.equal(check(i).reason,'pack_hash_required');});
test('zero add stops',()=>{const i=base();i.addCount=0;assert.equal(check(i).reason,'add_count_invalid');});
test('custom limits',()=>{const i=base();i.policy={limits:[5,2,999,4]};assert.equal(check(i).derived.limit,999);});
test('reserved escalates',()=>{const i=base();i.feature='matrix_social';assert.equal(check(i).reason,'platform_reserved_escalate');});
test('policy bans unlimited',()=>{assert.equal(validate({unlimitedStickerPacksAllowed:true}).ok,false);assert.equal(validate({}).configIsDraft,true);});
test('forbidden by name only',()=>{const i=base();i.secret='ZZSECRETZZ';const x=check(i);assert.equal(x.field,'secret');assert.equal(JSON.stringify(x).includes('ZZSECRETZZ'),false);});
test('advanced limit',()=>{const i=base();i.tier='advanced';i.usedCount=499;i.addCount=1;assert.equal(check(i).derived.limit,500);});
test('bool stops',()=>{const i=base();i.usedCount=true;assert.equal(check(i).reason,'used_count_invalid');});
