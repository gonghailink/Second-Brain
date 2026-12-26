'use strict';
const{test}=require('node:test');const assert=require('node:assert/strict');
const{validateReadingListPolicy,checkReadingList}=require('../scripts/membership_reading_list_check.js');
function base(){return{userId:'u1',tier:'free',current:49,urlHash:'b'.repeat(64)};}
test('ready',()=>{const r=checkReadingList(base());assert.equal(r.derived.remaining,1);assert.equal(r.readingListDelivered,false);});
test('at limit',()=>{const i=base();i.current=50;assert.equal(checkReadingList(i).reason,'reading_list_limit_reached');});
test('entry',()=>{const i=base();i.tier='entry';i.current=0;assert.equal(checkReadingList(i).derived.limit,500);});
test('medium',()=>{const i=base();i.tier='medium';i.current=4999;assert.equal(checkReadingList(i).derived.remaining,1);});
test('advanced',()=>{const i=base();i.tier='advanced';i.current=0;assert.equal(checkReadingList(i).derived.limit,50000);});
test('hash',()=>{const i=base();i.urlHash='https://x';assert.equal(checkReadingList(i).reason,'url_hash_required');});
test('float',()=>{const i=base();i.current=1.5;assert.equal(checkReadingList(i).ok,false);});
test('tier',()=>{const i=base();i.tier='vip';assert.equal(checkReadingList(i).ok,false);});
test('reserved',()=>{const i=base();i.feature='matrix_social';assert.equal(checkReadingList(i).reason,'platform_reserved_escalate');});
test('policy',()=>{assert.equal(validateReadingListPolicy({unlimitedAllowed:true}).ok,false);});
test('forbidden',()=>{const i=base();i.cookie='<redacted>';assert.equal(checkReadingList(i).field,'cookie');});
test('missing user',()=>{const i=base();delete i.userId;assert.equal(checkReadingList(i).ok,false);});
