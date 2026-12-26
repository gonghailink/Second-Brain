'use strict';
const{test}=require('node:test');const assert=require('node:assert/strict');

const{validateContentModerationPolicy,checkContentModeration}=require('../scripts/membership_content_moderation_check.js');
function base(){return{userId:'u1',tier:'medium',items:[{id:'c1',severity:'critical',humanReviewed:true},{id:'c2',severity:'high'},{id:'c3',severity:'low'}]};}
test('ready derived counts',()=>{const r=checkContentModeration(base());assert.equal(r.decision,'content_moderation_ready_logic_only');assert.equal(r.derived.total,3);assert.equal(r.derived.critical,1);assert.equal(r.derived.autoRemoved,0);assert.equal(r.derived.appealAvailable,true);assert.equal(r.price,null);assert.equal(r.contentModerationDelivered,false);assert.equal(r.matrixSocial,'OFF_RESERVED');});
test('critical unreviewed stops named',()=>{const i=base();i.items[0].humanReviewed=false;const r=checkContentModeration(i);assert.equal(r.reason,'critical_requires_human_review');assert.deepEqual(r.items,['c1']);});
test('duplicate stops',()=>{const i=base();i.items.push({id:'c2',severity:'low'});assert.equal(checkContentModeration(i).reason,'duplicate_item');});
test('bad severity stops',()=>{const i=base();i.items[1].severity='extreme';assert.equal(checkContentModeration(i).reason,'severity_invalid');});
test('empty queue ok',()=>{const i=base();i.items=[];assert.equal(checkContentModeration(i).derived.total,0);});
test('over capacity stops',()=>{const i=base();i.policy={maxQueue:2};assert.equal(checkContentModeration(i).reason,'queue_over_capacity');});
test('reserved escalates',()=>{const i=base();i.feature='matrix_social';assert.equal(checkContentModeration(i).reason,'platform_reserved_escalate');});
test('policy bans auto remove no appeal',()=>{assert.equal(validateContentModerationPolicy({autoRemoveWithoutReviewAllowed:true}).ok,false);assert.equal(validateContentModerationPolicy({appealDisabled:true}).ok,false);assert.equal(validateContentModerationPolicy({maxQueue:0}).ok,false);assert.equal(validateContentModerationPolicy({}).configIsDraft,true);});
test('forbidden by name only',()=>{const i=base();i.secret='x';const r=checkContentModeration(i);assert.equal(r.field,'secret');assert.equal(JSON.stringify(r).includes('"x"'),false);});
test('items required',()=>{const i=base();delete i.items;assert.equal(checkContentModeration(i).reason,'items_required');});
test('high derived',()=>{assert.equal(checkContentModeration(base()).derived.high,1);});
test('missing id stops',()=>{const i=base();i.items[1].id='';assert.equal(checkContentModeration(i).reason,'item_id_required');});
