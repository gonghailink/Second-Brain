'use strict';
/** membership_points_check.js — 会员积分判定判定
 * （纯逻辑，图纸行:会员系统真接线）
 * 专管积分账：余额派生、兑换不超余额、过期积分先扣、不可兑现金、流水防重时序。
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
    price:null, sellable:0, pointsDelivered:false,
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
  sellable:0, pointsDelivered:false, flipsTrueNumber:false,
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

const DEFAULT_POINTS_EXPIRY_MS=365*24*3600*1000;
function validatePointsPolicy(p={}){
  const errors=[];
  if(p.cashConvertible) errors.push('points_must_not_convert_to_cash');
  if(p.negativeBalanceAllowed) errors.push('points_balance_must_not_go_negative');
  if(p.reservedMayReadOn) errors.push('platform_reserved_must_read_off');
  const cfg={pointsExpiryMs:DEFAULT_POINTS_EXPIRY_MS};
  if(p.pointsExpiryMs!==undefined){
    if(!Number.isInteger(p.pointsExpiryMs)||p.pointsExpiryMs<30*24*3600*1000||p.pointsExpiryMs>5*365*24*3600*1000)
      errors.push('pointsExpiryMs_out_of_config_range'); else cfg.pointsExpiryMs=p.pointsExpiryMs;
  }
  return {ok:errors.length===0,errors,...cfg,configIsDraft:true,
    price:null,sellable:0,pointsDelivered:false,matrixSocial:'OFF_RESERVED'};
}
function checkPoints(input={}){
  const g=gate(input); if(g) return g;
  const policy=validatePointsPolicy(input.policy);
  if(!policy.ok) return stop('policy_invalid',{errors:policy.errors});
  const now=parseTime(input.now); if(now===null) return stop('invalid_now');
  const base=baseOf(input);
  if(!Array.isArray(input.entries)) return stop('entries_required');
  const seen=new Set(); let prev=null, earned=0, spent=0, expired=0;
  for(const e of input.entries){
    if(!e||typeof e.id!=='string'||!e.id.trim()) return stop('entry_id_required');
    if(seen.has(e.id)) return stop('entry_id_duplicated');
    seen.add(e.id);
    if(!Number.isInteger(e.points)||e.points<=0) return stop('entry_points_must_be_positive_integer');
    const at=parseTime(e.at);
    if(at===null||at>now) return stop('invalid_entry_time');
    if(prev!==null&&at<=prev) return stop('entries_must_be_strictly_increasing');
    prev=at;
    if(e.kind==='earn'){ earned+=e.points;
      if(now-at>policy.pointsExpiryMs) expired+=e.points; }
    else if(e.kind==='spend') spent+=e.points;
    else return stop('unknown_entry_kind');
  }
  const balance=earned-spent-expired;
  if(balance<0) return stop('points_balance_negative',{derived:{balance}});
  const derived={earned,spent,expired,balance,cashConvertible:false};
  const want=input.spendRequest===undefined?0:input.spendRequest;
  if(!Number.isInteger(want)||want<0) return stop('invalid_spend_request');
  if(want>balance)
    return {ok:true,decision:'insufficient_points_logic_only',derived:{...derived,spendRequest:want},...base};
  return {ok:true,decision:want>0?'points_spend_allowed_logic_only':
    'points_balance_ok_logic_only',derived:{...derived,spendRequest:want},...base};
}
module.exports={validatePointsPolicy,checkPoints,DEFAULT_POINTS_EXPIRY_MS};
