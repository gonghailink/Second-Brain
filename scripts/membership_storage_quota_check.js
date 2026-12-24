'use strict';
/** membership_storage_quota_check.js — 会员存储配额判定判定
 * （纯逻辑，图纸行:会员系统真接线）
 * 专管存储配额：四档容量派生用量率、预警线、超额只读不删数据、降档超额保留。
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
    price:null, sellable:0, storageQuotaDelivered:false,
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
  sellable:0, storageQuotaDelivered:false, flipsTrueNumber:false,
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

const TIER_QUOTA_MB={free:4,entry:300,medium:1024,advanced:10240};
const DEFAULT_WARN_PCT=80;
function validateStorageQuotaPolicy(p={}){
  const errors=[];
  if(p.overQuotaDeletesData) errors.push('over_quota_must_retain_data');
  if(p.overQuotaAllowsUpload) errors.push('over_quota_must_block_upload');
  if(p.reservedMayReadOn) errors.push('platform_reserved_must_read_off');
  const cfg={warnPct:DEFAULT_WARN_PCT};
  if(p.warnPct!==undefined){
    if(!Number.isInteger(p.warnPct)||p.warnPct<50||p.warnPct>99)
      errors.push('warnPct_out_of_config_range'); else cfg.warnPct=p.warnPct;
  }
  return {ok:errors.length===0,errors,...cfg,configIsDraft:true,
    price:null,sellable:0,storageQuotaDelivered:false,matrixSocial:'OFF_RESERVED'};
}
function checkStorageQuota(input={}){
  const g=gate(input); if(g) return g;
  const policy=validateStorageQuotaPolicy(input.policy);
  if(!policy.ok) return stop('policy_invalid',{errors:policy.errors});
  const base=baseOf(input);
  const quotaMB=TIER_QUOTA_MB[input.tier];
  if(quotaMB===undefined) return stop('unknown_tier');
  if(!Number.isInteger(input.usedMBx100)||input.usedMBx100<0)
    return stop('used_must_be_nonnegative_integer_centi_mb');
  const usedMB=input.usedMBx100/100;
  const usedPct=Math.round(usedMB/quotaMB*10000)/100;
  const derived={quotaMB,usedMB,usedPct,uploadAllowed:usedMB<quotaMB,
    accessWhenOver:'read_only_data_retained'};
  if(usedMB>=quotaMB)
    return {ok:true,decision:'over_quota_readonly_logic_only',derived,...base};
  if(usedPct>=policy.warnPct)
    return {ok:true,decision:'quota_warning_logic_only',derived,...base};
  return {ok:true,decision:'within_quota_logic_only',derived,...base};
}
module.exports={validateStorageQuotaPolicy,checkStorageQuota,TIER_QUOTA_MB,DEFAULT_WARN_PCT};
