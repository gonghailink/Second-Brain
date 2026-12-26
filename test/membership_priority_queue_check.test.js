'use strict';
const{test}=require('node:test');const assert=require('node:assert/strict');
const{validatePriorityQueuePolicy,checkPriorityQueue}=require('../scripts/membership_priority_queue_check.js');
function base(){return{userId:'u1',tier:'medium',jobsAheadSameTier:8,jobsAheadHigherTier:3};}
test('ready derived',()=>{const r=checkPriorityQueue(base());assert.equal(r.decision,'priority_queue_ready_logic_only');assert.equal(r.derived.weight,4);assert.equal(r.derived.effectiveAhead,5);assert.equal(r.derived.estimatedWaitSeconds,150);assert.equal(r.derived.waitGuaranteed,false);assert.equal(r.price,null);assert.equal(r.sellable,0);assert.equal(r.priorityQueueDelivered,false);assert.equal(r.flipsTrueNumber,false);assert.equal(r.matrixSocial,'OFF_RESERVED');});
test('free weight floor',()=>{const i=base();i.tier='free';const r=checkPriorityQueue(i);assert.equal(r.derived.weight,1);assert.equal(r.derived.freeFloorPercent,10);});
test('advanced weight',()=>{const i=base();i.tier='advanced';assert.equal(checkPriorityQueue(i).derived.weight,8);});
test('empty queue zero wait',()=>{const i=base();i.jobsAheadSameTier=0;i.jobsAheadHigherTier=0;assert.equal(checkPriorityQueue(i).derived.estimatedWaitSeconds,0);});
test('ceil same tier',()=>{const i=base();i.jobsAheadSameTier=9;i.jobsAheadHigherTier=0;assert.equal(checkPriorityQueue(i).derived.effectiveAhead,3);});
test('negative stops',()=>{const i=base();i.jobsAheadSameTier=-1;assert.equal(checkPriorityQueue(i).reason,'jobsAheadSameTier_invalid');});
test('float stops',()=>{const i=base();i.jobsAheadHigherTier=1.5;assert.equal(checkPriorityQueue(i).reason,'jobsAheadHigherTier_invalid');});
test('entry weight',()=>{const i=base();i.tier='entry';assert.equal(checkPriorityQueue(i).derived.weight,2);});
test('tier invalid',()=>{const i=base();i.tier='vip';assert.equal(checkPriorityQueue(i).reason,'tier_invalid');});
test('reserved escalates',()=>{const i=base();i.feature='matrix_social';assert.equal(checkPriorityQueue(i).reason,'platform_reserved_escalate');});
test('policy bans',()=>{assert.equal(validatePriorityQueuePolicy({freeStarvationAllowed:true}).ok,false);assert.equal(validatePriorityQueuePolicy({guaranteedWaitAllowed:true}).ok,false);assert.equal(validatePriorityQueuePolicy({freeFloorPercent:0}).ok,false);assert.equal(validatePriorityQueuePolicy({}).configIsDraft,true);});
test('forbidden by name only',()=>{const i=base();i.secret='x';const r=checkPriorityQueue(i);assert.equal(r.field,'secret');assert.equal(JSON.stringify(r).includes('"x"'),false);});
