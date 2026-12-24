'use strict';
/** membership_budget_cap_check.js — 会员预算上限判定
 * （纯逻辑，图纸行:会员系统真接线）
 * 专管月度消费预算上限：上限派生剩余额度、超限停非必需、必需功能不误停、免费档恒0。
 * 铁律：计数/金额/时长只认派生；草案配置 configIsDraft 不冒充承诺；
 * 平台保留开关 matrix_social 出现即升级停（含管理员 OFF_RESERVED）；
 * 凭证字段递归拒绝只报字段名不回显；纯逻辑不真执行不落库不收费，
 * price=null、sellable=0，真数仍会员0/15，对版≠已真接线。 */
const RESERVED_FEATURES=['matrix_social'];
const PLACEHOLDERS=['todo','tbd','n/a','unknown','待定','未知','无'];
const FORBIDDEN_FIELDS=['apiKey','api_key','keyValue','password','secret','token','authorization','bearer','credential','privateKey','seedPhrase','cookie','sessionId','cardNumber','cvv','recoveryCode','otpCode','verificationCode'];
function findForbidden(v,seen=new Set()){if(!v||typeof v!=='object'||seen.has(v))return null;seen.add(v);for(const[k,val]of Object.entries(v)){if(FORBIDDEN_FIELDS.includes(k))return k;const h=findForbidden(val,seen);if(h)return h;}return null;}
function stop(reason,extra){return{ok:false,decision:'stop',reason,charge:0,price:null,sellable:0,budgetCapDelivered:false,flipsTrueNumber:false,dataRetained:true,matrixSocial:'OFF_RESERVED',...(extra||{})};}
function parseTime(v){if(typeof v!=='string')return null;const t=Date.parse(v);return Number.isNaN(t)?null:t;}
function isRealText(v){return typeof v==='string'&&v.trim().length>=4&&!PLACEHOLDERS.includes(v.trim().toLowerCase());}
function isHash(v){return typeof v==='string'&&/^[0-9a-f]{64}$/.test(v);}
function baseOf(input){return{userId:input.userId,tier:input.tier,configIsDraft:true,charge:0,price:null,sellable:0,budgetCapDelivered:false,flipsTrueNumber:false,dataRetained:true,matrixSocial:'OFF_RESERVED'};}
function gate(input){const f=findForbidden(input);if(f)return stop('forbidden_field_present',{field:f});if(typeof input.userId!=='string'||!input.userId.trim())return stop('user_id_required');if(RESERVED_FEATURES.includes(input.feature))return stop('platform_reserved_escalate',{feature:input.feature});return null;}

function validateBudgetCapPolicy(p={}){const errors=[];
 if(p.essentialMayBlock)errors.push('budget_cap_must_not_block_essential');
 if(p.overCapChargeAllowed)errors.push('budget_cap_no_over_cap_charge');
 if(p.reservedMayReadOn)errors.push('platform_reserved_must_read_off');
 const cfg={warnPercent:80};
 if(p.warnPercent!==undefined){if(!Number.isInteger(p.warnPercent)||p.warnPercent<1||p.warnPercent>100)errors.push('warnPercent_out_of_config_range');else cfg.warnPercent=p.warnPercent;}
 return{ok:errors.length===0,errors,...cfg,configIsDraft:true,price:null,sellable:0,budgetCapDelivered:false,matrixSocial:'OFF_RESERVED'};}
function checkBudgetCap(input={}){const g=gate(input);if(g)return g;
 const policy=validateBudgetCapPolicy(input.policy);if(!policy.ok)return stop('policy_invalid',{errors:policy.errors});
 const base=baseOf(input);
 if(input.tier==='free')return{ok:true,decision:'free_budget_zero_logic_only',derived:{capCents:0,spentCents:0,remainingCents:0},...base};
 if(!Number.isInteger(input.capCents)||input.capCents<=0)return stop('cap_cents_must_be_positive_integer');
 if(!Number.isInteger(input.spentCents)||input.spentCents<0)return stop('spent_cents_invalid');
 if(!Number.isInteger(input.requestCents)||input.requestCents<=0)return stop('request_cents_must_be_positive_integer');
 const remainingCents=input.capCents-input.spentCents;
 const usedPercent=Math.floor(input.spentCents*100/input.capCents);
 const derived={remainingCents,usedPercent,warn:usedPercent>=policy.warnPercent};
 if(input.requestCents>remainingCents&&input.essential!==true)return stop('budget_cap_exceeded',{derived});
 return{ok:true,decision:input.essential===true&&input.requestCents>remainingCents?'essential_allowed_over_cap_logic_only':'budget_within_cap_logic_only',derived,...base};}
module.exports={validateBudgetCapPolicy,checkBudgetCap};
