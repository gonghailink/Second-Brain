'use strict';
const{test}=require('node:test');const assert=require('node:assert/strict');
const{validateCostAlertPolicy,checkCostAlert}=require('../scripts/membership_cost_alert_check.js');
const D=d=>new Date(Date.UTC(2026,11,25)+d*24*3600*1000).toISOString();
function base(){return{userId:'u1',tier:'entry',now:D(0),budgetCents:10000,spentCents:8500};}
test('send derived',()=>{const r=checkCostAlert(base());assert.equal(r.decision,'cost_alert_send_logic_only');assert.equal(r.derived.usedPercent,85);assert.equal(r.derived.shouldSend,true);assert.equal(r.price,null);assert.equal(r.costAlertDelivered,false);});
test('below threshold hold',()=>{const i=base();i.spentCents=5000;const r=checkCostAlert(i);assert.equal(r.decision,'cost_alert_hold_logic_only');assert.equal(r.derived.triggered,false);});
test('cooldown hold',()=>{const i=base();i.lastAlertAt=D(0);const r=checkCostAlert(i);assert.equal(r.derived.cooledDown,false);assert.equal(r.derived.shouldSend,false);});
test('cooldown passed send',()=>{const i=base();i.lastAlertAt=D(-2);assert.equal(checkCostAlert(i).derived.shouldSend,true);});
test('free no alert',()=>{const i=base();i.tier='free';assert.equal(checkCostAlert(i).decision,'free_no_cost_alert_logic_only');});
test('budget invalid stops',()=>{const i=base();i.budgetCents=0;assert.equal(checkCostAlert(i).reason,'budget_cents_must_be_positive_integer');});
test('exact threshold triggers',()=>{const i=base();i.spentCents=8000;assert.equal(checkCostAlert(i).derived.triggered,true);});
test('reserved escalates',()=>{const i=base();i.feature='matrix_social';assert.equal(checkCostAlert(i).reason,'platform_reserved_escalate');});
test('policy bans silence',()=>{assert.equal(validateCostAlertPolicy({essentialMaySilence:true}).ok,false);assert.equal(validateCostAlertPolicy({noCooldownAllowed:true}).ok,false);assert.equal(validateCostAlertPolicy({cooldownHours:0}).ok,false);assert.equal(validateCostAlertPolicy({}).configIsDraft,true);});
test('forbidden by name only',()=>{const i=base();i.secret='x';const r=checkCostAlert(i);assert.equal(r.field,'secret');assert.equal(JSON.stringify(r).includes('"x"'),false);});
test('last alert invalid stops',()=>{const i=base();i.lastAlertAt='bad';assert.equal(checkCostAlert(i).reason,'last_alert_at_invalid');});
test('spent invalid stops',()=>{const i=base();i.spentCents=-5;assert.equal(checkCostAlert(i).reason,'spent_cents_invalid');});
