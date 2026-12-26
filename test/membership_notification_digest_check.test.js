'use strict';
const{test}=require('node:test');const assert=require('node:assert/strict');
const{validateNotificationDigestPolicy,checkNotificationDigest}=require('../scripts/membership_notification_digest_check.js');
function base(){return{userId:'u1',tier:'free',frequency:'daily'};}
test('ready',()=>{const r=checkNotificationDigest(base());assert.equal(r.derived.allowedCount,1);assert.equal(r.notificationDigestDelivered,false);});
test('free realtime stops',()=>{const i=base();i.frequency='realtime';assert.equal(checkNotificationDigest(i).reason,'digest_frequency_not_in_tier');});
test('entry twice',()=>{const i=base();i.tier='entry';i.frequency='twice_daily';assert.equal(checkNotificationDigest(i).ok,true);});
test('medium hourly',()=>{const i=base();i.tier='medium';i.frequency='hourly';assert.equal(checkNotificationDigest(i).derived.allowedCount,3);});
test('advanced realtime',()=>{const i=base();i.tier='advanced';i.frequency='realtime';assert.equal(checkNotificationDigest(i).ok,true);});
test('entry hourly stops',()=>{const i=base();i.tier='entry';i.frequency='hourly';assert.equal(checkNotificationDigest(i).ok,false);});
test('unknown',()=>{const i=base();i.frequency='weekly';assert.equal(checkNotificationDigest(i).ok,false);});
test('tier',()=>{const i=base();i.tier='vip';assert.equal(checkNotificationDigest(i).ok,false);});
test('reserved',()=>{const i=base();i.feature='matrix_social';assert.equal(checkNotificationDigest(i).reason,'platform_reserved_escalate');});
test('policy',()=>{assert.equal(validateNotificationDigestPolicy({realtimeFree:true}).ok,false);});
test('forbidden',()=>{const i=base();i.token='<redacted>';assert.equal(checkNotificationDigest(i).field,'token');});
test('missing user',()=>{const i=base();delete i.userId;assert.equal(checkNotificationDigest(i).ok,false);});
