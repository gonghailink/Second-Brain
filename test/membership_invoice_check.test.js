'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');

const {validateInvoicePolicy,checkInvoice}=require('../scripts/membership_invoice_check.js');
const D=(d)=>new Date(Date.UTC(2026,11,25)+d*24*3600*1000).toISOString();
function base(){return{userId:'u1',tier:'entry',now:D(5),paymentConfirmed:true,
 paidCents:1500,invoiceNo:'INV-1',existingInvoiceNos:['INV-0'],paymentAt:D(0),
 lineItems:[{label:'entry membership',cents:1500}]};}
test('paid invoice ready logic only',()=>{const r=checkInvoice(base());
 assert.equal(r.decision,'invoice_ready_logic_only');assert.equal(r.derived.totalCents,1500);
 assert.equal(r.price,null);assert.equal(r.sellable,0);assert.equal(r.invoiceDelivered,false);
 assert.equal(r.flipsTrueNumber,false);assert.equal(r.matrixSocial,'OFF_RESERVED');});
test('free tier no invoice',()=>{const i=base();i.tier='free';i.paidCents=0;
 assert.equal(checkInvoice(i).decision,'free_no_invoice_logic_only');});
test('unconfirmed payment stops',()=>{const i=base();i.paymentConfirmed=false;
 assert.equal(checkInvoice(i).reason,'invoice_requires_confirmed_payment');});
test('line items must equal paid',()=>{const i=base();i.lineItems[0].cents=1400;
 assert.equal(checkInvoice(i).reason,'line_items_must_equal_paid');});
test('duplicate invoice no stops',()=>{const i=base();i.invoiceNo='INV-0';
 assert.equal(checkInvoice(i).reason,'invoice_no_duplicated');});
test('issue window expired named',()=>{const i=base();i.now=D(40);
 assert.equal(checkInvoice(i).decision,'invoice_window_expired_logic_only');});
test('void needs two people and reason',()=>{const i=base();
 i.voidRequest={requestedBy:'a',approvedBy:'a',reason:'wrong amount issued'};
 assert.equal(checkInvoice(i).reason,'void_requires_two_people');
 i.voidRequest.approvedBy='b';
 assert.equal(checkInvoice(i).decision,'invoice_void_allowed_logic_only');});
test('placeholder line label stops',()=>{const i=base();i.lineItems[0].label='无';
 assert.equal(checkInvoice(i).reason,'invalid_line_item');});
test('reserved feature escalates',()=>{const i=base();i.feature='matrix_social';
 assert.equal(checkInvoice(i).reason,'platform_reserved_escalate');});
test('policy bans free invoice and duplicates',()=>{
 assert.equal(validateInvoicePolicy({freeTierInvoice:true}).ok,false);
 assert.equal(validateInvoicePolicy({duplicateInvoiceNoAllowed:true}).ok,false);
 assert.equal(validateInvoicePolicy({issueWindowMs:1}).ok,false);
 assert.equal(validateInvoicePolicy({}).configIsDraft,true);});
test('forbidden field by name only',()=>{const i=base();i.lineItems[0].secret='x';
 const r=checkInvoice(i);assert.equal(r.field,'secret');
 assert.equal(JSON.stringify(r).includes('"x"'),false);});
test('multi line sum derived',()=>{const i=base();
 i.lineItems=[{label:'membership fee',cents:1200},{label:'tax amount',cents:300}];
 const r=checkInvoice(i);assert.equal(r.derived.lineCount,2);assert.equal(r.derived.totalCents,1500);});
