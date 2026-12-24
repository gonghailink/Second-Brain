'use strict';
/** membership_automation_limit_check.js — 会员自动化规则判定（纯逻辑，图纸行:会员系统真接线）
 * 专管自动化规则数量与日运行：按档上限、触发器白名单、不可逆动作须确认。
 * 铁律：计数/金额/时长只认派生；草案配置 configIsDraft 不冒充承诺；
 * 平台保留开关 matrix_social 出现即升级停（含管理员 OFF_RESERVED）；
 * 凭证字段递归拒绝只报字段名不回显；纯逻辑不真执行不落库不收费，
 * price=null、sellable=0，真数仍会员0/15，对版≠已真接线。 */
const RESERVED_FEATURES=['matrix_social'];
const PLACEHOLDERS=['todo','tbd','n/a','unknown','待定','未知','无'];
const FORBIDDEN_FIELDS=['apiKey','api_key','keyValue','password','secret','token','authorization','bearer','credential','privateKey','seedPhrase','cookie','sessionId','cardNumber','cvv','recoveryCode','otpCode','verificationCode'];
function findForbidden(v,seen=new Set()){if(!v||typeof v!=='object'||seen.has(v))return null;seen.add(v);for(const[k,val]of Object.entries(v)){if(FORBIDDEN_FIELDS.includes(k))return k;const h=findForbidden(val,seen);if(h)return h;}return null;}
function stop(reason,extra){return{ok:false,decision:'stop',reason,charge:0,price:null,sellable:0,automationDelivered:false,flipsTrueNumber:false,dataRetained:true,matrixSocial:'OFF_RESERVED',...(extra||{})};}
function parseTime(v){if(typeof v!=='string')return null;const t=Date.parse(v);return Number.isNaN(t)?null:t;}
function isRealText(v){return typeof v==='string'&&v.trim().length>=4&&!PLACEHOLDERS.includes(v.trim().toLowerCase());}
function isHash(v){return typeof v==='string'&&/^[0-9a-f]{64}$/.test(v);}
function baseOf(input){return{userId:input.userId,tier:input.tier,configIsDraft:true,charge:0,price:null,sellable:0,automationDelivered:false,flipsTrueNumber:false,dataRetained:true,matrixSocial:'OFF_RESERVED'};}
function gate(input){const f=findForbidden(input);if(f)return stop('forbidden_field_present',{field:f});if(typeof input.userId!=='string'||!input.userId.trim())return stop('user_id_required');if(RESERVED_FEATURES.includes(input.feature))return stop('platform_reserved_escalate',{feature:input.feature});return null;}
const TIERS=['free','entry','medium','advanced'];
function tierOk(t){return TIERS.includes(t);}

const TRIGGERS=['schedule','new_data','price_change','keyword','webhook','manual'];
const TIER_CAPS={free:0,entry:3,medium:10,advanced:30};
const TIER_RUNS={free:0,entry:30,medium:200,advanced:1000};
function validateAutomationPolicy(p={}){const errors=[];
 if(p.irreversibleWithoutConfirmAllowed)errors.push('irreversible_action_requires_confirm');
 if(p.unlistedTriggerAllowed)errors.push('trigger_must_be_whitelisted');
 if(p.reservedMayReadOn)errors.push('platform_reserved_must_read_off');
 const cfg={maxRulesCap:30};
 if(p.maxRulesCap!==undefined){if(!Number.isInteger(p.maxRulesCap)||p.maxRulesCap<1||p.maxRulesCap>200)errors.push('maxRulesCap_out_of_config_range');else cfg.maxRulesCap=p.maxRulesCap;}
 return{ok:errors.length===0,errors,...cfg,configIsDraft:true,price:null,sellable:0,automationDelivered:false,matrixSocial:'OFF_RESERVED'};}
function checkAutomationLimit(input={}){const g=gate(input);if(g)return g;
 const policy=validateAutomationPolicy(input.policy);if(!policy.ok)return stop('policy_invalid',{errors:policy.errors});
 if(!tierOk(input.tier))return stop('tier_invalid');const base=baseOf(input);
 if(!TRIGGERS.includes(input.trigger))return stop('trigger_not_whitelisted');
 if(input.irreversible===true&&input.confirmRequired!==true)return stop('irreversible_action_requires_confirm');
 if(!Number.isInteger(input.enabledRules)||input.enabledRules<0)return stop('enabled_rules_invalid');
 if(!Number.isInteger(input.runsToday)||input.runsToday<0)return stop('runs_today_invalid');
 const cap=Math.min(TIER_CAPS[input.tier],policy.maxRulesCap);
 if(input.enabledRules>=cap)return stop('rule_count_over_tier_cap',{cap});
 if(input.runsToday>=TIER_RUNS[input.tier])return stop('daily_runs_over_tier_cap',{cap:TIER_RUNS[input.tier]});
 const derived={cap,remainingRules:cap-input.enabledRules-1,dailyRunCap:TIER_RUNS[input.tier],remainingRuns:TIER_RUNS[input.tier]-input.runsToday};
 return{ok:true,decision:'automation_ready_logic_only',derived,...base};}
module.exports={validateAutomationPolicy,checkAutomationLimit,TRIGGERS,TIER_CAPS,TIER_RUNS};
