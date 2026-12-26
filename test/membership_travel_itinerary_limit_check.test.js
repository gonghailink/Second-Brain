'use strict';
const{test}=require('node:test');const assert=require('node:assert/strict');
const{validateTravelItineraryLimitPolicy,checkTravelItineraryLimit}=require('../scripts/membership_travel_itinerary_limit_check.js');
function base(){return{userId:'u1',tier:'entry',usedItineraries:1};}
test('ready derived remaining',()=>{const r=checkTravelItineraryLimit(base());assert.equal(r.derived.quota,20);assert.equal(r.derived.remaining,20-1);assert.equal(r.travelItineraryLimitDelivered,false);});
test('free quota',()=>{const i=base();i.tier='free';i.usedItineraries=0;assert.equal(checkTravelItineraryLimit(i).derived.quota,2);});
test('medium quota',()=>{const i=base();i.tier='medium';i.usedItineraries=0;assert.equal(checkTravelItineraryLimit(i).derived.quota,100);});
test('advanced quota',()=>{const i=base();i.tier='advanced';i.usedItineraries=0;assert.equal(checkTravelItineraryLimit(i).derived.quota,500);});
test('at limit',()=>{const i=base();i.usedItineraries=20;const r=checkTravelItineraryLimit(i);assert.equal(r.ok,true);assert.equal(r.derived.atLimit,true);});
test('over quota stops',()=>{const i=base();i.usedItineraries=20+1;const r=checkTravelItineraryLimit(i);assert.equal(r.reason,'quota_exceeded');assert.equal(r.derived.overBy,1);});
test('negative stops',()=>{const i=base();i.usedItineraries=-1;assert.equal(checkTravelItineraryLimit(i).reason,'used_count_invalid');});
test('float stops',()=>{const i=base();i.usedItineraries=1.5;assert.equal(checkTravelItineraryLimit(i).ok,false);});
test('tier invalid',()=>{const i=base();i.tier='vip';assert.equal(checkTravelItineraryLimit(i).ok,false);});
test('reserved escalates',()=>{const i=base();i.feature='matrix_social';assert.equal(checkTravelItineraryLimit(i).reason,'platform_reserved_escalate');});
test('policy draft not promise',()=>{assert.equal(validateTravelItineraryLimitPolicy({quotaIsPromise:true}).ok,false);});
test('forbidden field',()=>{const i=base();i.secret='x';assert.equal(checkTravelItineraryLimit(i).field,'secret');});
