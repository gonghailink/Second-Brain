// 接口卡五栏：归件=器官backup｜功能=备份证三解密登记施工包(登记格式/隔离流程/回读验收/口令面边界,补证三package层)｜输入=真调用解密复验登记骨架核心+本地backups目录只读清单｜输出=施工包JSON+校验判定｜唯一操作人=liudi-s5，验收=指挥官，不自销账、不部署、不解密、不碰凭证值。
// 真缺口：四证总台实算证三就绪层级=prototype(四证最薄),只有登记骨架/演练骨架/演练台样机,无可照着施工的登记格式定版稿+隔离流程+回读验收清单;口令面一放行无施工序可走。本包补package层,不复制登记校验(真调用validateEntry/registerEntry/coverage)。
// 诚实口径：施工包齐≠已真解密≠证三齐(仍0/4);真解密与口令面登记涉保留域升James;本包不含任何口令/密钥/明文。
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { validateEntry, registerEntry, verifyChain, coverage, emptyRegistry, MIN_ENTRIES, PASSPHRASE_SURFACES, FORBIDDEN_KEYS } from './backup-decrypt-reverify-registry-2026-12-23-core.mjs';

export const OPERATOR = 'liudi-s5';

// 登记格式定版稿(提案,待指挥官裁):JSONL append-only,一行一事件,订正只append不改史。
export const REGISTRY_FORMAT = {
  file: 'backups/DECRYPT-REGISTRY.jsonl', // 提案落点:与包同仓同目录,回读对账一处
  encoding: 'jsonl-append-only',
  header: { schema: 'backup-decrypt-registry/v1', kind: 'backup-decrypt-reverify-registry' },
  eventKinds: ['pending-registered', 'verified-pass', 'verified-fail', 'correction'],
  requiredFields: ['pack', 'cipherSha256', 'cipherBytes', 'status', 'producer', 'synthetic'],
  verifiedFields: ['entries', 'plainSha256', 'verifier', 'passphraseSurface', 'verifiedAt'],
  minEntries: MIN_ENTRIES,
  chain: 'prevHash->chainHash sha256,GENESIS起链,篡改逐行点名',
  correctionRule: '订正append correction行引用原seq,不改不删历史行',
  forbiddenKeys: FORBIDDEN_KEYS,
};

// 隔离流程(提案):真解密只在合法口令面隔离环境跑,明文不出隔离面,只登记数字与哈希。
export const ISOLATION_FLOW = [
  { step: 1, name: '放行', detail: '口令面登记报James放行;指挥官派独立复验人(≠producer)', ruler: 'james+commander' },
  { step: 2, name: '选包钉哈希', detail: '选最新包,登记pending行:包名/密文sha256/字节实算钉死', ruler: 'commander' },
  { step: 3, name: '隔离面就绪', detail: '合法口令面内隔离环境:生产写关/外网关/明文落盘仅隔离区', ruler: 'commander' },
  { step: 4, name: '真解密校验', detail: `口令仅进程内存取用;解密后只算entries(>=${MIN_ENTRIES})与明文sha256,不导出明文`, ruler: 'verifier' },
  { step: 5, name: '登记结果', detail: 'append verified-pass/fail行:entries/plainSha256/verifier/passphraseSurface/verifiedAt;fail必带failReason', ruler: 'verifier' },
  { step: 6, name: '销毁明文', detail: '隔离区明文销毁并登记销毁确认;残留非零整单作废重跑', ruler: 'verifier' },
  { step: 7, name: '回读验收', detail: '仓内回读登记文件逐项对RB清单,指挥官验收才翻证三', ruler: 'commander' },
];

// 口令面边界:唯一合法面承登记骨架PASSPHRASE_SURFACES;其余面整拒。
export const PASSPHRASE_BOUNDARY = {
  allowedSurfaces: PASSPHRASE_SURFACES,
  rules: [
    '口令值永不进聊天/文件/日志/登记行,只在合法面进程内存取用',
    '登记行只记passphraseSurface面名,不记任何凭证值',
    '本地席位/聊天面/普通CI日志面解密一律整拒',
    '口令面新登记/变更/轮换涉保留域,报James;只因真故轮换',
    '复验人独立于producer,自验不算数',
  ],
  retained: 'james',
};

// 回读验收RB1-RB8(提案,待指挥官裁)
export const READBACK_CHECKS = [
  { id: 'RB1', check: '登记文件在位,header schema=backup-decrypt-registry/v1' },
  { id: 'RB2', check: '最新包有verified-pass行且cipherSha256与仓内包重算三同(名/字节/哈希)' },
  { id: 'RB3', check: `entries>=${MIN_ENTRIES}且plainSha256为64位hex,verifier独立于producer` },
  { id: 'RB4', check: 'passphraseSurface在合法面清单内,登记行无禁字段' },
  { id: 'RB5', check: '哈希链逐行重算通过,篡改点名seq' },
  { id: 'RB6', check: '明文销毁确认在册,隔离残留0' },
  { id: 'RB7', check: '连跑2个新包各登记pass(指挥官裁,防一次侥幸)' },
  { id: 'RB8', check: '口令面登记与放行记录在册(James保留域)' },
];

