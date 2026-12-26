'use strict';
const{test}=require('node:test');const assert=require('node:assert/strict');
const D=d=>new Date(Date.UTC(2026,11,25)+d*24*3600*1000).toISOString();
const{validateRenewalNoticePolicy,checkRenewalPriceNotice}=require('../scripts/membership_renewal_price_notice_check.js');

const base=()=>({userId:'u1',tier:'entry',now:D(0),oldPriceCents:1500,newPriceCents:1650,renewalAt:D(60),noticeSentAt:D(0)});
test('notified increase logic only',()=>{const r=checkRenewalPriceNotice(base());assert.equal(r.decision,'price_increase_notified_logic_only');assert.equal(r.derived.increasePct,10);assert.equal(r.price,null);assert.equal(r.renewalNoticeDelivered,false);});
test('no increase named',()=>{const i=base();i.newPriceCents=1500;delete i.noticeSentAt;assert.equal(checkRenewalPriceNotice(i).decision,'no_price_increase_logic_only');});
test('silent increase stops',()=>{const i=base();delete i.noticeSentAt;assert.equal(checkRenewalPriceNotice(i).reason,'price_increase_must_be_notified');});
test('late notice stops',()=>{const i=base();i.noticeSentAt=D(50);i.now=D(50);assert.equal(checkRenewalPriceNotice(i).reason,'price_notice_too_late');});
test('big increase needs consent',()=>{const i=base();i.newPriceCents=2000;assert.equal(checkRenewalPriceNotice(i).decision,'price_increase_needs_consent_logic_only');});
test('big increase with consent ok',()=>{const i=base();i.newPriceCents=2000;i.userConsented=true;assert.equal(checkRenewalPriceNotice(i).decision,'price_increase_notified_logic_only');});
test('free to paid needs consent',()=>{const i=base();i.oldPriceCents=0;i.newPriceCents=1500;const r=checkRenewalPriceNotice(i);assert.equal(r.decision,'price_increase_needs_consent_logic_only');assert.equal(r.derived.fromFreeToPaid,true);});
test('free tier nonzero stops',()=>{const i=base();i.tier='free';assert.equal(checkRenewalPriceNotice(i).reason,'free_tier_price_must_be_zero');});
test('negative cents stops',()=>{const i=base();i.newPriceCents=-5;assert.equal(checkRenewalPriceNotice(i).reason,'newPriceCents_must_be_nonnegative_cents');});
test('reserved escalates',()=>{const i=base();i.features=['matrix_social'];assert.equal(checkRenewalPriceNotice(i).reason,'platform_reserved_escalate');});
test('policy bans silent increase',()=>{assert.equal(validateRenewalNoticePolicy({silentIncreaseAllowed:true}).ok,false);assert.equal(validateRenewalNoticePolicy({noticeDays:1}).ok,false);});
test('forbidden by name only',()=>{const i=base();i.cvv='x';const r=checkRenewalPriceNotice(i);assert.equal(r.field,'cvv');assert.equal(JSON.stringify(r).includes('"x"'),false);});
