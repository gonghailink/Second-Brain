'use strict';
const{test}=require('node:test');const assert=require('node:assert/strict');

const{validateWatermarkPolicy,checkWatermark}=require('../scripts/membership_watermark_check.js');
const H='a'.repeat(64);
function base(){return{userId:'u1',tier:'entry',custom:true,watermarkText:'my studio mark',contentHash:H,opacity:30};}
test('ready derived visible',()=>{const r=checkWatermark(base());assert.equal(r.decision,'watermark_ready_logic_only');assert.equal(r.derived.visible,true);assert.equal(r.derived.contentHashPrefix,'aaaaaaaa');assert.equal(r.price,null);assert.equal(r.watermarkDelivered,false);assert.equal(r.matrixSocial,'OFF_RESERVED');});
test('free custom stops',()=>{const i=base();i.tier='free';assert.equal(checkWatermark(i).reason,'custom_watermark_entry_tier_required');});
test('free default ok',()=>{const i=base();i.tier='free';i.custom=false;assert.equal(checkWatermark(i).ok,true);});
test('impersonation stops',()=>{const i=base();i.watermarkText='Nexus Prime official';assert.equal(checkWatermark(i).reason,'watermark_no_impersonation');});
test('opacity low stops',()=>{const i=base();i.opacity=5;assert.equal(checkWatermark(i).reason,'opacity_out_of_range');});
test('opacity high stops',()=>{const i=base();i.opacity=80;assert.equal(checkWatermark(i).reason,'opacity_out_of_range');});
test('bad hash stops',()=>{const i=base();i.contentHash='xyz';assert.equal(checkWatermark(i).reason,'content_hash_required');});
test('reserved escalates',()=>{const i=base();i.feature='matrix_social';assert.equal(checkWatermark(i).reason,'platform_reserved_escalate');});
test('policy bans impersonation invisible',()=>{assert.equal(validateWatermarkPolicy({impersonationAllowed:true}).ok,false);assert.equal(validateWatermarkPolicy({invisibleTrackingAllowed:true}).ok,false);assert.equal(validateWatermarkPolicy({minOpacity:60,maxOpacity:50}).ok,false);assert.equal(validateWatermarkPolicy({}).configIsDraft,true);});
test('forbidden by name only',()=>{const i=base();i.secret='x';const r=checkWatermark(i);assert.equal(r.field,'secret');assert.equal(JSON.stringify(r).includes('"x"'),false);});
test('text required',()=>{const i=base();i.watermarkText='todo';assert.equal(checkWatermark(i).reason,'watermark_text_required');});
test('custom opacity range',()=>{const i=base();i.opacity=60;i.policy={maxOpacity:80};assert.equal(checkWatermark(i).ok,true);});
