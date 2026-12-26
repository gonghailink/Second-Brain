'use strict';
const{test}=require('node:test');const assert=require('node:assert/strict');

const{validateSupportTicketPolicy,checkSupportTicket}=require('../scripts/membership_support_ticket_check.js');
const H='c'.repeat(64);const D=d=>new Date(Date.UTC(2026,11,25)+d*24*3600*1000).toISOString();
function base(){return{userId:'u1',tier:'medium',now:D(0),priority:'normal',subject:'cannot open my brain page',ticketHash:H,reopens:1};}
test('ready derived response target',()=>{const r=checkSupportTicket(base());assert.equal(r.decision,'support_ticket_ready_logic_only');assert.equal(r.derived.responseTargetHours,24);assert.equal(r.derived.responseDueAt,D(1));assert.equal(r.derived.reopensRemaining,2);assert.equal(r.price,null);assert.equal(r.supportTicketDelivered,false);assert.equal(r.matrixSocial,'OFF_RESERVED');});
test('urgent faster derived',()=>{const i=base();i.priority='urgent';assert.equal(checkSupportTicket(i).derived.responseTargetHours,6);});
test('free tier served slower',()=>{const i=base();i.tier='free';assert.equal(checkSupportTicket(i).derived.responseTargetHours,72);});
test('advanced fastest',()=>{const i=base();i.tier='advanced';assert.equal(checkSupportTicket(i).derived.responseTargetHours,8);});
test('bad priority stops',()=>{const i=base();i.priority='critical';assert.equal(checkSupportTicket(i).reason,'priority_invalid');});
test('reopen limit stops',()=>{const i=base();i.reopens=4;assert.equal(checkSupportTicket(i).reason,'reopen_limit_reached');});
test('reserved escalates',()=>{const i=base();i.feature='matrix_social';assert.equal(checkSupportTicket(i).reason,'platform_reserved_escalate');});
test('policy bans no free support auto close',()=>{assert.equal(validateSupportTicketPolicy({freeTierNoSupport:true}).ok,false);assert.equal(validateSupportTicketPolicy({autoCloseWithoutReplyAllowed:true}).ok,false);assert.equal(validateSupportTicketPolicy({maxReopens:99}).ok,false);assert.equal(validateSupportTicketPolicy({}).configIsDraft,true);});
test('forbidden by name only',()=>{const i=base();i.secret='x';const r=checkSupportTicket(i);assert.equal(r.field,'secret');assert.equal(JSON.stringify(r).includes('"x"'),false);});
test('subject required',()=>{const i=base();i.subject='todo';assert.equal(checkSupportTicket(i).reason,'subject_required');});
test('bad hash stops',()=>{const i=base();i.ticketHash='xyz';assert.equal(checkSupportTicket(i).reason,'ticket_hash_required');});
test('custom reopen cap',()=>{const i=base();i.reopens=5;i.policy={maxReopens:5};assert.equal(checkSupportTicket(i).derived.reopensRemaining,0);});
