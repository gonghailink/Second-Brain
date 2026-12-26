'use strict';
/** product_security_check.js — 开发者商品安全闸校验（纯逻辑）
 * 分工：dev_market 管卖什么/listing_review 管人工审核/
 * product_listing 管商品页与生命周期；本件专管开发者商品
 * 「会不会害用户」：上架杀毒与后门扫描、权限清单最小权限、
 * 沙箱隔离、Key/私密知识/总线永不给、数据外发白名单、
 * 出事下架封店通知买家。
 * 掌舵人 2026-12-24 22:33-22:34：开发者发布的商品要管理，
 * 万一有病毒和后门怎么办；现在很少人搞病毒，他们搞更
 * 高级的权限盗窃。落法：安全不过关一律不上架；权限逐项
 * 声明+理由，默认什么都不给；运行在沙箱里，只能碰用户
 * 授权范围，碰不到 API Key、私密知识与总线；外发只许
 * 白名单域名且不许带私密数据；确认出事一键下架、封店、
 * 通知买过的人、留痕追责，卖家可申诉、复检过才恢复。
 * 判定只到 intent，price=null、commission=0.10（卖出抽成10%默认、可配置明示），不真扫描、
 * 不真下架、不联网。 */
const { COMMISSION, isValidCommissionRate } = require('./market_logic.js');

/** 可申请权限（逐项声明+理由，用户授权才给，默认全无）。 */
const ALLOWED_PERMISSIONS = Object.freeze([
  'read_public_knowledge',      // 读用户授权公开知识
  'read_authorized_knowledge',  // 读用户逐项授权的知识范围
  'write_own_space',            // 写商品自己的用户空间
  'read_own_space',             // 读商品自己的用户空间
  'network_egress_whitelisted', // 只连白名单域名
  'notify_user',                // 给用户发商品内通知
  'call_platform_compute',      // 走平台算力（不碰用户 Key）
]);
/** 永不给的权限（权限盗窃面，申请即拒）。 */
const FORBIDDEN_PERMISSIONS = Object.freeze([
  'read_api_key', 'read_credentials', 'read_private_knowledge',
  'bus_access', 'read_other_users', 'read_personal_center',
  'charge_payment', 'modify_membership', 'impersonate_user',
  'delete_user_data', 'read_chat_history', 'host_access',
]);
/** 永不外发的数据类。 */
const NEVER_EGRESS_DATA = Object.freeze([
  'api_key', 'credentials', 'private_knowledge', 'personal_data',
  'chat_history', 'payment_info',
]);
const CREDENTIAL_FIELDS = ['apiKey', 'api_key', 'keyValue', 'key_value',
  'secret', 'token', 'password', 'authorization', 'bearer',
  'accessToken', 'refreshToken'];

function stop(reason, extra) {
  return { decision: 'stop', ok: false, reason,
    listed: false, price: null, commission: COMMISSION, sellable: 0,
    ...extra };
}
function hasCredentialField(obj) {
  if (!obj || typeof obj !== 'object') return null;
  for (const k of Object.keys(obj)) {
    if (CREDENTIAL_FIELDS.includes(k)) return k;
    const v = obj[k];
    if (v && typeof v === 'object') {
      const hit = hasCredentialField(v); if (hit) return hit;
    }
  }
  return null;
}
function rejectSensitive(input) {
  const cred = hasCredentialField(input);
  if (cred) return stop('credential_field_rejected', { field: cred });
  if ('amount' in input || 'paymentMethod' in input || 'price' in input) {
    return stop('payment_fields_not_accepted');
  }
  return null;
}
const isHash = (v) => typeof v === 'string' && /^[0-9a-f]{64}$/.test(v);
const nonEmpty = (v) => typeof v === 'string' && v.trim().length > 0;

/** 政策校验：不许跳扫描、不许自证清白、不许给 Key/私密/总线。 */
function validateProductSecurityPolicy(p = {}) {
  const errors = [];
  if (p.skipScan || p.scanOptional) errors.push('scan_never_optional');
  if (p.sellerSelfCertify) errors.push('seller_never_self_certifies');
  if (p.giveApiKeyToProduct) errors.push('api_key_never_given');
  if (p.privateKnowledgeAccess) errors.push('private_knowledge_never_given');
  if (p.busAccess) errors.push('bus_never_exposed');
  if (p.unrestrictedEgress) errors.push('egress_whitelist_only');
  if (p.runOutsideSandbox) errors.push('sandbox_always');
  if (p.silentIncident || p.skipBuyerNotice) {
    errors.push('incident_must_notify_buyers');
  }
  if (p.deleteEvidence) errors.push('evidence_preserved_for_accountability');
  if (p.price !== undefined && p.price !== null) errors.push('price_null');
  if (p.commission !== undefined && !isValidCommissionRate(p.commission)) {
    errors.push('commission_rate_invalid_default_0_10_configurable');
  }
  if (p.commissionRate !== undefined && !isValidCommissionRate(p.commissionRate)) {
    errors.push('commission_rate_invalid_default_0_10_configurable');
  }
  return { ok: errors.length === 0, errors,
    price: null, commission: COMMISSION, sellable: 0 };
}

