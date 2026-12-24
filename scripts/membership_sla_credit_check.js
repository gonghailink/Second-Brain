'use strict';
/** membership_sla_credit_check.js — 会员SLA抵扣判定（纯逻辑，图纸行:会员系统真接线）
 * 铁律：计数/时长/金额只认派生；草案配置 configIsDraft 不冒充承诺；
 * 平台保留开关 matrix_social 出现即升级停（含管理员 OFF_RESERVED）；
 * 凭证字段递归拒绝只报字段名不回显；纯逻辑不真执行不落库不收费，
 * price=null、sellable=0，真数仍会员0/15，对版≠已真接线。 */
const RESERVED_FEATURES=['matrix_social'];
const PLACEHOLDERS=['todo','tbd','n/a','unknown','待定','未知','无'];
const FORBIDDEN_FIELDS=['apiKey','api_key','keyValue','password','secret','token','authorization','bearer','credential','privateKey','seedPhrase','cookie','sessionId','cardNumber','cvv','recoveryCode','otpCode','verificationCode'];
function findForbidden(v,seen=new Set()){if(!v||typeof v!=='object'||seen.has(v))return null;seen.add(v);for(const[k,val]of Object.entries(v)){if(FORBIDDEN_FIELDS.includes(k))return k;const h=findForbidden(val,seen);if(h)return h;}return null;}
function stop(reason,extra){return{ok:false,decision:'stop',reason,charge:0,price:null,sellable:0,slaCreditDelivered:false,flipsTrueNumber:false,dataRetained:true,matrixSocial:'OFF_RESERVED',...(extra||{})};}
function parseTime(v){if(typeof v!=='string')return null;const t=Date.parse(v);return Number.isNaN(t)?null:t;}
function isRealText(v){return typeof v==='string'&&v.trim().length>=4&&!PLACEHOLDERS.includes(v.trim().toLowerCase());}
function isHash(v){return typeof v==='string'&&/^[0-9a-f]{64}$/.test(v);}
function baseOf(input){return{userId:input.userId,tier:input.tier,configIsDraft:true,charge:0,price:null,sellable:0,slaCreditDelivered:false,flipsTrueNumber:false,dataRetained:true,matrixSocial:'OFF_RESERVED'};}
function gate(input){const f=findForbidden(input);if(f)return stop('forbidden_field_present',{field:f});if(typeof input.userId!=='string'||!input.userId.trim())return stop('user_id_required');if(RESERVED_FEATURES.includes(input.feature))return stop('platform_reserved_escalate',{feature:input.feature});return null;}
const TIERS=['free','entry','medium','advanced'];

function validateSlaCreditPolicy(p={}){const errors=[];
 if(p.cashPayoutAllowed)errors.push('sla_credit_no_cash_payout');
 if(p.claimWindowUnlimited)errors.push('sla_credit_claim_window_must_be_capped');
 if(p.reservedMayReadOn)errors.push('platform_reserved_must_read_off');
 const cfg={targetUptimePercent:99.9,claimWindowDays:30};
 if(p.targetUptimePercent!==undefined){if(typeof p.targetUptimePercent!=='number'||p.targetUptimePercent<90||p.targetUptimePercent>100)errors.push('targetUptimePercent_out_of_config_range');else cfg.targetUptimePercent=p.targetUptimePercent;}
 if(p.claimWindowDays!==undefined){if(!Number.isInteger(p.claimWindowDays)||p.claimWindowDays<1||p.claimWindowDays>365)errors.push('claimWindowDays_out_of_config_range');else cfg.claimWindowDays=p.claimWindowDays;}
 return{ok:errors.length===0,errors,...cfg,configIsDraft:true,price:null,sellable:0,slaCreditDelivered:false,matrixSocial:'OFF_RESERVED'};}
function checkSlaCredit(input={}){const g=gate(input);if(g)return g;
 const policy=validateSlaCreditPolicy(input.policy);if(!policy.ok)return stop('policy_invalid',{errors:policy.errors});
 const now=parseTime(input.now);if(now===null)return stop('invalid_now');const base=baseOf(input);
 if(input.tier==='free')return stop('sla_credit_paid_tier_only');
 if(!Number.isInteger(input.periodMinutes)||input.periodMinutes<=0)return stop('period_invalid');
 if(!Number.isInteger(input.downtimeMinutes)||input.downtimeMinutes<0||input.downtimeMinutes>input.periodMinutes)return stop('downtime_out_of_range');
 const periodEndsAt=parseTime(input.periodEndsAt);if(periodEndsAt===null)return stop('period_end_required');
 if(now>periodEndsAt+policy.claimWindowDays*24*3600*1000)return stop('claim_window_expired');
 const uptime=Math.round((1-input.downtimeMinutes/input.periodMinutes)*10000)/100;
 const creditPercent=uptime>=policy.targetUptimePercent?0:uptime>=99?10:uptime>=95?25:50;
 const derived={uptimePercent:uptime,creditPercent,cashPayout:false,appliesToNextPeriod:true};
 return{ok:true,decision:creditPercent>0?'sla_credit_ready_logic_only':'sla_met_no_credit',derived,...base};}
module.exports={validateSlaCreditPolicy,checkSlaCredit};
