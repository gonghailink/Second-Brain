'use strict';
const{test}=require('node:test');const assert=require('node:assert/strict');
const{validatePodcastEpisodeLimitPolicy,checkPodcastEpisodeLimit}=require('../scripts/membership_podcast_episode_limit_check.js');
function base(){return{userId:'u1',tier:'entry',usedEpisodes:1};}
test('ready derived remaining',()=>{const r=checkPodcastEpisodeLimit(base());assert.equal(r.derived.quota,10);assert.equal(r.derived.remaining,10-1);assert.equal(r.podcastEpisodeLimitDelivered,false);});
test('free quota',()=>{const i=base();i.tier='free';i.usedEpisodes=0;assert.equal(checkPodcastEpisodeLimit(i).derived.quota,0);});
test('medium quota',()=>{const i=base();i.tier='medium';i.usedEpisodes=0;assert.equal(checkPodcastEpisodeLimit(i).derived.quota,100);});
test('advanced quota',()=>{const i=base();i.tier='advanced';i.usedEpisodes=0;assert.equal(checkPodcastEpisodeLimit(i).derived.quota,1000);});
test('at limit',()=>{const i=base();i.usedEpisodes=10;const r=checkPodcastEpisodeLimit(i);assert.equal(r.ok,true);assert.equal(r.derived.atLimit,true);});
test('over quota stops',()=>{const i=base();i.usedEpisodes=10+1;const r=checkPodcastEpisodeLimit(i);assert.equal(r.reason,'quota_exceeded');assert.equal(r.derived.overBy,1);});
test('negative stops',()=>{const i=base();i.usedEpisodes=-1;assert.equal(checkPodcastEpisodeLimit(i).reason,'used_count_invalid');});
test('float stops',()=>{const i=base();i.usedEpisodes=1.5;assert.equal(checkPodcastEpisodeLimit(i).ok,false);});
test('tier invalid',()=>{const i=base();i.tier='vip';assert.equal(checkPodcastEpisodeLimit(i).ok,false);});
test('reserved escalates',()=>{const i=base();i.feature='matrix_social';assert.equal(checkPodcastEpisodeLimit(i).reason,'platform_reserved_escalate');});
test('policy draft not promise',()=>{assert.equal(validatePodcastEpisodeLimitPolicy({quotaIsPromise:true}).ok,false);});
test('forbidden field',()=>{const i=base();i.secret='x';assert.equal(checkPodcastEpisodeLimit(i).field,'secret');});
