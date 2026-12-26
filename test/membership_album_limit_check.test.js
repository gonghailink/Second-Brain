'use strict';
const{test}=require('node:test');const assert=require('node:assert/strict');
const{validateAlbumLimitPolicy,checkAlbumLimit}=require('../scripts/membership_album_limit_check.js');
function base(){return{userId:'u1',tier:'entry',usedAlbums:1};}
test('ready derived remaining',()=>{const r=checkAlbumLimit(base());assert.equal(r.derived.quota,30);assert.equal(r.derived.remaining,30-1);assert.equal(r.albumLimitDelivered,false);});
test('free quota',()=>{const i=base();i.tier='free';i.usedAlbums=0;assert.equal(checkAlbumLimit(i).derived.quota,3);});
test('medium quota',()=>{const i=base();i.tier='medium';i.usedAlbums=0;assert.equal(checkAlbumLimit(i).derived.quota,300);});
test('advanced quota',()=>{const i=base();i.tier='advanced';i.usedAlbums=0;assert.equal(checkAlbumLimit(i).derived.quota,3000);});
test('at limit',()=>{const i=base();i.usedAlbums=30;const r=checkAlbumLimit(i);assert.equal(r.ok,true);assert.equal(r.derived.atLimit,true);});
test('over quota stops',()=>{const i=base();i.usedAlbums=30+1;const r=checkAlbumLimit(i);assert.equal(r.reason,'quota_exceeded');assert.equal(r.derived.overBy,1);});
test('negative stops',()=>{const i=base();i.usedAlbums=-1;assert.equal(checkAlbumLimit(i).reason,'used_count_invalid');});
test('float stops',()=>{const i=base();i.usedAlbums=1.5;assert.equal(checkAlbumLimit(i).ok,false);});
test('tier invalid',()=>{const i=base();i.tier='vip';assert.equal(checkAlbumLimit(i).ok,false);});
test('reserved escalates',()=>{const i=base();i.feature='matrix_social';assert.equal(checkAlbumLimit(i).reason,'platform_reserved_escalate');});
test('policy draft not promise',()=>{assert.equal(validateAlbumLimitPolicy({quotaIsPromise:true}).ok,false);});
test('forbidden field',()=>{const i=base();i.secret='x';assert.equal(checkAlbumLimit(i).field,'secret');});
