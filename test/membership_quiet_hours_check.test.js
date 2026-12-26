'use strict';
const{test}=require('node:test');const assert=require('node:assert/strict');
const{validateQuietHoursPolicy,checkQuietHours}=require('../scripts/membership_quiet_hours_check.js');
function base(){return{userId:'u1',tier:'free',startHour:22,endHour:7};}
test('ready overnight',()=>{const r=checkQuietHours(base());assert.equal(r.derived.durationHours,9);assert.equal(r.derived.emergencyBreaks,true);assert.equal(r.quietHoursDelivered,false);});
test('same day',()=>{const i=base();i.startHour=13;i.endHour=14;assert.equal(checkQuietHours(i).derived.durationHours,1);});
test('equal stops',()=>{const i=base();i.endHour=22;assert.equal(checkQuietHours(i).reason,'quiet_hours_empty_or_full_day');});
test('start invalid',()=>{const i=base();i.startHour=24;assert.equal(checkQuietHours(i).reason,'start_hour_invalid');});
test('end invalid',()=>{const i=base();i.endHour=-1;assert.equal(checkQuietHours(i).reason,'end_hour_invalid');});
test('float stops',()=>{const i=base();i.startHour=22.5;assert.equal(checkQuietHours(i).ok,false);});
test('advanced same',()=>{const i=base();i.tier='advanced';assert.equal(checkQuietHours(i).ok,true);});
test('tier',()=>{const i=base();i.tier='vip';assert.equal(checkQuietHours(i).ok,false);});
test('reserved',()=>{const i=base();i.feature='matrix_social';assert.equal(checkQuietHours(i).reason,'platform_reserved_escalate');});
test('policy emergency',()=>{assert.equal(validateQuietHoursPolicy({emergencySilenced:true}).ok,false);});
test('forbidden',()=>{const i=base();i.secret='<redacted>';assert.equal(checkQuietHours(i).field,'secret');});
test('missing user',()=>{const i=base();delete i.userId;assert.equal(checkQuietHours(i).ok,false);});
