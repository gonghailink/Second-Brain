'use strict';
const{test}=require('node:test');const assert=require('node:assert/strict');

const{validateAuditExportPolicy,checkAuditExport}=require('../scripts/membership_audit_export_check.js');
const D=d=>new Date(Date.UTC(2026,11,25)+d*24*3600*1000).toISOString();
const H='e'.repeat(64);
function base(){return{userId:'u1',tier:'medium',now:D(0),format:'csv',masked:true,rangeDays:73,requestHash:H};}
test('ready derived coverage',()=>{const r=checkAuditExport(base());assert.equal(r.decision,'audit_export_ready_logic_only');assert.equal(r.derived.coverageRate,20);assert.equal(r.derived.retentionDays,365);assert.equal(r.price,null);assert.equal(r.auditExportDelivered,false);assert.equal(r.matrixSocial,'OFF_RESERVED');});
test('beyond retention stops',()=>{const i=base();i.rangeDays=366;assert.equal(checkAuditExport(i).reason,'audit_range_beyond_retention');});
test('unmasked stops',()=>{const i=base();i.masked=false;assert.equal(checkAuditExport(i).reason,'audit_export_masking_required');});
test('bad format stops',()=>{const i=base();i.format='pdf';assert.equal(checkAuditExport(i).reason,'audit_export_format_not_allowed');});
test('free retention derived',()=>{const i=base();i.tier='free';i.rangeDays=30;assert.equal(checkAuditExport(i).derived.retentionDays,30);});
test('missing hash stops',()=>{const i=base();i.requestHash='x';assert.equal(checkAuditExport(i).reason,'request_hash_required');});
test('zero range stops',()=>{const i=base();i.rangeDays=0;assert.equal(checkAuditExport(i).reason,'range_days_invalid');});
test('custom retention',()=>{const i=base();i.policy={retentionDays:[1,2,100,4]};assert.equal(checkAuditExport(i).derived.retentionDays,100);});
test('reserved escalates',()=>{const i=base();i.feature='matrix_social';assert.equal(checkAuditExport(i).reason,'platform_reserved_escalate');});
test('policy bans unmasked',()=>{assert.equal(validateAuditExportPolicy({unmaskedExportAllowed:true}).ok,false);assert.equal(validateAuditExportPolicy({retentionDays:[1]}).ok,false);assert.equal(validateAuditExportPolicy({}).configIsDraft,true);});
test('forbidden by name only',()=>{const i=base();i.secret='x';const r=checkAuditExport(i);assert.equal(r.field,'secret');assert.equal(JSON.stringify(r).includes('"x"'),false);});
test('expiry derived 7d',()=>{assert.equal(checkAuditExport(base()).derived.expiresAt,D(7));});
