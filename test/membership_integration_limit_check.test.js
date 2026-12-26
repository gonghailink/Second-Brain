'use strict';
const{test}=require('node:test');const assert=require('node:assert/strict');
const{validateIntegrationPolicy,checkIntegrationLimit}=require('../scripts/membership_integration_limit_check.js');
function base(){return{userId:'u1',tier:'medium',provider:'notion',activeProviders:['github','rss']};}
test('ready derived',()=>{const r=checkIntegrationLimit(base());assert.equal(r.decision,'integration_ready_logic_only');assert.equal(r.derived.remainingAfter,0);assert.equal(r.price,null);assert.equal(r.sellable,0);assert.equal(r.integrationDelivered,false);assert.equal(r.flipsTrueNumber,false);assert.equal(r.matrixSocial,'OFF_RESERVED');});
test('free stops cap0',()=>{const i=base();i.tier='free';i.activeProviders=[];assert.equal(checkIntegrationLimit(i).reason,'integration_count_over_tier_cap');});
test('unlisted stops',()=>{const i=base();i.provider='wechat';assert.equal(checkIntegrationLimit(i).reason,'provider_not_whitelisted');});
test('already active stops',()=>{const i=base();i.provider='github';assert.equal(checkIntegrationLimit(i).reason,'integration_already_active');});
test('over cap stops',()=>{const i=base();i.activeProviders=['github','rss','slack'];assert.equal(checkIntegrationLimit(i).reason,'integration_count_over_tier_cap');});
test('entry one ok',()=>{const i=base();i.tier='entry';i.activeProviders=[];assert.equal(checkIntegrationLimit(i).ok,true);});
test('duplicate active deduped derived',()=>{const i=base();i.activeProviders=['github','github'];assert.equal(checkIntegrationLimit(i).derived.activeCount,1);});
test('bad active stops',()=>{const i=base();i.activeProviders=['unknown_x'];assert.equal(checkIntegrationLimit(i).reason,'provider_not_whitelisted');});
test('tier invalid',()=>{const i=base();i.tier='vip';assert.equal(checkIntegrationLimit(i).reason,'tier_invalid');});
test('reserved escalates',()=>{const i=base();i.feature='matrix_social';assert.equal(checkIntegrationLimit(i).reason,'platform_reserved_escalate');});
test('policy bans',()=>{assert.equal(validateIntegrationPolicy({unlistedProviderAllowed:true}).ok,false);assert.equal(validateIntegrationPolicy({maxIntegrationsCap:0}).ok,false);assert.equal(validateIntegrationPolicy({}).configIsDraft,true);});
test('forbidden by name only',()=>{const i=base();i.secret='x';const r=checkIntegrationLimit(i);assert.equal(r.field,'secret');assert.equal(JSON.stringify(r).includes('"x"'),false);});
