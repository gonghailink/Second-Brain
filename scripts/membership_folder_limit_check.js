'use strict';
/** membership_folder_limit_check.js — 会员文件夹上限判定（纯逻辑，图纸行:会员系统真接线）
 * 铁律：计数/时长/金额只认派生；草案配置 configIsDraft 不冒充承诺；
 * 平台保留开关 matrix_social 出现即升级停（含管理员 OFF_RESERVED）；
 * 凭证字段递归拒绝只报字段名不回显；纯逻辑不真执行不落库不收费，
 * price=null、sellable=0，真数仍会员0/15，对版≠已真接线。 */
const RESERVED_FEATURES=['matrix_social'];
const PLACEHOLDERS=['todo','tbd','n/a','unknown','待定','未知','无'];
const FORBIDDEN_FIELDS=['apiKey','api_key','keyValue','password','secret','token','authorization','bearer','credential','privateKey','seedPhrase','cookie','sessionId','cardNumber','cvv','recoveryCode','otpCode','verificationCode'];
function findForbidden(v,seen=new Set()){if(!v||typeof v!=='object'||seen.has(v))return null;seen.add(v);for(const[k,val]of Object.entries(v)){if(FORBIDDEN_FIELDS.includes(k))return k;const h=findForbidden(val,seen);if(h)return h;}return null;}
function stop(reason,extra){return{ok:false,decision:'stop',reason,charge:0,price:null,sellable:0,folderLimitDelivered:false,flipsTrueNumber:false,dataRetained:true,matrixSocial:'OFF_RESERVED',...(extra||{})};}
function parseTime(v){if(typeof v!=='string')return null;const t=Date.parse(v);return Number.isNaN(t)?null:t;}
function isRealText(v){return typeof v==='string'&&v.trim().length>=4&&!PLACEHOLDERS.includes(v.trim().toLowerCase());}
function isHash(v){return typeof v==='string'&&/^[0-9a-f]{64}$/.test(v);}
function baseOf(input){return{userId:input.userId,tier:input.tier,configIsDraft:true,charge:0,price:null,sellable:0,folderLimitDelivered:false,flipsTrueNumber:false,dataRetained:true,matrixSocial:'OFF_RESERVED'};}
function gate(input){const f=findForbidden(input);if(f)return stop('forbidden_field_present',{field:f});if(typeof input.userId!=='string'||!input.userId.trim())return stop('user_id_required');if(RESERVED_FEATURES.includes(input.feature))return stop('platform_reserved_escalate',{feature:input.feature});return null;}
const TIERS=['free','entry','medium','advanced'];
function tierIdx(t){return TIERS.indexOf(t);}

function validateFolderLimitPolicy(p={}){const errors=[];
 if(p.unlimitedFoldersAllowed)errors.push('folder_limit_required');
 if(p.reservedMayReadOn)errors.push('platform_reserved_must_read_off');
 const cfg={limits:[10,100,500,2000],maxDepth:[2,3,5,8]};
 if(p.limits!==undefined){if(!Array.isArray(p.limits)||p.limits.length!==4||p.limits.some(v=>!Number.isInteger(v)||v<0))errors.push('limits_out_of_config_range');else cfg.limits=p.limits;}
 if(p.maxDepth!==undefined){if(!Array.isArray(p.maxDepth)||p.maxDepth.length!==4||p.maxDepth.some(v=>!Number.isInteger(v)||v<0))errors.push('maxDepth_out_of_config_range');else cfg.maxDepth=p.maxDepth;}
 return{ok:errors.length===0,errors,...cfg,configIsDraft:true,price:null,sellable:0,folderLimitDelivered:false,matrixSocial:'OFF_RESERVED'};}
function checkFolderLimit(input={}){const g=gate(input);if(g)return g;
 const policy=validateFolderLimitPolicy(input.policy);if(!policy.ok)return stop('policy_invalid',{errors:policy.errors});
 const now=parseTime(input.now);if(now===null)return stop('invalid_now');const base=baseOf(input);
 const idx=tierIdx(input.tier);if(idx<0)return stop('tier_invalid');
 const limit=policy.limits[idx];const maxDepth=policy.maxDepth[idx];
 if(!Number.isInteger(input.usedFolders)||input.usedFolders<0)return stop('used_folders_invalid');
 if(!Number.isInteger(input.addFolders)||input.addFolders<=0)return stop('add_folders_invalid');
 if(input.usedFolders+input.addFolders>limit)return stop('folder_limit_exceeded',{derived:{limit,remaining:Math.max(0,limit-input.usedFolders)}});
 if(!Number.isInteger(input.depth)||input.depth<1)return stop('depth_invalid');
 if(input.depth>maxDepth)return stop('folder_depth_exceeded',{derived:{maxDepth}});
 const derived={limit,remainingAfter:limit-input.usedFolders-input.addFolders,maxDepth};
 return{ok:true,decision:'folder_create_ready_logic_only',derived,...base};}
module.exports={validateFolderLimitPolicy,checkFolderLimit};
