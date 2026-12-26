'use strict';
const{test}=require('node:test');const assert=require('node:assert/strict');
const{validateImageGenerationPolicy,checkImageGeneration}=require('../scripts/membership_image_generation_check.js');
function base(){return{userId:'u1',tier:'entry',used:199,request:1,megapixels:4};}
test('ready derived remaining',()=>{const r=checkImageGeneration(base());assert.equal(r.decision,'image_generation_ready_logic_only');assert.equal(r.derived.remainingAfter,0);assert.equal(r.imageGenerationDelivered,false);});
test('over count stops',()=>{const i=base();i.request=2;assert.equal(checkImageGeneration(i).reason,'image_generation_exceeded');});
test('over resolution stops',()=>{const i=base();i.megapixels=5;assert.equal(checkImageGeneration(i).reason,'resolution_over_tier');});
test('free ten one mp',()=>{const i=base();i.tier='free';i.used=9;i.megapixels=1;assert.equal(checkImageGeneration(i).derived.limit,10);});
test('advanced five thousand 24mp',()=>{const i=base();i.tier='advanced';i.used=0;i.request=5000;i.megapixels=24;assert.equal(checkImageGeneration(i).ok,true);});
test('medium thousand 12mp',()=>{const i=base();i.tier='medium';i.megapixels=12;assert.equal(checkImageGeneration(i).derived.maxMp,12);});
test('zero request stops',()=>{const i=base();i.request=0;assert.equal(checkImageGeneration(i).ok,false);});
test('zero mp stops',()=>{const i=base();i.megapixels=0;assert.equal(checkImageGeneration(i).reason,'megapixels_must_be_positive');});
test('reserved escalates',()=>{const i=base();i.feature='matrix_social';assert.equal(checkImageGeneration(i).reason,'platform_reserved_escalate');});
test('policy bans unlimited free unwatermark',()=>{assert.equal(validateImageGenerationPolicy({unlimitedAllowed:true}).ok,false);assert.equal(validateImageGenerationPolicy({watermarkRemovalForFree:true}).ok,false);});
test('forbidden by name only',()=>{const i=base();i.apiKey='x';const r=checkImageGeneration(i);assert.equal(r.field,'apiKey');assert.equal(JSON.stringify(r).includes('"x"'),false);});
test('tier invalid stops',()=>{const i=base();i.tier='vip';assert.equal(checkImageGeneration(i).reason,'tier_invalid');});
