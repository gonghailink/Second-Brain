'use strict';
const{test}=require('node:test');const assert=require('node:assert/strict');
const{validateWishlistItemLimitPolicy,checkWishlistItemLimit}=require('../scripts/membership_wishlist_item_limit_check.js');
function base(){return{userId:'u1',tier:'entry',usedWishlistItems:1};}
test('ready derived remaining',()=>{const r=checkWishlistItemLimit(base());assert.equal(r.derived.quota,200);assert.equal(r.derived.remaining,200-1);assert.equal(r.wishlistItemLimitDelivered,false);});
test('free quota',()=>{const i=base();i.tier='free';i.usedWishlistItems=0;assert.equal(checkWishlistItemLimit(i).derived.quota,20);});
test('medium quota',()=>{const i=base();i.tier='medium';i.usedWishlistItems=0;assert.equal(checkWishlistItemLimit(i).derived.quota,2000);});
test('advanced quota',()=>{const i=base();i.tier='advanced';i.usedWishlistItems=0;assert.equal(checkWishlistItemLimit(i).derived.quota,20000);});
test('at limit',()=>{const i=base();i.usedWishlistItems=200;const r=checkWishlistItemLimit(i);assert.equal(r.ok,true);assert.equal(r.derived.atLimit,true);});
test('over quota stops',()=>{const i=base();i.usedWishlistItems=200+1;const r=checkWishlistItemLimit(i);assert.equal(r.reason,'quota_exceeded');assert.equal(r.derived.overBy,1);});
test('negative stops',()=>{const i=base();i.usedWishlistItems=-1;assert.equal(checkWishlistItemLimit(i).reason,'used_count_invalid');});
test('float stops',()=>{const i=base();i.usedWishlistItems=1.5;assert.equal(checkWishlistItemLimit(i).ok,false);});
test('tier invalid',()=>{const i=base();i.tier='vip';assert.equal(checkWishlistItemLimit(i).ok,false);});
test('reserved escalates',()=>{const i=base();i.feature='matrix_social';assert.equal(checkWishlistItemLimit(i).reason,'platform_reserved_escalate');});
test('policy draft not promise',()=>{assert.equal(validateWishlistItemLimitPolicy({quotaIsPromise:true}).ok,false);});
test('forbidden field',()=>{const i=base();i.secret='x';assert.equal(checkWishlistItemLimit(i).field,'secret');});
