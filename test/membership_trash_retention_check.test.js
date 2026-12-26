'use strict';
const{test}=require('node:test');const assert=require('node:assert/strict');
const{validateTrashRetentionPolicy,checkTrashRetention}=require('../scripts/membership_trash_retention_check.js');
function base(){return{userId:'u1',tier:'entry',itemAgeDays:30,action:'purge',confirmed:true};}
test('purge due ready',()=>{const r=checkTrashRetention(base());assert.equal(r.decision,'trash_purge_ready_logic_only');assert.equal(r.derived.daysLeft,0);assert.equal(r.trashRetentionDelivered,false);assert.equal(r.price,null);});
test('not due stops',()=>{const i=base();i.itemAgeDays=29;assert.equal(checkTrashRetention(i).reason,'trash_not_due_for_purge');});
test('legal hold blocks',()=>{const i=base();i.legalHold=true;assert.equal(checkTrashRetention(i).reason,'legal_hold_blocks_purge');});
test('confirm required',()=>{const i=base();i.confirmed=false;assert.equal(checkTrashRetention(i).reason,'purge_confirmation_required');});
test('restore anytime',()=>{const i=base();i.action='restore';i.itemAgeDays=1;const r=checkTrashRetention(i);assert.equal(r.ok,true);assert.equal(r.derived.daysLeft,29);});
test('free seven days',()=>{const i=base();i.tier='free';i.itemAgeDays=7;assert.equal(checkTrashRetention(i).ok,true);});
test('advanced one eighty',()=>{const i=base();i.tier='advanced';i.itemAgeDays=179;assert.equal(checkTrashRetention(i).ok,false);});
test('bad action stops',()=>{const i=base();i.action='shred';assert.equal(checkTrashRetention(i).reason,'action_invalid');});
test('reserved escalates',()=>{const i=base();i.feature='matrix_social';assert.equal(checkTrashRetention(i).reason,'platform_reserved_escalate');});
test('policy bans unconfirmed legal purge',()=>{assert.equal(validateTrashRetentionPolicy({purgeWithoutConfirm:true}).ok,false);assert.equal(validateTrashRetentionPolicy({legalHoldPurgeAllowed:true}).ok,false);});
test('forbidden by name only',()=>{const i=base();i.token='x';const r=checkTrashRetention(i);assert.equal(r.field,'token');assert.equal(JSON.stringify(r).includes('"x"'),false);});
test('negative age stops',()=>{const i=base();i.itemAgeDays=-1;assert.equal(checkTrashRetention(i).reason,'item_age_invalid');});
