'use strict';
/** membership_coupon_check.js — 会员优惠券判定判定
 * （纯逻辑，图纸行:会员系统真接线）
 * 专管优惠券：折扣上限草案、过期/已用点名、不可叠加、免费档不用券、应付派生。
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
    price:null, sellable:0, couponDelivered:false,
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
  sellable:0, couponDelivered:false, flipsTrueNumber:false,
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

const DEFAULT_MAX_DISCOUNT_PCT=90;
function validateCouponPolicy(p={}){
  const errors=[];
  if(p.stackable) errors.push('coupon_must_not_stack');
  if(p.freeTierCoupon) errors.push('free_tier_no_coupon');
  if(p.reservedMayReadOn) errors.push('platform_reserved_must_read_off');
  const cfg={maxDiscountPct:DEFAULT_MAX_DISCOUNT_PCT};
  if(p.maxDiscountPct!==undefined){
    if(!Number.isInteger(p.maxDiscountPct)||p.maxDiscountPct<1||p.maxDiscountPct>99)
      errors.push('maxDiscountPct_out_of_config_range'); else cfg.maxDiscountPct=p.maxDiscountPct;
  }
  return {ok:errors.length===0,errors,...cfg,configIsDraft:true,
    price:null,sellable:0,couponDelivered:false,matrixSocial:'OFF_RESERVED'};
}
function checkCoupon(input={}){
  const g=gate(input); if(g) return g;
  const policy=validateCouponPolicy(input.policy);
  if(!policy.ok) return stop('policy_invalid',{errors:policy.errors});
  const now=parseTime(input.now); if(now===null) return stop('invalid_now');
  const base=baseOf(input);
  if(input.tier==='free')
    return {ok:true,decision:'free_no_coupon_logic_only',derived:{discountCents:0},...base};
  if(typeof input.couponHash!=='string'||!/^[0-9a-f]{64}$/.test(input.couponHash))
    return stop('coupon_hash_must_be_64hex');
  if(!Number.isInteger(input.listCents)||input.listCents<=0)
    return stop('list_cents_must_be_positive_integer');
  if(!Number.isInteger(input.discountPct)||input.discountPct<1)
    return stop('discount_pct_must_be_positive_integer');
  if(input.discountPct>policy.maxDiscountPct)
    return stop('discount_exceeds_cap',{derived:{maxDiscountPct:policy.maxDiscountPct}});
  if(input.alreadyRedeemed===true)
    return {ok:true,decision:'coupon_already_redeemed_logic_only',derived:{},...base};
  const expiresAt=parseTime(input.expiresAt);
  if(expiresAt===null) return stop('invalid_coupon_expiry');
  if(now>expiresAt)
    return {ok:true,decision:'coupon_expired_logic_only',derived:{},...base};
  const discountCents=Math.floor(input.listCents*input.discountPct/100);
  const derived={discountCents,payableCents:input.listCents-discountCents,stackable:false};
  return {ok:true,decision:'coupon_applied_logic_only',derived,...base};
}
module.exports={validateCouponPolicy,checkCoupon,DEFAULT_MAX_DISCOUNT_PCT};
