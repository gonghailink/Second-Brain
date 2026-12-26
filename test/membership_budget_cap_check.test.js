'use strict';
const{test}=require('node:test');const assert=require('node:assert/strict');
const{validateBudgetCapPolicy,checkBudgetCap}=require('../scripts/membership_budget_cap_check.js');
function base(){return{userId:'u1',tier:'entry',capCents:10000,spentCents:5000,requestCents:1000};}
test('within derived',()=>{const r=checkBudgetCap(base());assert.equal(r.decision,'budget_within_cap_logic_only');assert.equal(r.derived.remainingCents,5000);assert.equal(r.derived.usedPercent,50);assert.equal(r.derived.warn,false);assert.equal(r.price,null);assert.equal(r.budgetCapDelivered,false);});
test('warn derived',()=>{const i=base();i.spentCents=8500;i.requestCents=100;assert.equal(checkBudgetCap(i).derived.warn,true);});
test('over cap stops',()=>{const i=base();i.requestCents=5001;assert.equal(checkBudgetCap(i).reason,'budget_cap_exceeded');});
test('essential allowed over',()=>{const i=base();i.requestCents=9000;i.essential=true;assert.equal(checkBudgetCap(i).decision,'essential_allowed_over_cap_logic_only');});
test('free zero',()=>{const i=base();i.tier='free';const r=checkBudgetCap(i);assert.equal(r.decision,'free_budget_zero_logic_only');assert.equal(r.derived.capCents,0);});
test('cap invalid stops',()=>{const i=base();i.capCents=0;assert.equal(checkBudgetCap(i).reason,'cap_cents_must_be_positive_integer');});
test('exact remaining ok',()=>{const i=base();i.requestCents=5000;assert.equal(checkBudgetCap(i).ok,true);});
test('reserved escalates',()=>{const i=base();i.feature='matrix_social';assert.equal(checkBudgetCap(i).reason,'platform_reserved_escalate');});
test('policy bans blocking essential',()=>{assert.equal(validateBudgetCapPolicy({essentialMayBlock:true}).ok,false);assert.equal(validateBudgetCapPolicy({overCapChargeAllowed:true}).ok,false);assert.equal(validateBudgetCapPolicy({warnPercent:0}).ok,false);assert.equal(validateBudgetCapPolicy({}).configIsDraft,true);});
test('forbidden by name only',()=>{const i=base();i.cardNumber='x';const r=checkBudgetCap(i);assert.equal(r.field,'cardNumber');assert.equal(JSON.stringify(r).includes('"x"'),false);});
test('spent invalid stops',()=>{const i=base();i.spentCents=-1;assert.equal(checkBudgetCap(i).reason,'spent_cents_invalid');});
test('request invalid stops',()=>{const i=base();i.requestCents=0;assert.equal(checkBudgetCap(i).reason,'request_cents_must_be_positive_integer');});
