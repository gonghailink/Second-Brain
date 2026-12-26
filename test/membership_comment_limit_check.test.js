'use strict';
const{test}=require('node:test');const assert=require('node:assert/strict');
const{validateCommentLimitPolicy,checkCommentLimit}=require('../scripts/membership_comment_limit_check.js');
function base(){return{userId:'u1',tier:'free',todayCount:19};}
test('ready',()=>{const r=checkCommentLimit(base());assert.equal(r.derived.remaining,1);assert.equal(r.commentLimitDelivered,false);});
test('at limit',()=>{const i=base();i.todayCount=20;assert.equal(checkCommentLimit(i).reason,'comment_daily_limit_reached');});
test('entry',()=>{const i=base();i.tier='entry';i.todayCount=99;assert.equal(checkCommentLimit(i).derived.remaining,1);});
test('medium',()=>{const i=base();i.tier='medium';i.todayCount=0;assert.equal(checkCommentLimit(i).derived.limit,500);});
test('advanced',()=>{const i=base();i.tier='advanced';i.todayCount=1999;assert.equal(checkCommentLimit(i).derived.afterPost,2000);});
test('negative',()=>{const i=base();i.todayCount=-1;assert.equal(checkCommentLimit(i).ok,false);});
test('float',()=>{const i=base();i.todayCount=2.5;assert.equal(checkCommentLimit(i).ok,false);});
test('tier',()=>{const i=base();i.tier='vip';assert.equal(checkCommentLimit(i).ok,false);});
test('reserved',()=>{const i=base();i.feature='matrix_social';assert.equal(checkCommentLimit(i).reason,'platform_reserved_escalate');});
test('policy',()=>{assert.equal(validateCommentLimitPolicy({unlimitedAllowed:true}).ok,false);});
test('forbidden',()=>{const i=base();i.secret='<redacted>';assert.equal(checkCommentLimit(i).field,'secret');});
test('missing user',()=>{const i=base();delete i.userId;assert.equal(checkCommentLimit(i).ok,false);});