/** 权限清单校验：最小权限，逐项理由，禁项申请即拒。 */
function checkPermissionManifest(manifest) {
  if (!Array.isArray(manifest)) {
    return stop('permission_manifest_required');
  }
  const seen = new Set();
  for (const item of manifest) {
    if (!item || !nonEmpty(item.permission)) {
      return stop('permission_name_required');
    }
    if (FORBIDDEN_PERMISSIONS.includes(item.permission)) {
      return stop('forbidden_permission_never_granted',
        { permission: item.permission });
    }
    if (!ALLOWED_PERMISSIONS.includes(item.permission)) {
      return stop('unknown_permission_fail_closed',
        { permission: item.permission });
    }
    if (seen.has(item.permission)) {
      return stop('duplicate_permission', { permission: item.permission });
    }
    seen.add(item.permission);
    if (!nonEmpty(item.justification)) {
      return stop('permission_justification_required',
        { permission: item.permission });
    }
  }
  return { ok: true, permissions: [...seen],
    defaultGranted: [], userAuthorizesEach: true };
}

/** 外发白名单校验：只许明确域名，通配/内网/私密数据全拒。 */
function checkEgressWhitelist(input = {}) {
  const domains = input.egressDomains || [];
  if (!Array.isArray(domains)) return stop('egress_domains_must_be_array');
  for (const d of domains) {
    if (!nonEmpty(d)) return stop('egress_domain_required');
    if (d.includes('*')) {
      return stop('egress_wildcard_forbidden', { domain: d });
    }
    if (/^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|::1)/.test(d)) {
      return stop('egress_private_network_forbidden', { domain: d });
    }
    if (!/^[a-z0-9-]+(\.[a-z0-9-]+)+$/i.test(d)) {
      return stop('egress_domain_malformed', { domain: d });
    }
  }
  const dataClasses = input.egressDataClasses || [];
  if (!Array.isArray(dataClasses)) return stop('egress_data_must_be_array');
  for (const c of dataClasses) {
    if (NEVER_EGRESS_DATA.includes(c)) {
      return stop('sensitive_data_never_egresses', { dataClass: c });
    }
  }
  const wantsNetwork = (input.permissions || [])
    .some((x) => x && x.permission === 'network_egress_whitelisted');
  if (wantsNetwork && domains.length === 0) {
    return stop('network_permission_requires_whitelist');
  }
  if (!wantsNetwork && domains.length > 0) {
    return stop('egress_domains_without_permission');
  }
  return { ok: true, egressDomains: domains,
    egressDataClasses: dataClasses };
}

/** 上架安全闸：扫描双过+权限最小+沙箱+白名单，缺一不上架。 */
function checkProductSecurityGate(input = {}) {
  const bad = rejectSensitive(input);
  if (bad) return bad;
  const pol = validateProductSecurityPolicy(input.policy || {});
  if (!pol.ok) return stop('invalid_policy', { errors: pol.errors });
  if (!nonEmpty(input.productId) || !nonEmpty(input.sellerId)) {
    return stop('product_seller_required');
  }
  if (!isHash(input.artifactHash)) {
    return stop('artifact_hash_required_64hex');
  }
  const scan = input.scan || {};
  if (!nonEmpty(scan.scanner)) return stop('scanner_must_be_named');
  if (scan.artifactHash !== input.artifactHash) {
    return stop('scan_must_cover_this_artifact_version');
  }
  if (scan.malware !== 'pass') {
    return stop('malware_scan_must_pass', { malware: scan.malware || null });
  }
  if (scan.backdoor !== 'pass') {
    return stop('backdoor_scan_must_pass',
      { backdoor: scan.backdoor || null });
  }
  for (const sev of ['critical', 'high']) {
    const n = scan[`${sev}Findings`];
    if (!Number.isInteger(n) || n < 0) {
      return stop('scan_findings_must_be_counted', { severity: sev });
    }
    if (n > 0) return stop('scan_findings_block_listing', { severity: sev });
  }
  const perm = checkPermissionManifest(input.permissions);
  if (!perm.ok) return perm;
  const sandbox = input.sandbox || {};
  if (sandbox.enabled !== true) return stop('sandbox_required');
  if (sandbox.hostAccess || sandbox.busAccess) {
    return stop('sandbox_no_host_no_bus');
  }
  if (sandbox.filesystem !== 'own_space_only') {
    return stop('sandbox_filesystem_own_space_only');
  }
  const egress = checkEgressWhitelist(input);
  if (!egress.ok) return egress;
  return { decision: 'security_gate_pass', ok: true,
    productId: input.productId, sellerId: input.sellerId,
    artifactHash: input.artifactHash,
    permissions: perm.permissions, defaultGranted: [],
    sandbox: true, egressDomains: egress.egressDomains,
    apiKeyAccess: false, privateKnowledgeAccess: false,
    busAccess: false, listed: false,
    nextStep: 'human_listing_review',
    price: null, commission: COMMISSION, sellable: 0,
    intentOnly: true };
}

