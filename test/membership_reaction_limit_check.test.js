'use strict';
const{test}=require('node:test');const assert=require('node:assert/strict');
const{validateReactionLimitPolicy,checkReactionLimit}=require('../scripts/membership_reaction_limit_check.js');
function base(){return{userId:'u1',tier:'entry',usedReactions:1};}
test('ready derived remaining',()=>{const r=checkReactionLimit(base());assert.equal(r.derived.quota,1000);assert.equal(r.derived.remaining,1000-1);assert.equal(r.reactionLimitDelivered,false);});
test('free quota',()=>{const i=base();i.tier='free';i.usedReactions=0;assert.equal(checkReactionLimit(i).derived.quota,100);});
test('medium quota',()=>{const i=base();i.tier='medium';i.usedReactions=0;assert.equal(checkReactionLimit(i).derived.quota,10000);});
test('advanced quota',()=>{const i=base();i.tier='advanced';i.usedReactions=0;assert.equal(checkReactionLimit(i).derived.quota,100000);});
test('at limit',()=>{const i=base();i.usedReactions=1000;const r=checkReactionLimit(i);assert.equal(r.ok,true);assert.equal(r.derived.atLimit,true);});
test('over quota stops',()=>{const i=base();i.usedReactions=1000+1;const r=checkReactionLimit(i);assert.equal(r.reason,'quota_exceeded');assert.equal(r.derived.overBy,1);});
test('negative stops',()=>{const i=base();i.usedReactions=-1;assert.equal(checkReactionLimit(i).reason,'used_count_invalid');});
test('float stops',()=>{const i=base();i.usedReactions=1.5;assert.equal(checkReactionLimit(i).ok,false);});
test('tier invalid',()=>{const i=base();i.tier='vip';assert.equal(checkReactionLimit(i).ok,false);});
test('reserved escalates',()=>{const i=base();i.feature='matrix_social';assert.equal(checkReactionLimit(i).reason,'platform_reserved_escalate');});
test('policy draft not promise',()=>{assert.equal(validateReactionLimitPolicy({quotaIsPromise:true}).ok,false);});
test('forbidden field',()=>{const i=base();i.secret='x';assert.equal(checkReactionLimit(i).field,'secret');});
