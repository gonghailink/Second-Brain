#!/usr/bin/env node
'use strict';
const fs=require('fs'),path=require('path'),crypto=require('crypto');
const S=require('../../code/settlement_check.js');
function load(p){try{return JSON.parse(fs.readFileSync(p,'utf8'))}catch{return{orders:{},balances:{platform:0},history:[]}}}
function save(p,l){const t=p+'.tmp';fs.writeFileSync(t,JSON.stringify(l,null,2));const fd=fs.openSync(t,'r');fs.fsyncSync(fd);fs.closeSync(fd);fs.renameSync(t,p)}
function bal(l,id){if(!l.balances[id])l.balances[id]={frozen:0,released:0,debt:0};return l.balances[id]}
function sell(p,input){const l=load(p);if(l.orders[input.orderId])return{decision:'already_settled',ledgerUnchanged:true};
 const v=S.checkSettlementIntent(input);if(!v.ok)return v;
 l.orders[input.orderId]={...input,platformCents:v.platformCents,developerCents:v.developerCents,rateSnapshot:v.rateSnapshot,holdDays:v.holdDays,releaseAt:v.releaseAt,status:v.status,refundedCents:0};
 l.balances.platform+=v.platformCents;bal(l,input.sellerId).frozen+=v.developerCents;
 l.history.push({event:'settled_frozen',orderId:input.orderId,at:input.paidAt});save(p,l);return{...v,decision:'settled'}}
function release(p,orderId,nowAt,minPayoutCents){const l=load(p),o=l.orders[orderId];if(!o)return{decision:'stop',reason:'order_not_found'};
 if(o.status==='released')return{decision:'already_released'};
 const v=S.checkReleaseIntent({orderId,developerCents:o.developerCents-(o.refundedDeveloperCents||0),minPayoutCents,paidAt:o.paidAt,nowAt,rateSnapshot:o.rateSnapshot,holdDays:o.holdDays});
 if(v.decision!=='release_intent')return v;
 const amt=v.releasableCents,b=bal(l,o.sellerId);b.frozen-=amt;b.released+=amt;o.status='released';o.releasedCents=amt;
 l.history.push({event:'released',orderId,at:nowAt,amountCents:amt});save(p,l);return{decision:'released',amountCents:amt}}
function refund(p,orderId,refundCents,at){const l=load(p),o=l.orders[orderId];if(!o)return{decision:'stop',reason:'order_not_found'};
 const released=o.status==='released';
 const v=S.checkRefundClawback({orderId,grossCents:o.grossCents,refundCents,rateSnapshot:o.rateSnapshot,holdDays:o.holdDays,alreadyReleased:released});
 if(!v.ok)return v;
 l.balances.platform-=v.platformClawbackCents;const b=bal(l,o.sellerId);
 if(released){b.debt+=v.developerClawbackCents}else{b.frozen-=v.developerClawbackCents}
 o.refundedCents=(o.refundedCents||0)+refundCents;o.refundedDeveloperCents=(o.refundedDeveloperCents||0)+v.developerClawbackCents;
 if(o.refundedCents>=o.grossCents)o.status='refunded_full';
 l.history.push({event:'refund_clawback',orderId,at,refundCents,platformClawbackCents:v.platformClawbackCents,developerClawbackCents:v.developerClawbackCents,source:v.clawbackSource});
 save(p,l);return{...v,decision:'refund_executed'}}
module.exports={sell,release,refund,load};
