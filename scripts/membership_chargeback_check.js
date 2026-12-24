'use strict';
/** membership_chargeback_check.js — 会员拒付处理判定
 * （纯逻辑，图纸行:会员系统真接线）
 * 铁律：计数/金额/时长只认派生；草案配置 configIsDraft 不冒充承诺；
 * 平台保留开关 matrix_social 出现即升级停，含管理员 OFF_RESERVED；
 * 凭证字段递归拒绝只报字段名不回显；纯逻辑不真执行不落库不收费，
 * price=null、sellable=0，真数仍会员0/15，对版≠已真接线。 */
const RESERVED_FEATURES=['matrix_social'];
const PLACEHOLDERS=['todo','tbd','n/a','unknown','待定','未知','无'];
const FORBIDDEN_FIELDS=['apiKey','api_key','keyValue','password','secret','token','authorization','bearer','credential','privateKey','seedPhrase','cookie','sessionId','cardNumber','cvv'];
function findForbidden(v,seen=new Set()){if(!v||typeof v!=='object'||seen.has(v))return null;seen.add(v);for(const[k,val]of Object.entries(v)){if(FORBIDDEN_FIELDS.includes(k))return k;const hit=findForbidden(val,seen);if(hit)return hit;}return null;}
function stop(reason,extra){return{ok:false,decision:'stop',reason,charge:0,price:null,sellable:0,chargebackDelivered:false,flipsTrueNumber:false,dataRetained:true,matrixSocial:'OFF_RESERVED',...(extra||{})};}
function parseTime(v){if(typeof v!=='string')return null;const t=Date.parse(v);return Number.isNaN(t)?null:t;}
function isRealText(v){return typeof v==='string'&&v.trim().length>=4&&!PLACEHOLDERS.includes(v.trim().toLowerCase());}
function baseOf(input){return{userId:input.userId,tier:input.tier,configIsDraft:true,charge:0,price:null,sellable:0,chargebackDelivered:false,flipsTrueNumber:false,dataRetained:true,matrixSocial:'OFF_RESERVED'};}
function gate(input){const f=findForbidden(input);if(f)return stop('forbidden_field_present',{field:f});if(typeof input.userId!=='string'||!input.userId.trim())return stop('user_id_required');if(RESERVED_FEATURES.includes(input.feature))return stop('platform_reserved_escalate',{feature:input.feature});return null;}

function validateChargebackPolicy(p={}){
  const errors=[];
  if(p.autoBanOnFirst) errors.push('no_auto_ban_first_chargeback');
  if(p.deleteDataOnChargeback) errors.push('data_retained_on_chargeback');
  if(p.reservedMayReadOn) errors.push('platform_reserved_must_read_off');
  const cfg={evidenceDays:14};
  if(p.evidenceDays!==undefined){
    if(!Number.isInteger(p.evidenceDays)||p.evidenceDays<1||p.evidenceDays>90) errors.push('evidenceDays_out_of_config_range');
    else cfg.evidenceDays=p.evidenceDays;
  }
  return {ok:errors.length===0,errors,...cfg,configIsDraft:true,price:null,sellable:0,chargebackDelivered:false,matrixSocial:'OFF_RESERVED'};
}
function checkChargeback(input={}){
  const g=gate(input); if(g) return g;
  const policy=validateChargebackPolicy(input.policy);
  if(!policy.ok) return stop('policy_invalid',{errors:policy.errors});
  const now=parseTime(input.now); if(now===null) return stop('invalid_now');
  const base=baseOf(input);

  if(!Number.isInteger(input.amountCents)||input.amountCents<=0) return stop('amount_must_be_positive_integer');
  if(!isRealText(input.caseId)) return stop('case_id_required');
  const opened=parseTime(input.openedAt); if(opened===null||opened>now) return stop('invalid_opened_time');
  const derived={amountCents:input.amountCents,evidenceDeadline:new Date(opened+policy.evidenceDays*24*3600*1000).toISOString()};
  if(input.resolution==='won') return {ok:true,decision:'chargeback_won_restore_logic_only',derived,...base};
  if(input.resolution==='lost') return {ok:true,decision:'chargeback_lost_downgrade_free_data_retained_logic_only',derived,...base};
  if(now>opened+policy.evidenceDays*24*3600*1000) return {ok:true,decision:'chargeback_evidence_window_expired_logic_only',derived,...base};
  if(input.evidenceSubmitted!==true) return stop('chargeback_evidence_required',{derived});
  return {ok:true,decision:'chargeback_under_review_logic_only',derived,...base};
}
module.exports={validateChargebackPolicy,checkChargeback};
