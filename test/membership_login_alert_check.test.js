'use strict';
const{test}=require('node:test');const assert=require('node:assert/strict');
const{validateLoginAlertPolicy,checkLoginAlert}=require('../scripts/membership_login_alert_check.js');
const H='d'.repeat(64);
function base(){return{userId:'u1',tier:'free',deviceHash:H,knownDevice:false,recentFailures:0};}
test('new device alerts free tier',()=>{const r=checkLoginAlert(base());assert.equal(r.decision,'login_alert_send_logic_only');assert.equal(r.derived.newDeviceAlert,true);assert.equal(r.price,null);assert.equal(r.loginAlertDelivered,false);});
test('known quiet',()=>{const i=base();i.knownDevice=true;const r=checkLoginAlert(i);assert.equal(r.decision,'login_alert_quiet_logic_only');assert.equal(r.derived.shouldAlert,false);});
test('failures alert known device',()=>{const i=base();i.knownDevice=true;i.recentFailures=5;const r=checkLoginAlert(i);assert.equal(r.derived.failureAlert,true);assert.equal(r.derived.shouldAlert,true);});
test('below threshold quiet',()=>{const i=base();i.knownDevice=true;i.recentFailures=4;assert.equal(checkLoginAlert(i).derived.shouldAlert,false);});
test('hash required',()=>{const i=base();i.deviceHash='my-phone';assert.equal(checkLoginAlert(i).reason,'device_hash_required');});
test('known required',()=>{const i=base();delete i.knownDevice;assert.equal(checkLoginAlert(i).reason,'known_device_required');});
test('failures invalid stops',()=>{const i=base();i.recentFailures=-1;assert.equal(checkLoginAlert(i).reason,'recent_failures_invalid');});
test('reserved escalates',()=>{const i=base();i.feature='matrix_social';assert.equal(checkLoginAlert(i).reason,'platform_reserved_escalate');});
test('policy bans silent paid only',()=>{assert.equal(validateLoginAlertPolicy({newDeviceSilentAllowed:true}).ok,false);assert.equal(validateLoginAlertPolicy({paidOnlyAllowed:true}).ok,false);assert.equal(validateLoginAlertPolicy({failedThreshold:0}).ok,false);assert.equal(validateLoginAlertPolicy({}).configIsDraft,true);});
test('forbidden by name only',()=>{const i=base();i.password='x';const r=checkLoginAlert(i);assert.equal(r.field,'password');assert.equal(JSON.stringify(r).includes('"x"'),false);});
test('custom threshold',()=>{const i=base();i.knownDevice=true;i.recentFailures=3;i.policy={failedThreshold:3};assert.equal(checkLoginAlert(i).derived.failureAlert,true);});
test('advanced same rule',()=>{const i=base();i.tier='advanced';assert.equal(checkLoginAlert(i).derived.shouldAlert,true);});
