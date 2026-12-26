'use strict';
const{test}=require('node:test');const assert=require('node:assert/strict');
const{validateBandwidthLimitPolicy,checkBandwidthLimit}=require('../scripts/membership_bandwidth_limit_check.js');
function base(){return{userId:'u1',tier:'entry',usedGb:90,requestGb:10};}
test('ready derived remaining after',()=>{const r=checkBandwidthLimit(base());assert.equal(r.decision,'bandwidth_ready_logic_only');assert.equal(r.derived.remainingAfter,0);assert.equal(r.price,null);assert.equal(r.bandwidthLimitDelivered,false);});
test('over stops',()=>{const i=base();i.requestGb=11;assert.equal(checkBandwidthLimit(i).reason,'bandwidth_limit_exceeded');});
test('free five gb',()=>{const i=base();i.tier='free';i.usedGb=4;i.requestGb=1;assert.equal(checkBandwidthLimit(i).derived.limitGb,5);});
test('advanced two tb',()=>{const i=base();i.tier='advanced';i.usedGb=0;i.requestGb=2000;assert.equal(checkBandwidthLimit(i).ok,true);});
test('medium five hundred',()=>{const i=base();i.tier='medium';i.usedGb=499;i.requestGb=2;assert.equal(checkBandwidthLimit(i).ok,false);});
test('negative used stops',()=>{const i=base();i.usedGb=-1;assert.equal(checkBandwidthLimit(i).ok,false);});
test('zero request stops',()=>{const i=base();i.requestGb=0;assert.equal(checkBandwidthLimit(i).reason,'request_must_be_positive');});
test('already over remaining floored',()=>{const i=base();i.usedGb=120;i.requestGb=1;assert.equal(checkBandwidthLimit(i).derived.remaining,0);});
test('reserved escalates',()=>{const i=base();i.feature='matrix_social';assert.equal(checkBandwidthLimit(i).reason,'platform_reserved_escalate');});
test('policy bans unlimited silent charge',()=>{assert.equal(validateBandwidthLimitPolicy({unlimitedAllowed:true}).ok,false);assert.equal(validateBandwidthLimitPolicy({silentOverageCharge:true}).ok,false);});
test('forbidden by name only',()=>{const i=base();i.cookie='x';const r=checkBandwidthLimit(i);assert.equal(r.field,'cookie');assert.equal(JSON.stringify(r).includes('"x"'),false);});
test('tier invalid stops',()=>{const i=base();i.tier='vip';assert.equal(checkBandwidthLimit(i).reason,'tier_invalid');});
