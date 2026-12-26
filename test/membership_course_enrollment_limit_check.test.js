'use strict';
const{test}=require('node:test');const assert=require('node:assert/strict');
const{validateCourseEnrollmentLimitPolicy,checkCourseEnrollmentLimit}=require('../scripts/membership_course_enrollment_limit_check.js');
function base(){return{userId:'u1',tier:'entry',usedCourses:1};}
test('ready derived remaining',()=>{const r=checkCourseEnrollmentLimit(base());assert.equal(r.derived.quota,20);assert.equal(r.derived.remaining,20-1);assert.equal(r.courseEnrollmentLimitDelivered,false);});
test('free quota',()=>{const i=base();i.tier='free';i.usedCourses=0;assert.equal(checkCourseEnrollmentLimit(i).derived.quota,3);});
test('medium quota',()=>{const i=base();i.tier='medium';i.usedCourses=0;assert.equal(checkCourseEnrollmentLimit(i).derived.quota,100);});
test('advanced quota',()=>{const i=base();i.tier='advanced';i.usedCourses=0;assert.equal(checkCourseEnrollmentLimit(i).derived.quota,500);});
test('at limit',()=>{const i=base();i.usedCourses=20;const r=checkCourseEnrollmentLimit(i);assert.equal(r.ok,true);assert.equal(r.derived.atLimit,true);});
test('over quota stops',()=>{const i=base();i.usedCourses=20+1;const r=checkCourseEnrollmentLimit(i);assert.equal(r.reason,'quota_exceeded');assert.equal(r.derived.overBy,1);});
test('negative stops',()=>{const i=base();i.usedCourses=-1;assert.equal(checkCourseEnrollmentLimit(i).reason,'used_count_invalid');});
test('float stops',()=>{const i=base();i.usedCourses=1.5;assert.equal(checkCourseEnrollmentLimit(i).ok,false);});
test('tier invalid',()=>{const i=base();i.tier='vip';assert.equal(checkCourseEnrollmentLimit(i).ok,false);});
test('reserved escalates',()=>{const i=base();i.feature='matrix_social';assert.equal(checkCourseEnrollmentLimit(i).reason,'platform_reserved_escalate');});
test('policy draft not promise',()=>{assert.equal(validateCourseEnrollmentLimitPolicy({quotaIsPromise:true}).ok,false);});
test('forbidden field',()=>{const i=base();i.secret='x';assert.equal(checkCourseEnrollmentLimit(i).field,'secret');});
