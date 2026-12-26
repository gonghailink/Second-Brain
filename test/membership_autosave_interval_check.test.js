'use strict';
const{test}=require('node:test');const assert=require('node:assert/strict');
const{validateAutosaveIntervalPolicy:validate,checkAutosaveInterval:check}=require('../scripts/membership_autosave_interval_check.js');
const D=d=>new Date(Date.UTC(2026,11,25)+d*24*3600*1000).toISOString();
const H='e'.repeat(64);
function base(){return {userId:'u1',tier:'medium',now:D(0),intervalSec:60};}
test('ready derived',()=>{const r=check(base());assert.equal(r.decision,'autosave_interval_ready_logic_only');assert.equal(r.derived.savesPerHour,60);assert.equal(r.autosaveIntervalDelivered,false);});
test('too short stops',()=>{const i=base();i.intervalSec=59;assert.equal(check(i).reason,'autosave_interval_too_short');assert.equal(check(i).derived.minIntervalSec,60);});
test('longer ok derived',()=>{const i=base();i.intervalSec=120;assert.equal(check(i).derived.savesPerHour,30);});
test('free min',()=>{const i=base();i.tier='free';i.intervalSec=300;assert.equal(check(i).derived.minIntervalSec,300);});
test('zero stops',()=>{const i=base();i.intervalSec=0;assert.equal(check(i).reason,'interval_invalid');});
test('float stops',()=>{const i=base();i.intervalSec=60.5;assert.equal(check(i).reason,'interval_invalid');});
test('custom limits',()=>{const i=base();i.policy={limits:[1,2,30,4]};i.intervalSec=30;assert.equal(check(i).derived.minIntervalSec,30);});
test('reserved escalates',()=>{const i=base();i.feature='matrix_social';assert.equal(check(i).reason,'platform_reserved_escalate');});
test('policy bans zero',()=>{assert.equal(validate({zeroIntervalAllowed:true}).ok,false);assert.equal(validate({}).configIsDraft,true);});
test('forbidden by name only',()=>{const i=base();i.token='ZZSECRETZZ';const x=check(i);assert.equal(x.field,'token');assert.equal(JSON.stringify(x).includes('ZZSECRETZZ'),false);});
test('advanced min',()=>{const i=base();i.tier='advanced';i.intervalSec=10;assert.equal(check(i).derived.savesPerHour,360);});
test('bool stops',()=>{const i=base();i.intervalSec=true;assert.equal(check(i).reason,'interval_invalid');});
