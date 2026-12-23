// 接口卡五栏：归件=器官backup｜功能=备份解密复验登记表骨架样机（登记/校验/覆盖实算）｜输入=登记行（包名/密文哈希/entries/明文哈希/复验人/口令面）+本地backups目录清单｜输出=校验判定+覆盖报告+报警草案｜唯一操作人=liudi-s5，验收=指挥官，不自销账、不部署、不解密、不碰凭证值。
// 口令面边界：真解密只能在持口令面（Actions secret面/掌舵人指定面）跑；本样机只收登记数字与哈希，
// 明文/口令/密钥字段一律整拒（FORBIDDEN_KEYS），登记行出现即判污染。登记齐≠已复验≠四证齐。
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

export const OPERATOR = 'liudi-s5';
export const MIN_ENTRIES = 30; // 与 brain-backup.yml 解密校验 entries>=30 同口径
export const PASSPHRASE_SURFACES = ['github-actions-secret', 'james-designated']; // 唯一合法口令面
export const FORBIDDEN_KEYS = ['passphrase', 'password', 'secret', 'key', 'plaintext', 'plainText', 'decrypted', 'token', 'credential'];
const SHA256 = /^[0-9a-f]{64}$/;
const PACK = /^brain-\d{4}-\d{2}-\d{2}\.json\.gpg$/;

export function validateEntry(e) {
  const errs = [];
  if (!e || typeof e !== 'object') return ['entry-not-object'];
  for (const k of Object.keys(e)) if (FORBIDDEN_KEYS.includes(k)) errs.push(`forbidden-key:${k}`);
  if (!PACK.test(e.pack ?? '')) errs.push('pack-name-invalid');
  if (!SHA256.test(e.cipherSha256 ?? '')) errs.push('cipher-sha256-invalid');
  if (!Number.isInteger(e.cipherBytes) || e.cipherBytes <= 0) errs.push('cipher-bytes-invalid');
  if (!['pending', 'pass', 'fail'].includes(e.status)) errs.push('status-invalid');
  if (e.status === 'pending') {
    if (e.entries != null || e.plainSha256 != null) errs.push('pending-must-not-claim-results');
  } else {
    // pass/fail 必须有真复验结果登记：entries+明文哈希+复验人+口令面+时间
    if (!Number.isInteger(e.entries) || e.entries < 0) errs.push('entries-invalid');
    if (e.status === 'pass' && e.entries < MIN_ENTRIES) errs.push(`entries-below-min:${MIN_ENTRIES}`);
    if (!SHA256.test(e.plainSha256 ?? '')) errs.push('plain-sha256-invalid');
    if (!e.verifier || typeof e.verifier !== 'string') errs.push('verifier-missing');
    if (e.verifier === e.producer) errs.push('verifier-not-independent:same-as-producer');
    if (!PASSPHRASE_SURFACES.includes(e.passphraseSurface)) errs.push('passphrase-surface-not-allowed');
    if (!e.verifiedAt || Number.isNaN(Date.parse(e.verifiedAt))) errs.push('verified-at-invalid');
    if (e.status === 'fail' && !e.failReason) errs.push('fail-reason-missing');
  }
  if (e.synthetic !== true && e.synthetic !== false) errs.push('synthetic-flag-missing');
  return errs;
}

export function registerEntry(registry, entry) {
  const errs = validateEntry(entry);
  if (errs.length) return { ok: false, errors: errs };
  if (registry.entries.some(x => x.pack === entry.pack && x.status !== 'pending' && entry.status !== 'pending'))
    return { ok: false, errors: ['duplicate-verified-pack'] };
  const prev = registry.entries.at(-1)?.chainHash ?? 'GENESIS';
  const chainHash = createHash('sha256').update(prev + JSON.stringify(entry)).digest('hex');
  registry.entries.push({ ...entry, chainHash });
  return { ok: true, chainHash };
}

export function verifyChain(registry) {
  let prev = 'GENESIS';
  for (let i = 0; i < registry.entries.length; i++) {
    const { chainHash, ...rest } = registry.entries[i];
    const expect = createHash('sha256').update(prev + JSON.stringify(rest)).digest('hex');
    if (expect !== chainHash) return { ok: false, firstBadSeq: i };
    prev = chainHash;
  }
  return { ok: true, length: registry.entries.length };
}

// 覆盖实算：真目录包清单（只读文件名/尺寸/密文哈希，不解密）对登记表
export function coverage(registry, backupsDir) {
  const packs = readdirSync(backupsDir).filter(f => PACK.test(f)).sort();
  const rows = packs.map(pack => {
    const buf = readFileSync(join(backupsDir, pack));
    const cipherSha256 = createHash('sha256').update(buf).digest('hex');
    const reg = registry.entries.filter(e => e.pack === pack && !e.synthetic);
    const verified = reg.find(e => e.status === 'pass' && e.cipherSha256 === cipherSha256);
    const mismatched = reg.some(e => e.status !== 'pending' && e.cipherSha256 !== cipherSha256);
    return { pack, cipherBytes: statSync(join(backupsDir, pack)).size, cipherSha256,
             state: verified ? 'verified-pass' : mismatched ? 'hash-mismatch' : reg.length ? 'pending' : 'unregistered' };
  });
  const latest = rows.at(-1) ?? null;
  return { totalPacks: rows.length, verifiedPass: rows.filter(r => r.state === 'verified-pass').length,
           pending: rows.filter(r => r.state === 'pending').length,
           unregistered: rows.filter(r => r.state === 'unregistered').length,
           hashMismatch: rows.filter(r => r.state === 'hash-mismatch').length,
           latest, rows,
           fourEvidenceDecryptItem: latest?.state === 'verified-pass' ? 'satisfied' : 'unsatisfied' };
}

export function emptyRegistry() {
  return { kind: 'backup-decrypt-reverify-registry', operator: OPERATOR, accepted: false,
           deployed: false, decryptedHere: false, entries: [] };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  if (process.argv.includes('--execute')) { console.error('refused: registry prototype only, no decrypt/no execute'); process.exit(2); }
  const dir = process.argv[2] ?? `${process.env.HOME}/workspace/repos/Second-Brain/backups`;
  const reg = emptyRegistry();
  // 最新真包只登记 pending（密文哈希实算），不冒充已复验
  const packs = readdirSync(dir).filter(f => PACK.test(f)).sort();
  const latestPack = packs.at(-1);
  const buf = readFileSync(join(dir, latestPack));
  registerEntry(reg, { pack: latestPack, cipherSha256: createHash('sha256').update(buf).digest('hex'),
    cipherBytes: buf.length, status: 'pending', producer: 'brain-backup-workflow', synthetic: false });
  console.log(JSON.stringify({ registry: reg, chain: verifyChain(reg), coverage: coverage(reg, dir) }, null, 2));
}
