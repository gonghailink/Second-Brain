'use strict';
const{test}=require('node:test');const assert=require('node:assert/strict');
const{validateMaintenanceWindowPolicy,checkMaintenanceWindow}=require('../scripts/membership_maintenance_window_check.js');
const H=h=>new Date(Date.UTC(2026,11,25)+h*3600000).toISOString();
function base(){return{userId:'u1',tier:'advanced',now:H(0),startsAt:H(72),durationHours:8,reasonText:'database upgrade window',paidUsersNotified:true};}
test('ready derived ends',()=>{const r=checkMaintenanceWindow(base());assert.equal(r.decision,'maintenance_window_ready_logic_only');assert.equal(r.derived.noticeHours,72);assert.equal(r.derived.endsAt,H(80));assert.equal(r.maintenanceWindowDelivered,false);assert.equal(r.price,null);});
test('short notice stops',()=>{const i=base();i.startsAt=H(71);assert.equal(checkMaintenanceWindow(i).reason,'notice_too_short');});
test('too long stops',()=>{const i=base();i.durationHours=9;assert.equal(checkMaintenanceWindow(i).reason,'duration_out_of_range');});
test('paid unnotified stops',()=>{const i=base();i.paidUsersNotified=false;assert.equal(checkMaintenanceWindow(i).reason,'paid_users_must_be_notified');});
test('reason required',()=>{const i=base();i.reasonText='todo';assert.equal(checkMaintenanceWindow(i).reason,'reason_text_required');});
test('custom notice config',()=>{const i=base();i.startsAt=H(24);i.policy={minNoticeHours:24};assert.equal(checkMaintenanceWindow(i).ok,true);});
test('missing start stops',()=>{const i=base();delete i.startsAt;assert.equal(checkMaintenanceWindow(i).reason,'start_required');});
test('zero duration stops',()=>{const i=base();i.durationHours=0;assert.equal(checkMaintenanceWindow(i).ok,false);});
test('reserved escalates',()=>{const i=base();i.feature='matrix_social';assert.equal(checkMaintenanceWindow(i).reason,'platform_reserved_escalate');});
test('policy bans no notice',()=>{assert.equal(validateMaintenanceWindowPolicy({noNoticeAllowed:true}).ok,false);assert.equal(validateMaintenanceWindowPolicy({paidUsersUnnotified:true}).ok,false);assert.equal(validateMaintenanceWindowPolicy({}).configIsDraft,true);});
test('forbidden by name only',()=>{const i=base();i.secret='x';const r=checkMaintenanceWindow(i);assert.equal(r.field,'secret');assert.equal(JSON.stringify(r).includes('"x"'),false);});
test('free tier window same notice',()=>{const i=base();i.tier='free';assert.equal(checkMaintenanceWindow(i).ok,true);});
