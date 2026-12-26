'use strict';
const{test}=require('node:test');const assert=require('node:assert/strict');

const{validateDataMaskingPolicy,checkDataMasking}=require('../scripts/membership_data_masking_check.js');
function base(){return{userId:'u1',tier:'entry',fields:[{name:'email',masked:true},{name:'phone',masked:true},{name:'nickname',masked:false}]};}
test('ready derived coverage',()=>{const r=checkDataMasking(base());assert.equal(r.decision,'data_masking_ready_logic_only');assert.equal(r.derived.sensitiveFields,2);assert.equal(r.derived.coveragePercent,100);assert.equal(r.derived.rawExported,false);assert.equal(r.price,null);assert.equal(r.dataMaskingDelivered,false);assert.equal(r.matrixSocial,'OFF_RESERVED');});
test('unmasked sensitive stops named',()=>{const i=base();i.fields[0].masked=false;const r=checkDataMasking(i);assert.equal(r.reason,'sensitive_field_unmasked');assert.deepEqual(r.fields,['email']);});
test('duplicate field stops',()=>{const i=base();i.fields.push({name:'email',masked:true});assert.equal(checkDataMasking(i).reason,'duplicate_field');});
test('empty fields stops',()=>{const i=base();i.fields=[];assert.equal(checkDataMasking(i).reason,'fields_required');});
test('no sensitive coverage 100',()=>{const i=base();i.fields=[{name:'nickname',masked:false}];assert.equal(checkDataMasking(i).derived.coveragePercent,100);});
test('free tier masking too',()=>{const i=base();i.tier='free';assert.equal(checkDataMasking(i).ok,true);});
test('reserved escalates',()=>{const i=base();i.feature='matrix_social';assert.equal(checkDataMasking(i).reason,'platform_reserved_escalate');});
test('policy bans raw and optional',()=>{assert.equal(validateDataMaskingPolicy({rawSensitiveAllowed:true}).ok,false);assert.equal(validateDataMaskingPolicy({maskingOptional:true}).ok,false);assert.equal(validateDataMaskingPolicy({minCoveragePercent:10}).ok,false);assert.equal(validateDataMaskingPolicy({}).configIsDraft,true);});
test('forbidden by name only',()=>{const i=base();i.password='x';const r=checkDataMasking(i);assert.equal(r.field,'password');assert.equal(JSON.stringify(r).includes('"x"'),false);});
test('bank card sensitive',()=>{const i=base();i.fields.push({name:'bank_card',masked:false});assert.equal(checkDataMasking(i).reason,'sensitive_field_unmasked');});
test('total derived',()=>{assert.equal(checkDataMasking(base()).derived.totalFields,3);});
test('masked count derived',()=>{assert.equal(checkDataMasking(base()).derived.maskedFields,2);});
