'use strict';
const{test}=require('node:test');const assert=require('node:assert/strict');
const{validateKanbanBoardLimitPolicy,checkKanbanBoardLimit}=require('../scripts/membership_kanban_board_limit_check.js');
function base(){return{userId:'u1',tier:'entry',usedCount:1};}
test('ready derived remaining',()=>{const r=checkKanbanBoardLimit(base());assert.equal(r.derived.quota,10);assert.equal(r.derived.remaining,10-1);assert.equal(r.kanbanBoardLimitDelivered,false);assert.equal(r.price,null);assert.equal(r.sellable,0);});
test('free quota',()=>{const i=base();i.tier='free';i.usedCount=0;assert.equal(checkKanbanBoardLimit(i).derived.quota,2);});
test('medium quota',()=>{const i=base();i.tier='medium';i.usedCount=0;assert.equal(checkKanbanBoardLimit(i).derived.quota,50);});
test('advanced quota',()=>{const i=base();i.tier='advanced';i.usedCount=0;assert.equal(checkKanbanBoardLimit(i).derived.quota,250);});
test('at limit',()=>{const i=base();i.usedCount=10;const r=checkKanbanBoardLimit(i);assert.equal(r.ok,true);assert.equal(r.derived.atLimit,true);});
test('over quota stops',()=>{const i=base();i.usedCount=10+1;const r=checkKanbanBoardLimit(i);assert.equal(r.reason,'quota_exceeded');assert.equal(r.derived.overBy,1);});
test('negative stops',()=>{const i=base();i.usedCount=-1;assert.equal(checkKanbanBoardLimit(i).reason,'used_count_invalid');});
test('float stops',()=>{const i=base();i.usedCount=1.5;assert.equal(checkKanbanBoardLimit(i).ok,false);});
test('tier invalid',()=>{const i=base();i.tier='vip';assert.equal(checkKanbanBoardLimit(i).reason,'tier_invalid');});
test('reserved escalates',()=>{const i=base();i.feature='matrix_social';assert.equal(checkKanbanBoardLimit(i).reason,'platform_reserved_escalate');});
test('policy draft not promise',()=>{assert.equal(validateKanbanBoardLimitPolicy({quotaIsPromise:true}).ok,false);assert.equal(validateKanbanBoardLimitPolicy({reservedMayReadOn:true}).ok,false);});
test('forbidden field nested',()=>{const i=base();i.meta={secret:'x'};const r=checkKanbanBoardLimit(i);assert.equal(r.field,'secret');assert.equal(JSON.stringify(r).includes('"x"'),false);});
