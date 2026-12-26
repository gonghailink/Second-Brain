'use strict';
const{test}=require('node:test');const assert=require('node:assert/strict');
const{validateExportFormatPolicy,checkExportFormat}=require('../scripts/membership_export_format_check.js');
function base(){return{userId:'u1',tier:'free',format:'md'};}
test('ready',()=>{const r=checkExportFormat(base());assert.equal(r.derived.allowedCount,2);assert.equal(r.exportFormatDelivered,false);});
test('free pdf stops',()=>{const i=base();i.format='pdf';assert.equal(checkExportFormat(i).reason,'export_format_not_in_tier');});
test('entry pdf',()=>{const i=base();i.tier='entry';i.format='pdf';assert.equal(checkExportFormat(i).ok,true);});
test('medium docx',()=>{const i=base();i.tier='medium';i.format='docx';assert.equal(checkExportFormat(i).derived.allowedCount,6);});
test('advanced json',()=>{const i=base();i.tier='advanced';i.format='json';assert.equal(checkExportFormat(i).ok,true);});
test('entry json stops',()=>{const i=base();i.tier='entry';i.format='json';assert.equal(checkExportFormat(i).ok,false);});
test('unknown format',()=>{const i=base();i.format='exe';assert.equal(checkExportFormat(i).ok,false);});
test('tier',()=>{const i=base();i.tier='vip';assert.equal(checkExportFormat(i).reason,'tier_invalid');});
test('reserved',()=>{const i=base();i.feature='matrix_social';assert.equal(checkExportFormat(i).reason,'platform_reserved_escalate');});
test('policy',()=>{assert.equal(validateExportFormatPolicy({allFormatsFree:true}).ok,false);});
test('forbidden',()=>{const i=base();i.password='<redacted>';assert.equal(checkExportFormat(i).field,'password');});
test('missing user',()=>{const i=base();delete i.userId;assert.equal(checkExportFormat(i).ok,false);});
