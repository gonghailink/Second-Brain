'use strict';
const{test}=require('node:test');const assert=require('node:assert/strict');
const D=d=>new Date(Date.UTC(2026,11,25)+d*24*3600*1000).toISOString();
const{validateLessonPolicy,checkLessonLearned}=require('../scripts/membership_switch_lesson_learned_check.js');

const base=()=>({userId:'u1',caseId:'c1',tier:'entry',now:D(10),caseCells:['charts'],closedAt:D(0),lessons:[{text:'new tier launch needs mapping gate',linkedActionIds:['a1']}],sharedToTeam:true,publishedAt:D(2)});
test('lesson shared logic only',()=>{const r=checkLessonLearned(base());assert.equal(r.decision,'lesson_shared_logic_only');assert.equal(r.price,null);assert.equal(r.switchLessonDelivered,false);});
test('unshared named',()=>{const i=base();i.sharedToTeam=false;assert.equal(checkLessonLearned(i).decision,'lesson_unshared_logic_only');});
test('blame only stops',()=>{const i=base();i.lessons[0].blamePersonOnly=true;assert.equal(checkLessonLearned(i).reason,'lesson_must_not_be_blame_only');});
test('no linked action stops',()=>{const i=base();i.lessons[0].linkedActionIds=[];assert.equal(checkLessonLearned(i).reason,'lesson_requires_linked_action');});
test('placeholder lesson stops',()=>{const i=base();i.lessons[0].text='无';assert.equal(checkLessonLearned(i).reason,'lesson_must_be_real_text');});
test('empty lessons stops',()=>{const i=base();i.lessons=[];assert.equal(checkLessonLearned(i).reason,'lessons_required');});
test('publish before close stops',()=>{const i=base();i.publishedAt=D(-1);assert.equal(checkLessonLearned(i).reason,'invalid_lesson_published_at');});
test('linked count derived',()=>{const i=base();i.lessons.push({text:'checklist reviewed by second seat',linkedActionIds:['a2','a3']});assert.equal(checkLessonLearned(i).derived.linkedActionCount,3);});
test('future close stops',()=>{const i=base();i.closedAt=D(20);assert.equal(checkLessonLearned(i).reason,'invalid_closed_at');});
test('reserved escalates',()=>{const i=base();i.caseCells=['matrix_social'];assert.equal(checkLessonLearned(i).reason,'platform_reserved_escalate');});
test('policy bans blame only',()=>{assert.equal(validateLessonPolicy({blameOnlyAllowed:true}).ok,false);assert.equal(validateLessonPolicy({}).configIsDraft,true);});
test('forbidden by name only',()=>{const i=base();i.lessons[0].token='x';const r=checkLessonLearned(i);assert.equal(r.field,'token');assert.equal(JSON.stringify(r).includes('"x"'),false);});
