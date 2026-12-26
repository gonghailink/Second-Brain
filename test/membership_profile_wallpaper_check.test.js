'use strict';
const{test}=require('node:test');const assert=require('node:assert/strict');
const{validateProfileWallpaperPolicy:validate,checkProfileWallpaper:check}=require('../scripts/membership_profile_wallpaper_check.js');
const D=d=>new Date(Date.UTC(2026,11,25)+d*24*3600*1000).toISOString();
const H='e'.repeat(64);
function base(){return {userId:'u1',tier:'entry',now:D(0),imageHash:H};}
test('ready',()=>{const r=check(base());assert.equal(r.decision,'profile_wallpaper_ready_logic_only');assert.equal(r.profileWallpaperDelivered,false);assert.equal(r.price,null);});
test('free stops',()=>{const i=base();i.tier='free';assert.equal(check(i).reason,'tier_not_entitled');});
test('medium ok',()=>{const i=base();i.tier='medium';assert.equal(check(i).ok,true);});
test('advanced ok',()=>{const i=base();i.tier='advanced';assert.equal(check(i).ok,true);});
test('bad hash stops',()=>{const i=base();i.imageHash='x';assert.equal(check(i).reason,'image_hash_required');});
test('impersonate stops',()=>{const i=base();i.impersonatesPlatform=true;assert.equal(check(i).reason,'platform_impersonation_forbidden');});
test('bad tier stops',()=>{const i=base();i.tier='vip';assert.equal(check(i).reason,'tier_invalid');});
test('reserved escalates',()=>{const i=base();i.feature='matrix_social';assert.equal(check(i).reason,'platform_reserved_escalate');});
test('policy bans free custom',()=>{assert.equal(validate({freeCustomWallpaperAllowed:true}).ok,false);assert.equal(validate({}).configIsDraft,true);});
test('forbidden by name only',()=>{const i=base();i.password='ZZSECRETZZ';const x=check(i);assert.equal(x.field,'password');assert.equal(JSON.stringify(x).includes('ZZSECRETZZ'),false);});
test('bad now stops',()=>{const i=base();i.now='nope';assert.equal(check(i).reason,'invalid_now');});
test('user required',()=>{const i=base();i.userId='';assert.equal(check(i).reason,'user_id_required');});
