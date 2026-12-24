'use strict';
/** membership_refund_check.js — 会员退款判定判定
 * （纯逻辑，图纸行:会员系统真接线）
 * 专管退款：窗口内全额、窗口外按未用比例派生、累计退款不超实付、只退原支付方式。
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
    price:null, sellable:0, refundDelivered:false,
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
  sellable:0, refundDelivered:false, flipsTrueNumber:false,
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

const DEFAULT_FULL_WINDOW_MS=14*24*3600*1000;
function validateRefundPolicy(p={}){
  const errors=[];
  if(p.refundToOtherMethod) errors.push('refund_must_go_to_original_method');
  if(p.refundExceedsPaid) errors.push('refund_must_not_exceed_paid');
  if(p.reservedMayReadOn) errors.push('platform_reserved_must_read_off');
  const cfg={fullWindowMs:DEFAULT_FULL_WINDOW_MS};
  if(p.fullWindowMs!==undefined){
    if(!Number.isInteger(p.fullWindowMs)||p.fullWindowMs<0||p.fullWindowMs>90*24*3600*1000)
      errors.push('fullWindowMs_out_of_config_range');
    else cfg.fullWindowMs=p.fullWindowMs;
  }
  return {ok:errors.length===0,errors,...cfg,configIsDraft:true,
    price:null,sellable:0,refundDelivered:false,matrixSocial:'OFF_RESERVED'};
}
function checkRefund(input={}){
  const g=gate(input); if(g) return g;
  const policy=validateRefundPolicy(input.policy);
  if(!policy.ok) return stop('policy_invalid',{errors:policy.errors});
  const now=parseTime(input.now); if(now===null) return stop('invalid_now');
  const base=baseOf(input);
  if(input.tier==='free'||input.paidCents===0)
    return {ok:true,decision:'free_nothing_to_refund_logic_only',derived:{refundCents:0},...base};
  if(!Number.isInteger(input.paidCents)||input.paidCents<=0)
    return stop('paid_cents_must_be_positive_integer');
  const already=input.alreadyRefundedCents===undefined?0:input.alreadyRefundedCents;
  if(!Number.isInteger(already)||already<0||already>input.paidCents)
    return stop('already_refunded_out_of_range');
  if(input.refundMethod!=='original') return stop('refund_must_go_to_original_method');
  const paidAt=parseTime(input.paidAt), expiresAt=parseTime(input.expiresAt);
  if(paidAt===null||expiresAt===null||expiresAt<=paidAt||paidAt>now)
    return stop('invalid_refund_period');
  const totalMs=expiresAt-paidAt;
  const usedMs=Math.min(Math.max(now-paidAt,0),totalMs);
  const withinFull=now-paidAt<=policy.fullWindowMs;
  const gross=withinFull?input.paidCents:
    Math.floor(input.paidCents*(totalMs-usedMs)/totalMs);
  const refundCents=Math.max(0,Math.min(gross,input.paidCents-already));
  const derived={refundCents,alreadyRefundedCents:already,
    usedRatio:Math.round(usedMs/totalMs*10000)/10000,withinFullWindow:withinFull};
  if(refundCents===0)
    return {ok:true,decision:'refund_exhausted_logic_only',derived,...base};
  return {ok:true,decision:withinFull?'full_refund_allowed_logic_only':
    'prorated_refund_allowed_logic_only',derived,...base};
}
module.exports={validateRefundPolicy,checkRefund,DEFAULT_FULL_WINDOW_MS};
