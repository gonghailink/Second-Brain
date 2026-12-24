'use strict';
/** membership_invoice_check.js — 会员发票开具判定
 * （纯逻辑，图纸行:会员系统真接线）
 * 专管付费会员发票：免费档不开票、明细合计须等于实付、发票号防重、开票时限、作废双人。
 * 铁律：
 *  - 计数/金额/时长只认派生，自报对不上即停；
 *  - 草案配置可配置，configIsDraft 不冒充承诺；
 *  - 平台保留开关 matrix_social 出现即升级停，
 *    含管理员，矩阵社交仍 OFF_RESERVED；
 *  - 凭证字段递归拒绝只报字段名不回显；
 *  - 纯逻辑只判定，不真执行不落库不收费，
 *    price=null、sellable=0，真数仍会员0/15，
 *    对版≠已真接线≠宿主已真执行。 */
const RESERVED_FEATURES = ['matrix_social'];
const PLACEHOLDERS = ['todo','tbd','n/a','unknown','待定','未知','无'];
const FORBIDDEN_FIELDS = ['apiKey','api_key','keyValue','password',
  'secret','token','authorization','bearer','credential',
  'privateKey','seedPhrase','cookie','sessionId','cardNumber','cvv'];
function findForbidden(v, seen = new Set()) {
  if (!v || typeof v !== 'object' || seen.has(v)) return null;
  seen.add(v);
  for (const [k, val] of Object.entries(v)) {
    if (FORBIDDEN_FIELDS.includes(k)) return k;
    const hit = findForbidden(val, seen);
    if (hit) return hit;
  }
  return null;
}
function stop(reason, extra) {
  return { ok:false, decision:'stop', reason, charge:0,
    price:null, sellable:0, invoiceDelivered:false,
    flipsTrueNumber:false, dataRetained:true,
    matrixSocial:'OFF_RESERVED', ...(extra||{}) };
}
function parseTime(v){ if(typeof v!=='string') return null;
  const t=Date.parse(v); return Number.isNaN(t)?null:t; }
function isRealText(v){ return typeof v==='string' &&
  v.trim().length>=4 &&
  !PLACEHOLDERS.includes(v.trim().toLowerCase()); }
function baseOf(input){ return { userId:input.userId,
  tier:input.tier, configIsDraft:true, charge:0, price:null,
  sellable:0, invoiceDelivered:false, flipsTrueNumber:false,
  dataRetained:true, matrixSocial:'OFF_RESERVED' }; }
function gate(input){
  const forbidden=findForbidden(input);
  if(forbidden) return stop('forbidden_field_present',{field:forbidden});
  if(typeof input.userId!=='string'||!input.userId.trim())
    return stop('user_id_required');
  if(RESERVED_FEATURES.includes(input.feature))
    return stop('platform_reserved_escalate',{feature:input.feature});
  return null;
}

const DEFAULT_ISSUE_WINDOW_MS = 30*24*3600*1000;
function validateInvoicePolicy(p={}){
  const errors=[];
  if(p.freeTierInvoice) errors.push('free_tier_no_invoice');
  if(p.duplicateInvoiceNoAllowed) errors.push('invoice_no_must_be_unique');
  if(p.reservedMayReadOn) errors.push('platform_reserved_must_read_off');
  const cfg={issueWindowMs:DEFAULT_ISSUE_WINDOW_MS};
  if(p.issueWindowMs!==undefined){
    if(!Number.isInteger(p.issueWindowMs)||p.issueWindowMs<24*3600*1000||p.issueWindowMs>365*24*3600*1000)
      errors.push('issueWindowMs_out_of_config_range');
    else cfg.issueWindowMs=p.issueWindowMs;
  }
  return {ok:errors.length===0,errors,...cfg,configIsDraft:true,
    price:null,sellable:0,invoiceDelivered:false,matrixSocial:'OFF_RESERVED'};
}
function checkInvoice(input={}){
  const g=gate(input); if(g) return g;
  const policy=validateInvoicePolicy(input.policy);
  if(!policy.ok) return stop('policy_invalid',{errors:policy.errors});
  const now=parseTime(input.now); if(now===null) return stop('invalid_now');
  const base=baseOf(input);
  if(input.tier==='free'||input.paidCents===0)
    return {ok:true,decision:'free_no_invoice_logic_only',derived:{totalCents:0},...base};
  if(input.paymentConfirmed!==true) return stop('invoice_requires_confirmed_payment');
  if(!Number.isInteger(input.paidCents)||input.paidCents<=0)
    return stop('paid_cents_must_be_positive_integer');
  if(typeof input.invoiceNo!=='string'||!input.invoiceNo.trim())
    return stop('invoice_no_required');
  if(Array.isArray(input.existingInvoiceNos)&&input.existingInvoiceNos.includes(input.invoiceNo))
    return stop('invoice_no_duplicated');
  if(!Array.isArray(input.lineItems)||input.lineItems.length===0)
    return stop('line_items_required');
  let sum=0;
  for(const li of input.lineItems){
    if(!li||!isRealText(li.label)||!Number.isInteger(li.cents)||li.cents<0)
      return stop('invalid_line_item');
    sum+=li.cents;
  }
  if(sum!==input.paidCents) return stop('line_items_must_equal_paid',{derived:{sumCents:sum}});
  const paymentAt=parseTime(input.paymentAt);
  if(paymentAt===null||paymentAt>now) return stop('invalid_payment_time');
  const derived={totalCents:sum,lineCount:input.lineItems.length,
    issueDeadline:new Date(paymentAt+policy.issueWindowMs).toISOString()};
  if(input.voidRequest){
    const v=input.voidRequest;
    if(!v.requestedBy||!v.approvedBy||v.requestedBy===v.approvedBy)
      return stop('void_requires_two_people');
    if(!isRealText(v.reason)) return stop('void_reason_required');
    return {ok:true,decision:'invoice_void_allowed_logic_only',derived,...base};
  }
  if(now>paymentAt+policy.issueWindowMs)
    return {ok:true,decision:'invoice_window_expired_logic_only',derived,...base};
  return {ok:true,decision:'invoice_ready_logic_only',derived,...base};
}
module.exports={validateInvoicePolicy,checkInvoice,DEFAULT_ISSUE_WINDOW_MS};
