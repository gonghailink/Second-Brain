'use strict';
const{test}=require('node:test');const assert=require('node:assert/strict');

const{validateWebhookLimitPolicy,checkWebhookLimit}=require('../scripts/membership_webhook_limit_check.js');
const D=d=>new Date(Date.UTC(2026,11,25)+d*24*3600*1000).toISOString();
const H='b'.repeat(64);
function base(){return{userId:'u1',tier:'medium',now:D(0),eventType:'order',endpointHash:H,signatureEnabled:true,existingEndpoints:2};}
test('ready derived remaining',()=>{const r=checkWebhookLimit(base());assert.equal(r.decision,'webhook_limit_ready_logic_only');assert.equal(r.derived.remainingAfter,2);assert.equal(r.derived.dailyDeliveryCap,1000);assert.equal(r.price,null);assert.equal(r.webhookLimitDelivered,false);assert.equal(r.matrixSocial,'OFF_RESERVED');});
test('free tier stops',()=>{const i=base();i.tier='free';assert.equal(checkWebhookLimit(i).reason,'webhook_paid_tier_required');});
test('cap reached stops',()=>{const i=base();i.existingEndpoints=5;assert.equal(checkWebhookLimit(i).reason,'webhook_endpoint_cap_reached');});
test('unsigned stops',()=>{const i=base();i.signatureEnabled=false;assert.equal(checkWebhookLimit(i).reason,'webhook_signature_required');});
test('bad event stops',()=>{const i=base();i.eventType='chat';assert.equal(checkWebhookLimit(i).reason,'webhook_event_not_allowed');});
test('missing hash stops',()=>{const i=base();i.endpointHash='x';assert.equal(checkWebhookLimit(i).reason,'endpoint_hash_required');});
test('entry cap derived',()=>{const i=base();i.tier='entry';i.existingEndpoints=0;assert.equal(checkWebhookLimit(i).derived.cap,2);});
test('custom caps',()=>{const i=base();i.policy={endpointCaps:[0,1,9,20]};assert.equal(checkWebhookLimit(i).derived.cap,9);});
test('reserved escalates',()=>{const i=base();i.feature='matrix_social';assert.equal(checkWebhookLimit(i).reason,'platform_reserved_escalate');});
test('policy bans unsigned',()=>{assert.equal(validateWebhookLimitPolicy({unsignedAllowed:true}).ok,false);assert.equal(validateWebhookLimitPolicy({endpointCaps:[1]}).ok,false);assert.equal(validateWebhookLimitPolicy({}).configIsDraft,true);});
test('forbidden by name only',()=>{const i=base();i.secret='x';const r=checkWebhookLimit(i);assert.equal(r.field,'secret');assert.equal(JSON.stringify(r).includes('"x"'),false);});
test('advanced delivery cap',()=>{const i=base();i.tier='advanced';assert.equal(checkWebhookLimit(i).derived.dailyDeliveryCap,10000);});
