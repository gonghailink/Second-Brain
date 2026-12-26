'use strict';
const{test}=require('node:test');const assert=require('node:assert/strict');
const{validateModelAccessPolicy,checkModelAccess}=require('../scripts/membership_model_access_check.js');
function base(){return{userId:'u1',tier:'medium',model:'advanced'};}
test('ready derived',()=>{const r=checkModelAccess(base());assert.equal(r.decision,'model_access_ready_logic_only');assert.equal(r.derived.contextTokens,128000);assert.equal(r.derived.countsPlatformQuota,true);assert.equal(r.price,null);assert.equal(r.sellable,0);assert.equal(r.modelAccessDelivered,false);assert.equal(r.flipsTrueNumber,false);assert.equal(r.matrixSocial,'OFF_RESERVED');});
test('free basic ok',()=>{const i=base();i.tier='free';i.model='basic';assert.equal(checkModelAccess(i).derived.contextTokens,8000);});
test('free frontier stops',()=>{const i=base();i.tier='free';i.model='frontier';assert.equal(checkModelAccess(i).reason,'model_over_tier');});
test('byo key bypass quota',()=>{const i=base();i.tier='free';i.model='frontier';i.byoKey=true;const r=checkModelAccess(i);assert.equal(r.decision,'model_access_byo_key_logic_only');assert.equal(r.derived.countsPlatformQuota,false);});
test('bad model stops',()=>{const i=base();i.model='god';assert.equal(checkModelAccess(i).reason,'model_not_whitelisted');});
test('entry standard ok',()=>{const i=base();i.tier='entry';i.model='standard';assert.equal(checkModelAccess(i).ok,true);});
test('medium frontier stops',()=>{const i=base();i.model='frontier';assert.equal(checkModelAccess(i).reason,'model_over_tier');});
test('advanced frontier ok',()=>{const i=base();i.tier='advanced';i.model='frontier';assert.equal(checkModelAccess(i).derived.contextTokens,256000);});
test('tier invalid',()=>{const i=base();i.tier='vip';assert.equal(checkModelAccess(i).reason,'tier_invalid');});
test('reserved escalates',()=>{const i=base();i.feature='matrix_social';assert.equal(checkModelAccess(i).reason,'platform_reserved_escalate');});
test('policy bans',()=>{assert.equal(validateModelAccessPolicy({frontierOnFreeAllowed:true}).ok,false);assert.equal(validateModelAccessPolicy({byoKeyCountsQuotaAllowed:true}).ok,false);assert.equal(validateModelAccessPolicy({maxContextTokens:0}).ok,false);assert.equal(validateModelAccessPolicy({}).configIsDraft,true);});
test('forbidden by name only',()=>{const i=base();i.apiKey='x';const r=checkModelAccess(i);assert.equal(r.field,'apiKey');assert.equal(JSON.stringify(r).includes('"x"'),false);});
