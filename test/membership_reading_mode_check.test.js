'use strict';
const{test}=require('node:test');const assert=require('node:assert/strict');
const{validateReadingModePolicy:validate,checkReadingMode:check}=require('../scripts/membership_reading_mode_check.js');
const D=d=>new Date(Date.UTC(2026,11,25)+d*24*3600*1000).toISOString();
const H='e'.repeat(64);
function base(){return {userId:'u1',tier:'medium',now:D(0),mode:'night'};}
test('ready derived',()=>{const r=check(base());assert.equal(r.decision,'reading_mode_ready_logic_only');assert.equal(r.derived.modeCount,3);assert.equal(r.readingModeDelivered,false);});
test('free night stops',()=>{const i=base();i.tier='free';assert.equal(check(i).reason,'reading_mode_not_entitled');});
test('free standard ok',()=>{const i=base();i.tier='free';i.mode='standard';assert.equal(check(i).ok,true);});
test('entry sepia ok',()=>{const i=base();i.tier='entry';i.mode='sepia';assert.equal(check(i).derived.modeCount,2);});
test('entry night stops',()=>{const i=base();i.tier='entry';assert.equal(check(i).reason,'reading_mode_not_entitled');});
test('advanced custom ok',()=>{const i=base();i.tier='advanced';i.mode='custom';assert.equal(check(i).derived.modeCount,4);});
test('unknown mode stops',()=>{const i=base();i.mode='rainbow';assert.equal(check(i).reason,'reading_mode_not_entitled');});
test('reserved escalates',()=>{const i=base();i.feature='matrix_social';assert.equal(check(i).reason,'platform_reserved_escalate');});
test('policy bans all free',()=>{assert.equal(validate({allModesFreeAllowed:true}).ok,false);assert.equal(validate({}).configIsDraft,true);});
test('forbidden by name only',()=>{const i=base();i.cookie='ZZSECRETZZ';const x=check(i);assert.equal(x.field,'cookie');assert.equal(JSON.stringify(x).includes('ZZSECRETZZ'),false);});
test('bad tier stops',()=>{const i=base();i.tier='vip';assert.equal(check(i).reason,'tier_invalid');});
test('bad now stops',()=>{const i=base();i.now='nope';assert.equal(check(i).reason,'invalid_now');});