export function buildPackage(backupsDir) {
  const packs = readdirSync(backupsDir).filter(f => /^brain-\d{4}-\d{2}-\d{2}\.json\.gpg$/.test(f)).sort();
  const latestPack = packs.at(-1);
  const buf = readFileSync(join(backupsDir, latestPack));
  const cipherSha256 = createHash('sha256').update(buf).digest('hex');
  // dry-run:最新真包只登记pending(不冒充已复验),覆盖实算承骨架
  const reg = emptyRegistry();
  const pending = { pack: latestPack, cipherSha256, cipherBytes: buf.length, status: 'pending', producer: 'brain-backup-workflow', synthetic: false };
  const regResult = registerEntry(reg, pending);
  const cov = coverage(reg, backupsDir);
  return {
    package: 'backup-proof3-decrypt-registry-package', date: '2026-12-23', operator: OPERATOR,
    format: REGISTRY_FORMAT, isolationFlow: ISOLATION_FLOW, passphraseBoundary: PASSPHRASE_BOUNDARY,
    readbackChecks: READBACK_CHECKS,
    dryRun: { packs: packs.length, latestPack, latestBytes: buf.length, cipherSha256,
      pendingRegistered: regResult.ok, chain: verifyChain(reg),
      verifiedPass: cov.verifiedPass, pending: cov.pending, unregistered: cov.unregistered,
      proof3Item: cov.fourEvidenceDecryptItem },
    readinessBefore: 'prototype', readinessAfter: 'package',
    executed: false, decrypted: false, credentialTouched: false, deployed: false, accepted: false, ruling: null,
  };
}

export function validatePackage(p) {
  const errors = [];
  if (!p || p.operator !== OPERATOR) errors.push('operator!=liudi-s5');
  if (p?.format?.header?.schema !== 'backup-decrypt-registry/v1') errors.push('format-schema-mismatch');
  if (p?.format?.minEntries !== MIN_ENTRIES) errors.push('minEntries-mismatch');
  for (const k of FORBIDDEN_KEYS) if (!p?.format?.forbiddenKeys?.includes(k)) errors.push(`forbidden-key-missing:${k}`);
  if (!Array.isArray(p?.isolationFlow) || p.isolationFlow.length !== 7) errors.push('isolationFlow!=7');
  else p.isolationFlow.forEach((s, i) => { if (s.step !== i + 1 || !s.name || !s.detail || !s.ruler) errors.push(`flow-step-${i}-incomplete`); });
  if (JSON.stringify(p?.passphraseBoundary?.allowedSurfaces) !== JSON.stringify(PASSPHRASE_SURFACES)) errors.push('allowedSurfaces-mismatch');
  if (p?.passphraseBoundary?.retained !== 'james') errors.push('passphrase-retained!=james');
  if (!Array.isArray(p?.readbackChecks) || p.readbackChecks.length !== 8) errors.push('readbackChecks!=8');
  else p.readbackChecks.forEach((c, i) => { if (c.id !== `RB${i + 1}` || !c.check) errors.push(`rb-${i}-incomplete`); });
  // dry-run诚实:pending登记不翻证三,verifiedPass真数不冒充
  if (p?.dryRun?.pendingRegistered !== true) errors.push('dryRun-pending-not-registered');
  if (p?.dryRun?.chain?.ok !== true) errors.push('dryRun-chain-broken');
  if (p?.dryRun?.verifiedPass === 0 && p?.dryRun?.proof3Item !== 'unsatisfied') errors.push('proof3-falsely-satisfied');
  if (p?.readinessAfter !== 'package') errors.push('readinessAfter!=package');
  for (const k of ['executed', 'decrypted', 'credentialTouched', 'deployed', 'accepted'])
    if (p?.[k] !== false) errors.push(`${k}!=false`);
  if (p?.ruling !== null) errors.push('ruling!=null');
  // 全文禁凭证字段键名出现为数据键(规则文本提及除外:只查format外结构键)
  const walk = (o) => { if (o && typeof o === 'object') for (const [k, v] of Object.entries(o)) { if (FORBIDDEN_KEYS.includes(k) && v !== false) errors.push(`forbidden-key-present:${k}`); walk(v); } };
  const { format, ...rest } = p ?? {}; walk(rest);
  return { valid: errors.length === 0, errors };
}

// 合成演练:pass/fail登记行校验(合成,不计数不翻证)
export function syntheticDrill() {
  const base = { pack: 'brain-2026-12-23.json.gpg', cipherSha256: 'a'.repeat(64), cipherBytes: 528796, producer: 'brain-backup-workflow', synthetic: true };
  const pass = { ...base, status: 'pass', entries: 42, plainSha256: 'b'.repeat(64), verifier: 'liudi-s5-drill', passphraseSurface: 'github-actions-secret', verifiedAt: '2026-12-23T10:00:00+08:00' };
  const fail = { ...base, status: 'fail', entries: 0, plainSha256: 'c'.repeat(64), verifier: 'liudi-s5-drill', passphraseSurface: 'james-designated', verifiedAt: '2026-12-23T10:00:00+08:00', failReason: 'synthetic-drill' };
  const badSurface = { ...pass, passphraseSurface: 'local-chat' };
  const selfVerify = { ...pass, verifier: 'brain-backup-workflow' };
  const polluted = { ...pass, passphrase: 'x' };
  return {
    passErrors: validateEntry(pass), failErrors: validateEntry(fail),
    badSurfaceErrors: validateEntry(badSurface), selfVerifyErrors: validateEntry(selfVerify),
    pollutedErrors: validateEntry(polluted),
  };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  if (process.argv.includes('--execute') || process.argv.includes('--decrypt')) { console.error('refused: construction package only, no decrypt/no execute'); process.exit(2); }
  const dir = process.argv[2] ?? `${process.env.HOME}/workspace/repos/Second-Brain/backups`;
  const pkg = buildPackage(dir);
  console.log(JSON.stringify({ package: pkg, validation: validatePackage(pkg), drill: syntheticDrill() }, null, 2));
}
