'use strict';
/** membership_cost_alert_check.js — 会员成本告警判定
 * （纯逻辑，图纸行:会员系统真接线）
 * 专管成本阈值告警：阈值派生触发、冷却防刷、必需告警不静默、免费档无成本告警。
 * 铁律：计数/金额/时长只认派生；草案配置 configIsDraft 不冒充承诺；
 * 平台保留开关 matrix_social 出现即升级停（含管理员 OFF_RESERVED）；
 * 凭证字段递归拒绝只报字段名不回显；纯逻辑不真执行不落库不收费，
 * price=null、sellable=0，真数仍会员0/15，对版≠已真接线。 */
const RESERVED_FEATURES=['matrix_social'];
const PLACEHOLDERS=['todo','tbd','n/a','unknown','待定','未知','无'];
const FORBIDDEN_FIELDS=['apiKey','api_key','keyValue','password','secret','token','authorization','bearer','credential','privateKey','seedPhrase','cookie','sessionId','cardNumber','cvv','recoveryCode','otpCode','verificationCode'];
function findForbidden(v,seen=new Set()){if(!v||typeof v!=='object'||seen.has(v))return null;seen.add(v);for(const[k,val]of Object.entries(v)){if(FORBIDDEN_FIELDS.includes(k))return k;const h=findForbidden(val,seen);if(h)return h;}return null;}
function stop(reason,extra){return{ok:false,decision:'stop',reason,charge:0,price:null,sellable:0,costAlertDelivered:false,flipsTrueNumber:false,dataRetained:true,matrixSocial:'OFF_RESERVED',...(extra||{})};}
function parseTime(v){if(typeof v!=='string')return null;const t=Date.parse(v);return Number.isNaN(t)?null:t;}
function isRealText(v){return typeof v==='string'&&v.trim().length>=4&&!PLACEHOLDERS.includes(v.trim().toLowerCase());}
function isHash(v){return typeof v==='string'&&/^[0-9a-f]{64}$/.test(v);}
function baseOf(input){return{userId:input.userId,tier:input.tier,configIsDraft:true,charge:0,price:null,sellable:0,costAlertDelivered:false,flipsTrueNumber:false,dataRetained:true,matrixSocial:'OFF_RESERVED'};}
function gate(input){const f=findForbidden(input);if(f)return stop('forbidden_field_present',{field:f});if(typeof input.userId!=='string'||!input.userId.trim())return stop('user_id_required');if(RESERVED_FEATURES.includes(input.feature))return stop('platform_reserved_escalate',{feature:input.feature});return null;}

function validateCostAlertPolicy(p={}){const errors=[];
 if(p.essentialMaySilence)errors.push('cost_alert_essential_must_not_silence');
 if(p.noCooldownAllowed)errors.push('cost_alert_requires_cooldown');
 if(p.reservedMayReadOn)errors.push('platform_reserved_must_read_off');
 const cfg={cooldownHours:24,thresholdPercent:80};
 if(p.cooldownHours!==undefined){if(!Number.isInteger(p.cooldownHours)||p.cooldownHours<1||p.cooldownHours>720)errors.push('cooldownHours_out_of_config_range');else cfg.cooldownHours=p.cooldownHours;}
 if(p.thresholdPercent!==undefined){if(!Number.isInteger(p.thresholdPercent)||p.thresholdPercent<1||p.thresholdPercent>100)errors.push('thresholdPercent_out_of_config_range');else cfg.thresholdPercent=p.thresholdPercent;}
 return{ok:errors.length===0,errors,...cfg,configIsDraft:true,price:null,sellable:0,costAlertDelivered:false,matrixSocial:'OFF_RESERVED'};}
function checkCostAlert(input={}){const g=gate(input);if(g)return g;
 const policy=validateCostAlertPolicy(input.policy);if(!policy.ok)return stop('policy_invalid',{errors:policy.errors});
 const now=parseTime(input.now);if(now===null)return stop('invalid_now');const base=baseOf(input);
 if(input.tier==='free')return{ok:true,decision:'free_no_cost_alert_logic_only',derived:{usedPercent:0,triggered:false},...base};
 if(!Number.isInteger(input.budgetCents)||input.budgetCents<=0)return stop('budget_cents_must_be_positive_integer');
 if(!Number.isInteger(input.spentCents)||input.spentCents<0)return stop('spent_cents_invalid');
 const usedPercent=Math.floor(input.spentCents*100/input.budgetCents);
 const triggered=usedPercent>=policy.thresholdPercent;
 let cooledDown=true;
 if(input.lastAlertAt!==undefined&&input.lastAlertAt!==null){const last=parseTime(input.lastAlertAt);if(last===null)return stop('last_alert_at_invalid');cooledDown=(now-last)>=policy.cooldownHours*3600*1000;}
 const derived={usedPercent,triggered,cooledDown,shouldSend:triggered&&cooledDown};
 return{ok:true,decision:derived.shouldSend?'cost_alert_send_logic_only':'cost_alert_hold_logic_only',derived,...base};}
module.exports={validateCostAlertPolicy,checkCostAlert};
