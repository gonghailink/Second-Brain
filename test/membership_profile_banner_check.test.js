'use strict';
const{test}=require('node:test');const assert=require('node:assert/strict');
const{validateProfileBannerPolicy,checkProfileBanner}=require('../scripts/membership_profile_banner_check.js');
function base(){return{userId:'u1',tier:'entry',imageHash:'c'.repeat(64)};}
test('ready',()=>{const r=checkProfileBanner(base());assert.equal(r.derived.custom,true);assert.equal(r.profileBannerDelivered,false);});
test('free stops',()=>{const i=base();i.tier='free';assert.equal(checkProfileBanner(i).reason,'profile_banner_requires_paid_tier');});
test('medium',()=>{const i=base();i.tier='medium';assert.equal(checkProfileBanner(i).ok,true);});
test('advanced',()=>{const i=base();i.tier='advanced';assert.equal(checkProfileBanner(i).ok,true);});
test('hash',()=>{const i=base();i.imageHash='x';assert.equal(checkProfileBanner(i).reason,'image_hash_required');});
test('impersonate',()=>{const i=base();i.impersonatesPlatform=true;assert.equal(checkProfileBanner(i).reason,'platform_impersonation_forbidden');});
test('tier',()=>{const i=base();i.tier='vip';assert.equal(checkProfileBanner(i).reason,'tier_invalid');});
test('reserved',()=>{const i=base();i.feature='matrix_social';assert.equal(checkProfileBanner(i).reason,'platform_reserved_escalate');});
test('policy',()=>{assert.equal(validateProfileBannerPolicy({freeCustomAllowed:true}).ok,false);});
test('forbidden',()=>{const i=base();i.token='<redacted>';assert.equal(checkProfileBanner(i).field,'token');});
test('missing user',()=>{const i=base();delete i.userId;assert.equal(checkProfileBanner(i).ok,false);});
test('price null',()=>{assert.equal(checkProfileBanner(base()).price,null);});
