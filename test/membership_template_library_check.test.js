'use strict';
const{test}=require('node:test');const assert=require('node:assert/strict');
const{validateTemplateLibraryPolicy,checkTemplateLibrary}=require('../scripts/membership_template_library_check.js');
function base(){return{userId:'u1',tier:'free',current:2,templateName:'weekly report'};}
test('ready',()=>{const r=checkTemplateLibrary(base());assert.equal(r.derived.remaining,1);assert.equal(r.sellable,0);assert.equal(r.templateLibraryDelivered,false);});
test('at limit',()=>{const i=base();i.current=3;assert.equal(checkTemplateLibrary(i).reason,'template_library_limit_reached');});
test('entry',()=>{const i=base();i.tier='entry';i.current=19;assert.equal(checkTemplateLibrary(i).derived.remaining,1);});
test('advanced',()=>{const i=base();i.tier='advanced';i.current=0;assert.equal(checkTemplateLibrary(i).derived.limit,1000);});
test('medium',()=>{const i=base();i.tier='medium';i.current=99;assert.equal(checkTemplateLibrary(i).derived.afterCreate,100);});
test('name required',()=>{const i=base();i.templateName='todo';assert.equal(checkTemplateLibrary(i).reason,'template_name_required');});
test('negative',()=>{const i=base();i.current=-2;assert.equal(checkTemplateLibrary(i).ok,false);});
test('tier invalid',()=>{const i=base();i.tier='vip';assert.equal(checkTemplateLibrary(i).reason,'tier_invalid');});
test('reserved',()=>{const i=base();i.feature='matrix_social';assert.equal(checkTemplateLibrary(i).reason,'platform_reserved_escalate');});
test('policy',()=>{assert.equal(validateTemplateLibraryPolicy({unlimitedAllowed:true}).ok,false);});
test('forbidden',()=>{const i=base();i.token='<redacted>';assert.equal(checkTemplateLibrary(i).field,'token');});
test('missing user',()=>{const i=base();delete i.userId;assert.equal(checkTemplateLibrary(i).ok,false);});
