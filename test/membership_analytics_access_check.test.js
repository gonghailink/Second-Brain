'use strict';
const{test}=require('node:test');const assert=require('node:assert/strict');
const{validateAnalyticsPolicy,checkAnalyticsAccess}=require('../scripts/membership_analytics_access_check.js');
function base(){return{userId:'u1',tier:'medium',level:'advanced'};}
test('ready derived',()=>{const r=checkAnalyticsAccess(base());assert.equal(r.decision,'analytics_ready_logic_only');assert.equal(r.derived.retentionDays,90);assert.equal(r.price,null);assert.equal(r.sellable,0);assert.equal(r.analyticsDelivered,false);assert.equal(r.flipsTrueNumber,false);assert.equal(r.matrixSocial,'OFF_RESERVED');});
test('free basic ok',()=>{const i=base();i.tier='free';i.level='basic';assert.equal(checkAnalyticsAccess(i).derived.retentionDays,7);});
test('free deep stops',()=>{const i=base();i.tier='free';i.level='deep';assert.equal(checkAnalyticsAccess(i).reason,'analytics_level_over_tier');});
test('bawei never public',()=>{const i=base();i.tier='advanced';i.level='bawei';assert.equal(checkAnalyticsAccess(i).reason,'bawei_never_public');});
test('bad level stops',()=>{const i=base();i.level='god';assert.equal(checkAnalyticsAccess(i).reason,'analytics_level_invalid');});
test('entry standard ok',()=>{const i=base();i.tier='entry';i.level='standard';assert.equal(checkAnalyticsAccess(i).ok,true);});
test('medium deep stops',()=>{const i=base();i.level='deep';assert.equal(checkAnalyticsAccess(i).reason,'analytics_level_over_tier');});
test('advanced deep ok',()=>{const i=base();i.tier='advanced';i.level='deep';assert.equal(checkAnalyticsAccess(i).derived.retentionDays,365);});
test('tier invalid',()=>{const i=base();i.tier='vip';assert.equal(checkAnalyticsAccess(i).reason,'tier_invalid');});
test('reserved escalates',()=>{const i=base();i.feature='matrix_social';assert.equal(checkAnalyticsAccess(i).reason,'platform_reserved_escalate');});
test('policy bans',()=>{assert.equal(validateAnalyticsPolicy({baweiPublicAllowed:true}).ok,false);assert.equal(validateAnalyticsPolicy({maxRetentionDays:0}).ok,false);assert.equal(validateAnalyticsPolicy({}).configIsDraft,true);});
test('forbidden by name only',()=>{const i=base();i.secret='x';const r=checkAnalyticsAccess(i);assert.equal(r.field,'secret');assert.equal(JSON.stringify(r).includes('"x"'),false);});
