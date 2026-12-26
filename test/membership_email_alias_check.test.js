'use strict';
const{test}=require('node:test');const assert=require('node:assert/strict');
const{validateEmailAliasPolicy,checkEmailAlias}=require('../scripts/membership_email_alias_check.js');
function base(){return{userId:'u1',tier:'entry',current:2,aliasHash:'d'.repeat(64)};}
test('ready',()=>{const r=checkEmailAlias(base());assert.equal(r.derived.remaining,1);assert.equal(r.emailAliasDelivered,false);});
test('at limit',()=>{const i=base();i.current=3;assert.equal(checkEmailAlias(i).reason,'email_alias_limit_reached');});
test('free none',()=>{const i=base();i.tier='free';i.current=0;assert.equal(checkEmailAlias(i).ok,false);});
test('medium',()=>{const i=base();i.tier='medium';i.current=9;assert.equal(checkEmailAlias(i).derived.remaining,1);});
test('advanced',()=>{const i=base();i.tier='advanced';i.current=0;assert.equal(checkEmailAlias(i).derived.limit,50);});
test('hash',()=>{const i=base();i.aliasHash='a@b.c';assert.equal(checkEmailAlias(i).reason,'alias_hash_required');});
test('negative',()=>{const i=base();i.current=-1;assert.equal(checkEmailAlias(i).ok,false);});
test('tier',()=>{const i=base();i.tier='vip';assert.equal(checkEmailAlias(i).ok,false);});
test('reserved',()=>{const i=base();i.feature='matrix_social';assert.equal(checkEmailAlias(i).reason,'platform_reserved_escalate');});
test('policy',()=>{assert.equal(validateEmailAliasPolicy({unlimitedAllowed:true}).ok,false);});
test('forbidden',()=>{const i=base();i.secret='<redacted>';assert.equal(checkEmailAlias(i).field,'secret');});
test('missing user',()=>{const i=base();delete i.userId;assert.equal(checkEmailAlias(i).ok,false);});
