'use strict';
const{test}=require('node:test');const assert=require('node:assert/strict');
const{validateAutomationPolicy,checkAutomationLimit}=require('../scripts/membership_automation_limit_check.js');
function base(){return{userId:'u1',tier:'medium',trigger:'schedule',enabledRules:4,runsToday:50};}
test('ready derived',()=>{const r=checkAutomationLimit(base());assert.equal(r.decision,'automation_ready_logic_only');assert.equal(r.derived.remainingRules,5);assert.equal(r.derived.remainingRuns,150);assert.equal(r.price,null);assert.equal(r.sellable,0);assert.equal(r.automationDelivered,false);assert.equal(r.flipsTrueNumber,false);assert.equal(r.matrixSocial,'OFF_RESERVED');});
test('free stops',()=>{const i=base();i.tier='free';i.enabledRules=0;i.runsToday=0;assert.equal(checkAutomationLimit(i).reason,'rule_count_over_tier_cap');});
test('bad trigger stops',()=>{const i=base();i.trigger='mind_read';assert.equal(checkAutomationLimit(i).reason,'trigger_not_whitelisted');});
test('irreversible no confirm stops',()=>{const i=base();i.irreversible=true;assert.equal(checkAutomationLimit(i).reason,'irreversible_action_requires_confirm');});
test('irreversible with confirm ok',()=>{const i=base();i.irreversible=true;i.confirmRequired=true;assert.equal(checkAutomationLimit(i).ok,true);});
test('over rules stops',()=>{const i=base();i.enabledRules=10;assert.equal(checkAutomationLimit(i).reason,'rule_count_over_tier_cap');});
test('over runs stops',()=>{const i=base();i.runsToday=200;assert.equal(checkAutomationLimit(i).reason,'daily_runs_over_tier_cap');});
test('negative stops',()=>{const i=base();i.enabledRules=-1;assert.equal(checkAutomationLimit(i).reason,'enabled_rules_invalid');});
test('tier invalid',()=>{const i=base();i.tier='vip';assert.equal(checkAutomationLimit(i).reason,'tier_invalid');});
test('reserved escalates',()=>{const i=base();i.feature='matrix_social';assert.equal(checkAutomationLimit(i).reason,'platform_reserved_escalate');});
test('policy bans',()=>{assert.equal(validateAutomationPolicy({irreversibleWithoutConfirmAllowed:true}).ok,false);assert.equal(validateAutomationPolicy({maxRulesCap:0}).ok,false);assert.equal(validateAutomationPolicy({}).configIsDraft,true);});
test('forbidden by name only',()=>{const i=base();i.token='x';const r=checkAutomationLimit(i);assert.equal(r.field,'token');assert.equal(JSON.stringify(r).includes('"x"'),false);});
