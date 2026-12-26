'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');

const {validatePointsPolicy,checkPoints}=require('../scripts/membership_points_check.js');
const D=(d)=>new Date(Date.UTC(2026,11,25)+d*24*3600*1000).toISOString();
function base(){return{userId:'u1',tier:'entry',now:D(10),entries:[
 {id:'e1',kind:'earn',points:100,at:D(0)},{id:'e2',kind:'spend',points:30,at:D(1)}]};}
test('balance derived logic only',()=>{const r=checkPoints(base());
 assert.equal(r.decision,'points_balance_ok_logic_only');assert.equal(r.derived.balance,70);
 assert.equal(r.price,null);assert.equal(r.pointsDelivered,false);});
test('spend within balance allowed',()=>{const i=base();i.spendRequest=70;
 assert.equal(checkPoints(i).decision,'points_spend_allowed_logic_only');});
test('spend over balance insufficient',()=>{const i=base();i.spendRequest=71;
 assert.equal(checkPoints(i).decision,'insufficient_points_logic_only');});
test('expired earn deducted',()=>{const i=base();i.now=D(400);i.entries=[{id:'e1',kind:'earn',points:100,at:D(0)}];
 const r=checkPoints(i);assert.equal(r.derived.expired,100);assert.equal(r.derived.balance,0);});
test('duplicate entry stops',()=>{const i=base();i.entries[1].id='e1';
 assert.equal(checkPoints(i).reason,'entry_id_duplicated');});
test('negative balance stops',()=>{const i=base();i.entries[1].points=200;
 assert.equal(checkPoints(i).reason,'points_balance_negative');});
test('time order enforced',()=>{const i=base();i.entries[1].at=D(0);
 assert.equal(checkPoints(i).reason,'entries_must_be_strictly_increasing');});
test('not cash convertible',()=>{assert.equal(checkPoints(base()).derived.cashConvertible,false);});
test('reserved feature escalates',()=>{const i=base();i.feature='matrix_social';
 assert.equal(checkPoints(i).reason,'platform_reserved_escalate');});
test('policy bans cash conversion',()=>{
 assert.equal(validatePointsPolicy({cashConvertible:true}).ok,false);
 assert.equal(validatePointsPolicy({pointsExpiryMs:1}).ok,false);
 assert.equal(validatePointsPolicy({}).configIsDraft,true);});
test('forbidden field by name only',()=>{const i=base();i.entries[0].secret='x';
 const r=checkPoints(i);assert.equal(r.field,'secret');
 assert.equal(JSON.stringify(r).includes('"x"'),false);});
test('unknown kind stops',()=>{const i=base();i.entries[0].kind='gift';
 assert.equal(checkPoints(i).reason,'unknown_entry_kind');});
