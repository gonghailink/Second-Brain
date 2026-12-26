'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {validateSeatAllocationPolicy,checkSeatAllocation}=require('../scripts/membership_seat_allocation_check.js');
const D=(d)=>new Date(Date.UTC(2026,11,25)+d*24*3600*1000).toISOString();
function base(){return {userId:'u1',tier:'medium',now:D(0),memberIds:['m1','m2']};}
test('within cap',()=>{const r=checkSeatAllocation(base());assert.equal(r.decision,'seat_allocation_within_cap_logic_only');assert.equal(r.derived.seatsLeft,0);});
test('cap exceeded',()=>{const i=base();i.memberIds=['m1','m2','m3'];assert.equal(checkSeatAllocation(i).reason,'seat_cap_exceeded');});
test('duplicate stops',()=>{const i=base();i.memberIds=['m1','m1'];assert.equal(checkSeatAllocation(i).reason,'duplicate_member');});
test('owner not seat',()=>{const i=base();i.memberIds=['u1'];assert.equal(checkSeatAllocation(i).reason,'owner_not_counted_as_seat');});
test('free zero seats draft',()=>{const i=base();i.tier='free';i.memberIds=['m1'];assert.equal(checkSeatAllocation(i).reason,'seat_cap_exceeded');});
test('reserved escalates',()=>{const i=base();i.feature='matrix_social';assert.equal(checkSeatAllocation(i).reason,'platform_reserved_escalate');});
test('honest flags',()=>{const r=checkSeatAllocation(base());assert.equal(r.price,null);assert.equal(r.sellable,0);assert.equal(r.seatAllocationDelivered,false);assert.equal(r.flipsTrueNumber,false);assert.equal(r.matrixSocial,'OFF_RESERVED');assert.equal(r.configIsDraft,true);});
test('policy bans and range',()=>{assert.equal(validateSeatAllocationPolicy({freeTierSeats:true}).ok,false);assert.equal(validateSeatAllocationPolicy({mediumSeats:-1}).ok,false);assert.equal(validateSeatAllocationPolicy({}).configIsDraft,true);});
test('forbidden by name only',()=>{const i=base();i.secret='x';const r=checkSeatAllocation(i);assert.equal(r.field,'secret');assert.equal(JSON.stringify(r).includes('"x"'),false);});
test('user required',()=>{const i=base();i.userId='';assert.equal(checkSeatAllocation(i).reason,'user_id_required');});
test('invalid now',()=>{const i=base();i.now='nope';assert.equal(checkSeatAllocation(i).reason,'invalid_now');});
test('policy invalid stops',()=>{const i=base();i.policy={freeTierSeats:true};assert.equal(checkSeatAllocation(i).reason,'policy_invalid');});
