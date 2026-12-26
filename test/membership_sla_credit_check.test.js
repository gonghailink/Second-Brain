'use strict';
const{test}=require('node:test');const assert=require('node:assert/strict');

const{validateSlaCreditPolicy,checkSlaCredit}=require('../scripts/membership_sla_credit_check.js');
const D=d=>new Date(Date.UTC(2026,11,25)+d*24*3600*1000).toISOString();
function base(){return{userId:'u1',tier:'medium',now:D(0),periodMinutes:43200,downtimeMinutes:432,periodEndsAt:D(-1)};}
test('ready derived credit 10',()=>{const r=checkSlaCredit(base());assert.equal(r.decision,'sla_credit_ready_logic_only');assert.equal(r.derived.uptimePercent,99);assert.equal(r.derived.creditPercent,10);assert.equal(r.derived.cashPayout,false);assert.equal(r.price,null);assert.equal(r.slaCreditDelivered,false);assert.equal(r.matrixSocial,'OFF_RESERVED');});
test('sla met no credit',()=>{const i=base();i.downtimeMinutes=10;const r=checkSlaCredit(i);assert.equal(r.decision,'sla_met_no_credit');assert.equal(r.derived.creditPercent,0);});
test('free tier stops',()=>{const i=base();i.tier='free';assert.equal(checkSlaCredit(i).reason,'sla_credit_paid_tier_only');});
test('claim expired stops',()=>{const i=base();i.periodEndsAt=D(-40);assert.equal(checkSlaCredit(i).reason,'claim_window_expired');});
test('downtime over period stops',()=>{const i=base();i.downtimeMinutes=99999;assert.equal(checkSlaCredit(i).reason,'downtime_out_of_range');});
test('severe outage credit 50',()=>{const i=base();i.downtimeMinutes=5000;assert.equal(checkSlaCredit(i).derived.creditPercent,50);});
test('reserved escalates',()=>{const i=base();i.feature='matrix_social';assert.equal(checkSlaCredit(i).reason,'platform_reserved_escalate');});
test('policy bans cash unlimited window',()=>{assert.equal(validateSlaCreditPolicy({cashPayoutAllowed:true}).ok,false);assert.equal(validateSlaCreditPolicy({claimWindowUnlimited:true}).ok,false);assert.equal(validateSlaCreditPolicy({targetUptimePercent:10}).ok,false);assert.equal(validateSlaCreditPolicy({}).configIsDraft,true);});
test('forbidden by name only',()=>{const i=base();i.secret='x';const r=checkSlaCredit(i);assert.equal(r.field,'secret');assert.equal(JSON.stringify(r).includes('"x"'),false);});
test('period end required',()=>{const i=base();delete i.periodEndsAt;assert.equal(checkSlaCredit(i).reason,'period_end_required');});
test('mid outage credit 25',()=>{const i=base();i.downtimeMinutes=1000;assert.equal(checkSlaCredit(i).derived.creditPercent,25);});
test('custom claim window',()=>{const i=base();i.periodEndsAt=D(-40);i.policy={claimWindowDays:60};assert.equal(checkSlaCredit(i).ok,true);});
