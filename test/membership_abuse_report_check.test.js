'use strict';
const{test}=require('node:test');const assert=require('node:assert/strict');

const{validateAbuseReportPolicy,checkAbuseReport}=require('../scripts/membership_abuse_report_check.js');
const H='b'.repeat(64);
function base(){return{userId:'u1',tier:'free',reportedId:'u2',category:'spam',evidenceHash:H,priorEvidenceHashes:[],reportsToday:3};}
test('ready derived remaining hidden',()=>{const r=checkAbuseReport(base());assert.equal(r.decision,'abuse_report_ready_logic_only');assert.equal(r.derived.reportsRemaining,16);assert.equal(r.derived.reporterIdentityHidden,true);assert.equal(r.price,null);assert.equal(r.abuseReportDelivered,false);assert.equal(r.matrixSocial,'OFF_RESERVED');});
test('self report stops',()=>{const i=base();i.reportedId='u1';assert.equal(checkAbuseReport(i).reason,'cannot_report_self');});
test('bad category stops',()=>{const i=base();i.category='dislike';assert.equal(checkAbuseReport(i).reason,'category_invalid');});
test('duplicate evidence stops',()=>{const i=base();i.priorEvidenceHashes=[H];assert.equal(checkAbuseReport(i).reason,'duplicate_report');});
test('cap reached stops',()=>{const i=base();i.reportsToday=20;assert.equal(checkAbuseReport(i).reason,'daily_report_cap_reached');});
test('bad evidence stops',()=>{const i=base();i.evidenceHash='xyz';assert.equal(checkAbuseReport(i).reason,'evidence_hash_required');});
test('reserved escalates',()=>{const i=base();i.feature='matrix_social';assert.equal(checkAbuseReport(i).reason,'platform_reserved_escalate');});
test('policy bans retaliation optional evidence',()=>{assert.equal(validateAbuseReportPolicy({anonymousRetaliationAllowed:true}).ok,false);assert.equal(validateAbuseReportPolicy({evidenceOptional:true}).ok,false);assert.equal(validateAbuseReportPolicy({dailyReportCap:999}).ok,false);assert.equal(validateAbuseReportPolicy({}).configIsDraft,true);});
test('forbidden by name only',()=>{const i=base();i.secret='x';const r=checkAbuseReport(i);assert.equal(r.field,'secret');assert.equal(JSON.stringify(r).includes('"x"'),false);});
test('reported required',()=>{const i=base();delete i.reportedId;assert.equal(checkAbuseReport(i).reason,'reported_required');});
test('custom cap',()=>{const i=base();i.reportsToday=25;i.policy={dailyReportCap:30};assert.equal(checkAbuseReport(i).derived.reportsRemaining,4);});
test('category derived',()=>{assert.equal(checkAbuseReport(base()).derived.category,'spam');});
