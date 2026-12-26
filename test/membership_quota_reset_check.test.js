'use strict';
const{test}=require('node:test');const assert=require('node:assert/strict');
const{validateQuotaResetPolicy,checkQuotaReset}=require('../scripts/membership_quota_reset_check.js');
const D=d=>new Date(Date.UTC(2026,11,25)+d*24*3600*1000).toISOString();
function base(){return{userId:'u1',tier:'entry',now:D(0),cycleEndsAt:D(-1),quota:1000,used:600};}
test('ready derived carryover capped',()=>{const r=checkQuotaReset(base());assert.equal(r.decision,'quota_reset_ready_logic_only');assert.equal(r.derived.unused,400);assert.equal(r.derived.carryover,200);assert.equal(r.derived.forfeited,200);assert.equal(r.derived.newQuota,1200);assert.equal(r.price,null);assert.equal(r.sellable,0);assert.equal(r.quotaResetDelivered,false);assert.equal(r.flipsTrueNumber,false);assert.equal(r.matrixSocial,'OFF_RESERVED');});
test('not due stops',()=>{const i=base();i.cycleEndsAt=D(1);assert.equal(checkQuotaReset(i).reason,'quota_cycle_not_due');});
test('used over quota stops',()=>{const i=base();i.used=1001;assert.equal(checkQuotaReset(i).reason,'used_out_of_range');});
test('full use zero carryover',()=>{const i=base();i.used=1000;const r=checkQuotaReset(i);assert.equal(r.derived.carryover,0);assert.equal(r.derived.newQuota,1000);});
test('free tier resets too',()=>{const i=base();i.tier='free';assert.equal(checkQuotaReset(i).ok,true);});
test('quota invalid stops',()=>{const i=base();i.quota=0;assert.equal(checkQuotaReset(i).reason,'quota_must_be_positive_integer');});
test('custom carryover cap',()=>{const i=base();i.policy={carryoverCapPercent:50};assert.equal(checkQuotaReset(i).derived.carryover,400);});
test('reserved escalates',()=>{const i=base();i.feature='matrix_social';assert.equal(checkQuotaReset(i).reason,'platform_reserved_escalate');});
test('policy bans early and unlimited',()=>{assert.equal(validateQuotaResetPolicy({resetEarlyAllowed:true}).ok,false);assert.equal(validateQuotaResetPolicy({unlimitedCarryoverAllowed:true}).ok,false);assert.equal(validateQuotaResetPolicy({carryoverCapPercent:101}).ok,false);assert.equal(validateQuotaResetPolicy({}).configIsDraft,true);});
test('forbidden by name only',()=>{const i=base();i.secret='x';const r=checkQuotaReset(i);assert.equal(r.field,'secret');assert.equal(JSON.stringify(r).includes('"x"'),false);});
test('missing cycle end stops',()=>{const i=base();delete i.cycleEndsAt;assert.equal(checkQuotaReset(i).reason,'cycle_end_required');});
test('next cycle derived',()=>{assert.equal(checkQuotaReset(base()).derived.nextCycleEndsAt,D(30));});
