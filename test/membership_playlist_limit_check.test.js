'use strict';
const{test}=require('node:test');const assert=require('node:assert/strict');
const{validatePlaylistLimitPolicy,checkPlaylistLimit}=require('../scripts/membership_playlist_limit_check.js');
function base(){return{userId:'u1',tier:'entry',usedPlaylists:1};}
test('ready derived remaining',()=>{const r=checkPlaylistLimit(base());assert.equal(r.derived.quota,50);assert.equal(r.derived.remaining,50-1);assert.equal(r.playlistLimitDelivered,false);});
test('free quota',()=>{const i=base();i.tier='free';i.usedPlaylists=0;assert.equal(checkPlaylistLimit(i).derived.quota,5);});
test('medium quota',()=>{const i=base();i.tier='medium';i.usedPlaylists=0;assert.equal(checkPlaylistLimit(i).derived.quota,500);});
test('advanced quota',()=>{const i=base();i.tier='advanced';i.usedPlaylists=0;assert.equal(checkPlaylistLimit(i).derived.quota,5000);});
test('at limit',()=>{const i=base();i.usedPlaylists=50;const r=checkPlaylistLimit(i);assert.equal(r.ok,true);assert.equal(r.derived.atLimit,true);});
test('over quota stops',()=>{const i=base();i.usedPlaylists=50+1;const r=checkPlaylistLimit(i);assert.equal(r.reason,'quota_exceeded');assert.equal(r.derived.overBy,1);});
test('negative stops',()=>{const i=base();i.usedPlaylists=-1;assert.equal(checkPlaylistLimit(i).reason,'used_count_invalid');});
test('float stops',()=>{const i=base();i.usedPlaylists=1.5;assert.equal(checkPlaylistLimit(i).ok,false);});
test('tier invalid',()=>{const i=base();i.tier='vip';assert.equal(checkPlaylistLimit(i).ok,false);});
test('reserved escalates',()=>{const i=base();i.feature='matrix_social';assert.equal(checkPlaylistLimit(i).reason,'platform_reserved_escalate');});
test('policy draft not promise',()=>{assert.equal(validatePlaylistLimitPolicy({quotaIsPromise:true}).ok,false);});
test('forbidden field',()=>{const i=base();i.secret='x';assert.equal(checkPlaylistLimit(i).field,'secret');});
