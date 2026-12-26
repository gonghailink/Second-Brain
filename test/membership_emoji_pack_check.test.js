'use strict';
const{test}=require('node:test');const assert=require('node:assert/strict');
const{validateEmojiPackPolicy,checkEmojiPack}=require('../scripts/membership_emoji_pack_check.js');
function base(){return{userId:'u1',tier:'entry',current:19,imageHash:'a'.repeat(64)};}
test('ready',()=>{const r=checkEmojiPack(base());assert.equal(r.decision,'emoji_pack_add_ready_logic_only');assert.equal(r.derived.remaining,1);assert.equal(r.price,null);assert.equal(r.emojiPackDelivered,false);});
test('at limit',()=>{const i=base();i.current=20;assert.equal(checkEmojiPack(i).reason,'emoji_pack_limit_reached');});
test('free none',()=>{const i=base();i.tier='free';i.current=0;assert.equal(checkEmojiPack(i).ok,false);});
test('advanced',()=>{const i=base();i.tier='advanced';i.current=499;assert.equal(checkEmojiPack(i).derived.remaining,1);});
test('medium',()=>{const i=base();i.tier='medium';i.current=0;assert.equal(checkEmojiPack(i).derived.limit,100);});
test('hash required',()=>{const i=base();i.imageHash='x';assert.equal(checkEmojiPack(i).reason,'image_hash_required');});
test('negative',()=>{const i=base();i.current=-1;assert.equal(checkEmojiPack(i).ok,false);});
test('tier invalid',()=>{const i=base();i.tier='vip';assert.equal(checkEmojiPack(i).reason,'tier_invalid');});
test('reserved',()=>{const i=base();i.feature='matrix_social';assert.equal(checkEmojiPack(i).reason,'platform_reserved_escalate');});
test('policy',()=>{assert.equal(validateEmojiPackPolicy({unlimitedAllowed:true}).ok,false);assert.equal(validateEmojiPackPolicy({}).configIsDraft,true);});
test('forbidden',()=>{const i=base();i.secret='<redacted>';const r=checkEmojiPack(i);assert.equal(r.field,'secret');assert.equal(JSON.stringify(r).includes('"x"'),false);});
test('missing user',()=>{const i=base();delete i.userId;assert.equal(checkEmojiPack(i).reason,'user_id_required');});
