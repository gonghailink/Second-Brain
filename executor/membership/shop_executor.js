'use strict';
// 商店下单执行器:判定复用 shop_logic.validatePurchaseIntent,不另造。
// 价格暂定可配置(15/35/70草案),paymentOpen由调用方显式传入;不真扣款,
// paid只认模拟 payment_confirmed 事件,履约只产出激活事件记录交会员执行器。
const fs=require('fs'),path=require('path'),crypto=require('crypto');
const {validatePurchaseIntent,expiryDate}=require('../../code/shop_logic.js');
const PRICES_DRAFT=Object.freeze({entry:15,medium:35,advanced:70}); // 暂定可配置,非承诺
function load(p){try{return JSON.parse(fs.readFileSync(p,'utf8'))}catch{return{orders:{},history:[]}}}
function save(p,l){const t=p+'.tmp';fs.writeFileSync(t,JSON.stringify(l,null,2));const fd=fs.openSync(t,'r');fs.fsyncSync(fd);fs.closeSync(fd);fs.renameSync(t,p)}
function sha(p){try{return crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex')}catch{return null}}
function placeOrder(ledgerPath,{orderId,userId,currentTierId,targetTierId,durationMonths,isAdmin=false,paymentOpen=false,prices=PRICES_DRAFT,at}={}){
  const l=load(ledgerPath);
  if(l.orders[orderId])return{ok:true,status:'already_placed',order:l.orders[orderId]};
  const v=validatePurchaseIntent({currentTierId,targetTierId,durationMonths,isAdmin,paymentOpen,monthlyPrice:prices[targetTierId]});
  if(!v.ok)return{ok:false,status:'stop',reason:v.reason};
  const order={orderId,userId,from:currentTierId,to:targetTierId,durationMonths,amount:v.intent.amount,currency:'USD',priceIsDraft:true,state:'pending_payment',placedAt:at,expiryIfPaid:expiryDate(at.slice(0,10),durationMonths)};
  l.orders[orderId]=order;l.history.push({event:'order_placed',orderId,at});save(ledgerPath,l);
  return{ok:true,status:'pending_payment',order};
}
function confirmPayment(ledgerPath,{orderId,paymentEvent,at}={}){
  const l=load(ledgerPath);const o=l.orders[orderId];
  if(!o)return{ok:false,status:'stop',reason:'unknown_order'};
  if(o.state==='fulfilled')return{ok:true,status:'already_fulfilled',order:o};
  if(paymentEvent!=='payment_confirmed')return{ok:false,status:'stop',reason:'payment_not_confirmed'};
  o.state='fulfilled';o.paidAt=at;
  o.activationEvent={type:'payment_confirmed',orderId,activationId:'act-'+orderId,tier:o.to,expiresAt:o.expiryIfPaid};
  l.history.push({event:'payment_confirmed_fulfilled',orderId,at});save(ledgerPath,l);
  return{ok:true,status:'fulfilled',order:o};
}
function cancelOrder(ledgerPath,{orderId,at}={}){
  const l=load(ledgerPath);const o=l.orders[orderId];
  if(!o)return{ok:false,status:'stop',reason:'unknown_order'};
  if(o.state!=='pending_payment')return{ok:false,status:'stop',reason:'not_cancellable_'+o.state};
  o.state='cancelled';l.history.push({event:'order_cancelled',orderId,at});save(ledgerPath,l);
  return{ok:true,status:'cancelled',order:o};
}
module.exports={placeOrder,confirmPayment,cancelOrder,load,sha,PRICES_DRAFT};
