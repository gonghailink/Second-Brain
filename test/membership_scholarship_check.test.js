'use strict';
const{test}=require('node:test');const assert=require('node:assert/strict');
const{validateScholarshipPolicy,checkScholarship}=require('../scripts/membership_scholarship_check.js');
const D=d=>new Date(Date.UTC(2026,11,25)+d*24*3600*1000).toISOString();
function base(){return{userId:'u1',tier:'entry',now:D(0),category:'student',identityVerified:true,proofRef:'student-card-2026',proofExpiresAt:D(180),priceCents:1500,discountPercent:50};}
test('ready derived payable',()=>{const r=checkScholarship(base());assert.equal(r.decision,'scholarship_ready_logic_only');assert.equal(r.derived.discountCents,750);assert.equal(r.derived.payableCents,750);assert.equal(r.price,null);assert.equal(r.sellable,0);assert.equal(r.scholarshipDelivered,false);assert.equal(r.flipsTrueNumber,false);assert.equal(r.matrixSocial,'OFF_RESERVED');});
test('free no need',()=>{const i=base();i.tier='free';assert.equal(checkScholarship(i).decision,'free_no_scholarship_needed_logic_only');});
test('unverified stops',()=>{const i=base();i.identityVerified=false;assert.equal(checkScholarship(i).reason,'scholarship_requires_verified_identity');});
test('expired proof stops',()=>{const i=base();i.proofExpiresAt=D(-1);assert.equal(checkScholarship(i).reason,'scholarship_proof_expired');});
test('no stacking',()=>{const i=base();i.activeScholarship=true;assert.equal(checkScholarship(i).reason,'scholarship_already_active_no_stacking');});
test('category invalid',()=>{const i=base();i.category='vip';assert.equal(checkScholarship(i).reason,'scholarship_category_invalid');});
test('discount over cap stops',()=>{const i=base();i.discountPercent=95;assert.equal(checkScholarship(i).reason,'discount_percent_out_of_range');});
test('placeholder proof stops',()=>{const i=base();i.proofRef='无';assert.equal(checkScholarship(i).reason,'scholarship_proof_ref_required');});
test('reserved escalates',()=>{const i=base();i.feature='matrix_social';assert.equal(checkScholarship(i).reason,'platform_reserved_escalate');});
test('policy bans unverified stacking',()=>{assert.equal(validateScholarshipPolicy({unverifiedAllowed:true}).ok,false);assert.equal(validateScholarshipPolicy({stackingAllowed:true}).ok,false);assert.equal(validateScholarshipPolicy({maxDiscountPercent:0}).ok,false);assert.equal(validateScholarshipPolicy({}).configIsDraft,true);});
test('forbidden by name only',()=>{const i=base();i.secret='x';const r=checkScholarship(i);assert.equal(r.field,'secret');assert.equal(JSON.stringify(r).includes('"x"'),false);});
test('floor discount derived',()=>{const i=base();i.priceCents=999;i.discountPercent=33;const r=checkScholarship(i);assert.equal(r.derived.discountCents,329);assert.equal(r.derived.payableCents,670);});
