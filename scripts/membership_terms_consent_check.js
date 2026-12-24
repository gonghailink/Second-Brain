'use strict';
/** membership_terms_consent_check.js — 会员条款同意判定
 * （纯逻辑，图纸行:会员系统真接线）
 * 铁律：计数/金额/时长只认派生；草案配置 configIsDraft 不冒充承诺；
 * 平台保留开关 matrix_social 出现即升级停，含管理员 OFF_RESERVED；
 * 凭证字段递归拒绝只报字段名不回显；纯逻辑不真执行不落库不收费，
 * price=null、sellable=0，真数仍会员0/15，对版≠已真接线。 */
const RESERVED_FEATURES=['matrix_social'];
const PLACEHOLDERS=['todo','tbd','n/a','unknown','待定','未知','无'];
const FORBIDDEN_FIELDS=['apiKey','api_key','keyValue','password','secret','token','authorization','bearer','credential','privateKey','seedPhrase','cookie','sessionId','cardNumber','cvv'];
function findForbidden(v,seen=new Set()){if(!v||typeof v!=='object'||seen.has(v))return null;seen.add(v);for(const[k,val]of Object.entries(v)){if(FORBIDDEN_FIELDS.includes(k))return k;const hit=findForbidden(val,seen);if(hit)return hit;}return null;}
function stop(reason,extra){return{ok:false,decision:'stop',reason,charge:0,price:null,sellable:0,termsConsentDelivered:false,flipsTrueNumber:false,dataRetained:true,matrixSocial:'OFF_RESERVED',...(extra||{})};}
function parseTime(v){if(typeof v!=='string')return null;const t=Date.parse(v);return Number.isNaN(t)?null:t;}
function isRealText(v){return typeof v==='string'&&v.trim().length>=4&&!PLACEHOLDERS.includes(v.trim().toLowerCase());}
function baseOf(input){return{userId:input.userId,tier:input.tier,configIsDraft:true,charge:0,price:null,sellable:0,termsConsentDelivered:false,flipsTrueNumber:false,dataRetained:true,matrixSocial:'OFF_RESERVED'};}
function gate(input){const f=findForbidden(input);if(f)return stop('forbidden_field_present',{field:f});if(typeof input.userId!=='string'||!input.userId.trim())return stop('user_id_required');if(RESERVED_FEATURES.includes(input.feature))return stop('platform_reserved_escalate',{feature:input.feature});return null;}

function validateTermsConsentPolicy(p={}){
  const errors=[];
  if(p.precheckedConsent) errors.push('consent_never_prechecked');
  if(p.silentTermsChange) errors.push('terms_change_requires_notice');
  if(p.reservedMayReadOn) errors.push('platform_reserved_must_read_off');
  const cfg={noticeDays:30};
  if(p.noticeDays!==undefined){
    if(!Number.isInteger(p.noticeDays)||p.noticeDays<0||p.noticeDays>365) errors.push('noticeDays_out_of_config_range');
    else cfg.noticeDays=p.noticeDays;
  }
  return {ok:errors.length===0,errors,...cfg,configIsDraft:true,price:null,sellable:0,termsConsentDelivered:false,matrixSocial:'OFF_RESERVED'};
}
function checkTermsConsent(input={}){
  const g=gate(input); if(g) return g;
  const policy=validateTermsConsentPolicy(input.policy);
  if(!policy.ok) return stop('policy_invalid',{errors:policy.errors});
  const now=parseTime(input.now); if(now===null) return stop('invalid_now');
  const base=baseOf(input);

  if(!isRealText(input.termsVersion)) return stop('terms_version_required');
  if(input.prechecked===true) return stop('consent_never_prechecked');
  const derived={termsVersion:input.termsVersion};
  if(input.acceptedVersion===input.termsVersion&&input.explicitAccept===true)
    return {ok:true,decision:'terms_consent_recorded_logic_only',derived,...base};
  if(input.materialChange===true){
    const notice=parseTime(input.noticeAt); if(notice===null) return stop('terms_change_notice_required');
    if(now<notice+policy.noticeDays*24*3600*1000)
      return {ok:true,decision:'terms_notice_period_logic_only',derived:{...derived,effectiveAt:new Date(notice+policy.noticeDays*24*3600*1000).toISOString()},...base};
  }
  return {ok:true,decision:'terms_consent_pending_logic_only',derived,...base};
}
module.exports={validateTermsConsentPolicy,checkTermsConsent};
