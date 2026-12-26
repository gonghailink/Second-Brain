'use strict';
const{test}=require('node:test');const assert=require('node:assert/strict');
const{validateTeamBillingPolicy,checkTeamBilling}=require('../scripts/membership_team_billing_check.js');
function base(){return{userId:'u1',tier:'medium',ownerId:'owner-1',payerId:'owner-1',memberIds:['m1','m2'],perSeatCents:1000};}
test('ready total derived',()=>{const r=checkTeamBilling(base());assert.equal(r.decision,'team_billing_ready_logic_only');assert.equal(r.derived.seatCount,2);assert.equal(r.derived.totalCents,2000);assert.equal(r.price,null);assert.equal(r.teamBillingDelivered,false);assert.equal(r.matrixSocial,'OFF_RESERVED');});
test('member cannot pay',()=>{const i=base();i.payerId='m1';assert.equal(checkTeamBilling(i).reason,'team_billing_owner_pays_only');});
test('duplicate members stop',()=>{const i=base();i.memberIds=['m1','m1'];assert.equal(checkTeamBilling(i).reason,'member_ids_duplicated');});
test('owner not seat',()=>{const i=base();i.memberIds=['owner-1'];assert.equal(checkTeamBilling(i).reason,'owner_not_counted_as_seat');});
test('seat cap exceeded',()=>{const i=base();i.memberIds=['m1','m2','m3'];assert.equal(checkTeamBilling(i).reason,'seat_cap_exceeded');});
test('free cap zero',()=>{const i=base();i.tier='free';i.memberIds=['m1'];assert.equal(checkTeamBilling(i).reason,'seat_cap_exceeded');});
test('advanced cap five',()=>{const i=base();i.tier='advanced';i.memberIds=['a','b','c','d','e'];assert.equal(checkTeamBilling(i).derived.seatCap,5);});
test('per seat invalid',()=>{const i=base();i.perSeatCents=-1;assert.equal(checkTeamBilling(i).reason,'per_seat_cents_invalid');});
test('reserved escalates',()=>{const i=base();i.feature='matrix_social';assert.equal(checkTeamBilling(i).reason,'platform_reserved_escalate');});
test('policy bans member pay',()=>{assert.equal(validateTeamBillingPolicy({memberMayPay:true}).ok,false);assert.equal(validateTeamBillingPolicy({seatCaps:{medium:999}}).ok,false);assert.equal(validateTeamBillingPolicy({}).configIsDraft,true);});
test('forbidden by name only',()=>{const i=base();i.cardNumber='x';const r=checkTeamBilling(i);assert.equal(r.field,'cardNumber');assert.equal(JSON.stringify(r).includes('"x"'),false);});
test('zero members zero total',()=>{const i=base();i.memberIds=[];assert.equal(checkTeamBilling(i).derived.totalCents,0);});
