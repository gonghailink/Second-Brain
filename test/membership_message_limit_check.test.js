'use strict';
const{test}=require('node:test');const assert=require('node:assert/strict');

const{validateMessageLimitPolicy,checkMessageLimit}=require('../scripts/membership_message_limit_check.js');
const D=d=>new Date(Date.UTC(2026,11,25)+d*24*3600*1000).toISOString();
function base(){return{userId:'u1',tier:'entry',now:D(0),sentToday:99,charCount:500};}
test('ready derived usage',()=>{const r=checkMessageLimit(base());assert.equal(r.decision,'message_limit_ready_logic_only');assert.equal(r.derived.usageRate,50);assert.equal(r.derived.remainingAfter,100);assert.equal(r.price,null);assert.equal(r.messageLimitDelivered,false);assert.equal(r.matrixSocial,'OFF_RESERVED');});
test('cap reached stops',()=>{const i=base();i.sentToday=200;assert.equal(checkMessageLimit(i).reason,'message_daily_cap_reached');});
test('too long stops',()=>{const i=base();i.charCount=2001;assert.equal(checkMessageLimit(i).reason,'message_too_long_for_tier');});
test('spam gate stops',()=>{const i=base();i.spamFlagged=true;assert.equal(checkMessageLimit(i).reason,'message_spam_gate_blocked');});
test('free cap derived',()=>{const i=base();i.tier='free';i.sentToday=0;i.charCount=100;assert.equal(checkMessageLimit(i).derived.cap,20);});
test('invalid tier stops',()=>{const i=base();i.tier='gold';assert.equal(checkMessageLimit(i).reason,'tier_invalid');});
test('zero chars stops',()=>{const i=base();i.charCount=0;assert.equal(checkMessageLimit(i).reason,'char_count_invalid');});
test('custom caps',()=>{const i=base();i.policy={dailyCaps:[1,100,3,4]};assert.equal(checkMessageLimit(i).derived.cap,100);});
test('reserved escalates',()=>{const i=base();i.feature='matrix_social';assert.equal(checkMessageLimit(i).reason,'platform_reserved_escalate');});
test('policy bans spam exempt',()=>{assert.equal(validateMessageLimitPolicy({spamExemptAllowed:true}).ok,false);assert.equal(validateMessageLimitPolicy({dailyCaps:[1]}).ok,false);assert.equal(validateMessageLimitPolicy({}).configIsDraft,true);});
test('forbidden by name only',()=>{const i=base();i.secret='x';const r=checkMessageLimit(i);assert.equal(r.field,'secret');assert.equal(JSON.stringify(r).includes('"x"'),false);});
test('advanced max chars',()=>{const i=base();i.tier='advanced';assert.equal(checkMessageLimit(i).derived.maxChars,10000);});
