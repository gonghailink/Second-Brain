'use strict';
/** membership_login_alert_check.js — 会员登录告警判定
 * （纯逻辑，图纸行:会员系统真接线）
 * 专管新设备登录告警：新设备必告警、已知设备静默、失败登录阈值草案、全档免费。
 * 铁律：计数/金额/时长只认派生；草案配置 configIsDraft 不冒充承诺；
 * 平台保留开关 matrix_social 出现即升级停（含管理员 OFF_RESERVED）；
 * 凭证字段递归拒绝只报字段名不回显；纯逻辑不真执行不落库不收费，
 * price=null、sellable=0，真数仍会员0/15，对版≠已真接线。 */
const RESERVED_FEATURES=['matrix_social'];
const PLACEHOLDERS=['todo','tbd','n/a','unknown','待定','未知','无'];
const FORBIDDEN_FIELDS=['apiKey','api_key','keyValue','password','secret','token','authorization','bearer','credential','privateKey','seedPhrase','cookie','sessionId','cardNumber','cvv','recoveryCode','otpCode','verificationCode'];
function findForbidden(v,seen=new Set()){if(!v||typeof v!=='object'||seen.has(v))return null;seen.add(v);for(const[k,val]of Object.entries(v)){if(FORBIDDEN_FIELDS.includes(k))return k;const h=findForbidden(val,seen);if(h)return h;}return null;}
function stop(reason,extra){return{ok:false,decision:'stop',reason,charge:0,price:null,sellable:0,loginAlertDelivered:false,flipsTrueNumber:false,dataRetained:true,matrixSocial:'OFF_RESERVED',...(extra||{})};}
function parseTime(v){if(typeof v!=='string')return null;const t=Date.parse(v);return Number.isNaN(t)?null:t;}
function isRealText(v){return typeof v==='string'&&v.trim().length>=4&&!PLACEHOLDERS.includes(v.trim().toLowerCase());}
function isHash(v){return typeof v==='string'&&/^[0-9a-f]{64}$/.test(v);}
function baseOf(input){return{userId:input.userId,tier:input.tier,configIsDraft:true,charge:0,price:null,sellable:0,loginAlertDelivered:false,flipsTrueNumber:false,dataRetained:true,matrixSocial:'OFF_RESERVED'};}
function gate(input){const f=findForbidden(input);if(f)return stop('forbidden_field_present',{field:f});if(typeof input.userId!=='string'||!input.userId.trim())return stop('user_id_required');if(RESERVED_FEATURES.includes(input.feature))return stop('platform_reserved_escalate',{feature:input.feature});return null;}

function validateLoginAlertPolicy(p={}){const errors=[];
 if(p.newDeviceSilentAllowed)errors.push('login_alert_new_device_must_alert');
 if(p.paidOnlyAllowed)errors.push('login_alert_all_tiers_free');
 if(p.reservedMayReadOn)errors.push('platform_reserved_must_read_off');
 const cfg={failedThreshold:5};
 if(p.failedThreshold!==undefined){if(!Number.isInteger(p.failedThreshold)||p.failedThreshold<1||p.failedThreshold>100)errors.push('failedThreshold_out_of_config_range');else cfg.failedThreshold=p.failedThreshold;}
 return{ok:errors.length===0,errors,...cfg,configIsDraft:true,price:null,sellable:0,loginAlertDelivered:false,matrixSocial:'OFF_RESERVED'};}
function checkLoginAlert(input={}){const g=gate(input);if(g)return g;
 const policy=validateLoginAlertPolicy(input.policy);if(!policy.ok)return stop('policy_invalid',{errors:policy.errors});
 const base=baseOf(input);
 if(!isHash(input.deviceHash))return stop('device_hash_required');
 if(typeof input.knownDevice!=='boolean')return stop('known_device_required');
 if(!Number.isInteger(input.recentFailures)||input.recentFailures<0)return stop('recent_failures_invalid');
 const newDeviceAlert=input.knownDevice===false;
 const failureAlert=input.recentFailures>=policy.failedThreshold;
 const derived={newDeviceAlert,failureAlert,shouldAlert:newDeviceAlert||failureAlert};
 return{ok:true,decision:derived.shouldAlert?'login_alert_send_logic_only':'login_alert_quiet_logic_only',derived,...base};}
module.exports={validateLoginAlertPolicy,checkLoginAlert};
