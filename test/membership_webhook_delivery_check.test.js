'use strict';
const{test}=require('node:test');const assert=require('node:assert/strict');
const{validateWebhookDeliveryPolicy,checkWebhookDelivery}=require('../scripts/membership_webhook_delivery_check.js');
const H='a'.repeat(64);
function base(){return{userId:'u1',tier:'entry',eventType:'membership.activated',endpoint:'https://example.com/hook',signatureHash:H,idempotencyKey:'evt-001',deliveredKeys:['evt-000'],attempt:1};}
test('ready logic only',()=>{const r=checkWebhookDelivery(base());assert.equal(r.decision,'webhook_ready_logic_only');assert.equal(r.derived.remainingAttempts,4);assert.equal(r.price,null);assert.equal(r.webhookDelivered,false);assert.equal(r.matrixSocial,'OFF_RESERVED');});
test('http stops',()=>{const i=base();i.endpoint='http://example.com/hook';assert.equal(checkWebhookDelivery(i).reason,'webhook_https_only');});
test('event whitelist',()=>{const i=base();i.eventType='membership.hacked';assert.equal(checkWebhookDelivery(i).reason,'webhook_event_not_whitelisted');});
test('signature hash required',()=>{const i=base();i.signatureHash='plain';assert.equal(checkWebhookDelivery(i).reason,'webhook_signature_hash_required');});
test('duplicate suppressed',()=>{const i=base();i.idempotencyKey='evt-000';assert.equal(checkWebhookDelivery(i).decision,'webhook_duplicate_suppressed_logic_only');});
test('retry exhausted named',()=>{const i=base();i.attempt=6;assert.equal(checkWebhookDelivery(i).decision,'webhook_retry_exhausted_logic_only');});
test('attempt invalid',()=>{const i=base();i.attempt=0;assert.equal(checkWebhookDelivery(i).reason,'attempt_must_be_positive_integer');});
test('idempotency required',()=>{const i=base();i.idempotencyKey='无';assert.equal(checkWebhookDelivery(i).reason,'idempotency_key_required');});
test('reserved escalates',()=>{const i=base();i.feature='matrix_social';assert.equal(checkWebhookDelivery(i).reason,'platform_reserved_escalate');});
test('policy bans http unsigned',()=>{assert.equal(validateWebhookDeliveryPolicy({httpAllowed:true}).ok,false);assert.equal(validateWebhookDeliveryPolicy({unsignedAllowed:true}).ok,false);assert.equal(validateWebhookDeliveryPolicy({maxAttempts:99}).ok,false);assert.equal(validateWebhookDeliveryPolicy({}).configIsDraft,true);});
test('forbidden payload field',()=>{const i=base();i.payload={secret:'x'};const r=checkWebhookDelivery(i);assert.equal(r.field,'secret');assert.equal(JSON.stringify(r).includes('"x"'),false);});
test('last attempt remaining zero',()=>{const i=base();i.attempt=5;assert.equal(checkWebhookDelivery(i).derived.remainingAttempts,0);});
