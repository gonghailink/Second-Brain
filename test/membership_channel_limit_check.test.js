'use strict';
const{test}=require('node:test');const assert=require('node:assert/strict');
const{validateChannelLimitPolicy,checkChannelLimit}=require('../scripts/membership_channel_limit_check.js');
function base(){return{userId:'u1',tier:'entry',usedChannels:1};}
test('ready derived remaining',()=>{const r=checkChannelLimit(base());assert.equal(r.derived.quota,20);assert.equal(r.derived.remaining,20-1);assert.equal(r.channelLimitDelivered,false);});
test('free quota',()=>{const i=base();i.tier='free';i.usedChannels=0;assert.equal(checkChannelLimit(i).derived.quota,3);});
test('medium quota',()=>{const i=base();i.tier='medium';i.usedChannels=0;assert.equal(checkChannelLimit(i).derived.quota,100);});
test('advanced quota',()=>{const i=base();i.tier='advanced';i.usedChannels=0;assert.equal(checkChannelLimit(i).derived.quota,500);});
test('at limit',()=>{const i=base();i.usedChannels=20;const r=checkChannelLimit(i);assert.equal(r.ok,true);assert.equal(r.derived.atLimit,true);});
test('over quota stops',()=>{const i=base();i.usedChannels=20+1;const r=checkChannelLimit(i);assert.equal(r.reason,'quota_exceeded');assert.equal(r.derived.overBy,1);});
test('negative stops',()=>{const i=base();i.usedChannels=-1;assert.equal(checkChannelLimit(i).reason,'used_count_invalid');});
test('float stops',()=>{const i=base();i.usedChannels=1.5;assert.equal(checkChannelLimit(i).ok,false);});
test('tier invalid',()=>{const i=base();i.tier='vip';assert.equal(checkChannelLimit(i).ok,false);});
test('reserved escalates',()=>{const i=base();i.feature='matrix_social';assert.equal(checkChannelLimit(i).reason,'platform_reserved_escalate');});
test('policy draft not promise',()=>{assert.equal(validateChannelLimitPolicy({quotaIsPromise:true}).ok,false);});
test('forbidden field',()=>{const i=base();i.secret='x';assert.equal(checkChannelLimit(i).field,'secret');});