/** 运行期访问判定：只碰授权范围，Key/私密/总线恒拒。 */
function checkRuntimeAccess(input = {}) {
  const bad = rejectSensitive(input);
  if (bad) return bad;
  if (!nonEmpty(input.productId) || !nonEmpty(input.resource)) {
    return stop('product_resource_required');
  }
  if (FORBIDDEN_PERMISSIONS.includes(input.resource)
    || NEVER_EGRESS_DATA.includes(input.resource)
    || input.resource === 'bus' || input.resource === 'api_key') {
    return { ...stop('resource_never_accessible'),
      decision: 'deny', resource: input.resource, auditLogged: true };
  }
  const granted = Array.isArray(input.grantedPermissions)
    ? input.grantedPermissions : [];
  if (!ALLOWED_PERMISSIONS.includes(input.resource)) {
    return { ...stop('unknown_resource_fail_closed'),
      decision: 'deny', resource: input.resource, auditLogged: true };
  }
  if (!granted.includes(input.resource)) {
    return { ...stop('permission_not_granted_by_user'),
      decision: 'deny', resource: input.resource, auditLogged: true };
  }
  if (input.resource === 'network_egress_whitelisted') {
    const domains = Array.isArray(input.egressDomains)
      ? input.egressDomains : [];
    if (!domains.includes(input.targetDomain)) {
      return { ...stop('egress_domain_not_whitelisted'),
        decision: 'deny', resource: input.resource,
        targetDomain: input.targetDomain || null, auditLogged: true };
    }
  }
  return { decision: 'allow', ok: true, productId: input.productId,
    resource: input.resource, auditLogged: true,
    price: null, commission: COMMISSION, sellable: 0,
    intentOnly: true };
}

/** 出事处置：确认即下架封店通知买家留痕；未确认先暂停待查。 */
function checkSecurityIncident(input = {}) {
  const bad = rejectSensitive(input);
  if (bad) return bad;
  const pol = validateProductSecurityPolicy(input.policy || {});
  if (!pol.ok) return stop('invalid_policy', { errors: pol.errors });
  if (!nonEmpty(input.productId) || !nonEmpty(input.sellerId)) {
    return stop('product_seller_required');
  }
  if (!['malware', 'backdoor', 'permission_theft', 'data_exfiltration',
    'other'].includes(input.kind)) {
    return stop('unknown_incident_kind', { kind: input.kind || null });
  }
  if (typeof input.confirmed !== 'boolean') {
    return stop('incident_confirmation_must_be_boolean');
  }
  if (!input.confirmed) {
    return { decision: 'suspend_pending_investigation', ok: true,
      productId: input.productId, sellerId: input.sellerId,
      kind: input.kind, delisted: false, shopFrozen: false,
      buyersNotified: false, evidencePreserved: true,
      sellerAppealable: true,
      price: null, commission: COMMISSION, sellable: 0,
      intentOnly: true };
  }
  if (!Number.isInteger(input.buyerCount) || input.buyerCount < 0) {
    return stop('buyer_count_required_for_notice');
  }
  return { decision: 'delist_freeze_notify', ok: true,
    productId: input.productId, sellerId: input.sellerId,
    kind: input.kind, delisted: true, shopFrozen: true,
    buyersNotified: true, buyerCount: input.buyerCount,
    evidencePreserved: true, sellerAppealable: true,
    reinstateRequires: ['rescan_pass', 'human_review'],
    price: null, commission: COMMISSION, sellable: 0,
    intentOnly: true };
}

module.exports = { ALLOWED_PERMISSIONS, FORBIDDEN_PERMISSIONS,
  NEVER_EGRESS_DATA, validateProductSecurityPolicy,
  checkPermissionManifest, checkEgressWhitelist,
  checkProductSecurityGate, checkRuntimeAccess, checkSecurityIncident };
