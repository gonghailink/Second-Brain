'use strict';
const{test}=require('node:test');const assert=require('node:assert/strict');
const{validateGuestAccessPolicy,checkGuestAccess}=require('../scripts/membership_guest_access_check.js');
function base(){return{userId:'u1',tier:'entry',currentGuests:1,guestRole:'viewer',guestDays:7};}
test('ready derived remaining',()=>{const r=checkGuestAccess(base());assert.equal(r.decision,'guest_invite_ready_logic_only');assert.equal(r.derived.remaining,1);assert.equal(r.guestAccessDelivered,false);});
test('at limit stops',()=>{const i=base();i.currentGuests=2;assert.equal(checkGuestAccess(i).reason,'guest_limit_reached');});
test('free no guests',()=>{const i=base();i.tier='free';i.currentGuests=0;assert.equal(checkGuestAccess(i).ok,false);});
test('advanced twenty',()=>{const i=base();i.tier='advanced';i.currentGuests=19;assert.equal(checkGuestAccess(i).derived.remaining,1);});
test('guest admin stops',()=>{const i=base();i.guestRole='admin';assert.equal(checkGuestAccess(i).reason,'guest_must_never_be_admin');});
test('bad role stops',()=>{const i=base();i.guestRole='owner';assert.equal(checkGuestAccess(i).reason,'guest_role_invalid');});
test('too many days stops',()=>{const i=base();i.guestDays=8;assert.equal(checkGuestAccess(i).reason,'guest_days_out_of_range');});
test('custom max days',()=>{const i=base();i.guestDays=30;i.policy={maxGuestDays:30};assert.equal(checkGuestAccess(i).ok,true);});
test('reserved escalates',()=>{const i=base();i.feature='matrix_social';assert.equal(checkGuestAccess(i).reason,'platform_reserved_escalate');});
test('policy bans guest admin unlimited',()=>{assert.equal(validateGuestAccessPolicy({guestAdminAllowed:true}).ok,false);assert.equal(validateGuestAccessPolicy({unlimitedGuests:true}).ok,false);});
test('forbidden by name only',()=>{const i=base();i.token='x';const r=checkGuestAccess(i);assert.equal(r.field,'token');assert.equal(JSON.stringify(r).includes('"x"'),false);});
test('medium five',()=>{const i=base();i.tier='medium';i.currentGuests=4;assert.equal(checkGuestAccess(i).derived.limit,5);});
