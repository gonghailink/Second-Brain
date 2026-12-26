'use strict';
const{test}=require('node:test');const assert=require('node:assert/strict');
const{validateMemberInvitationPolicy,checkMemberInvitation}=require('../scripts/membership_member_invitation_check.js');
const D=d=>new Date(Date.UTC(2026,11,25)+d*24*3600*1000).toISOString();
const H='b'.repeat(64);
function base(){return{userId:'u1',tier:'medium',now:D(0),inviteeEmailHash:H,currentMembers:0,pendingInvites:0};}
test('ready derived seats',()=>{const r=checkMemberInvitation(base());assert.equal(r.decision,'member_invitation_ready_logic_only');assert.equal(r.derived.seats,2);assert.equal(r.derived.remainingSeats,1);assert.equal(r.derived.expiresAt,D(7));assert.equal(r.price,null);assert.equal(r.memberInvitationDelivered,false);});
test('free stops',()=>{const i=base();i.tier='free';assert.equal(checkMemberInvitation(i).reason,'member_invitation_requires_medium_or_above');});
test('entry stops',()=>{const i=base();i.tier='entry';assert.equal(checkMemberInvitation(i).reason,'member_invitation_requires_medium_or_above');});
test('seat cap stops',()=>{const i=base();i.currentMembers=1;i.pendingInvites=1;assert.equal(checkMemberInvitation(i).reason,'seat_cap_reached');});
test('self invite stops',()=>{const i=base();i.inviterEmailHash=H;assert.equal(checkMemberInvitation(i).reason,'cannot_invite_self');});
test('plain email stops',()=>{const i=base();i.inviteeEmailHash='a@example.com';assert.equal(checkMemberInvitation(i).reason,'invitee_email_hash_required');});
test('advanced seats',()=>{const i=base();i.tier='advanced';assert.equal(checkMemberInvitation(i).derived.seats,5);});
test('reserved escalates',()=>{const i=base();i.feature='matrix_social';assert.equal(checkMemberInvitation(i).reason,'platform_reserved_escalate');});
test('policy bans plain never expire',()=>{assert.equal(validateMemberInvitationPolicy({plainEmailAllowed:true}).ok,false);assert.equal(validateMemberInvitationPolicy({neverExpiresAllowed:true}).ok,false);assert.equal(validateMemberInvitationPolicy({expireDays:0}).ok,false);assert.equal(validateMemberInvitationPolicy({}).configIsDraft,true);});
test('forbidden by name only',()=>{const i=base();i.token='x';const r=checkMemberInvitation(i);assert.equal(r.field,'token');assert.equal(JSON.stringify(r).includes('"x"'),false);});
test('tier invalid stops',()=>{const i=base();i.tier='vip';assert.equal(checkMemberInvitation(i).reason,'tier_invalid');});
test('members invalid stops',()=>{const i=base();i.currentMembers=-1;assert.equal(checkMemberInvitation(i).reason,'current_members_invalid');});
