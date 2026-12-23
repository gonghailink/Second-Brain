// 接口卡五栏：归件=器官backup｜功能=备份网盘同步台样机(同步计划审批分离/差异清单分类/保留策略落台/回读验收四景,只读本地不真写网盘)｜输入=本地backups清单(文件/字节/sha256)+网盘已知清单+保留策略提案+回读清单(合成)｜输出=同步台JSON(计划工单/差异四类/保留判定/回读验收判定+审计哈希链)+校验｜唯一操作人=liudi-s5,验收=指挥官,不自销账不部署不真写网盘不删不碰凭证值。
// 真缺口:既有网盘同步计划是一次性dry-run、保留策略是静态判定——计划无审批分离、差异无分类台、
// 保留口径未落到网盘面、真写后回读验收无状态机。本件真调用两核心补台层,不复制计划/保留逻辑。
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { planSync, validatePlan, hashMatch, scanLocal, KNOWN_REMOTE, KEEP_LATEST } from './backup-netdisk-sync-plan-2026-12-23-core.mjs';
import { assessRetention, planCleanup, validateAssessment, POLICY } from './backup-retention-policy-2026-12-23-core.mjs';

export const OPERATOR = 'liudi-s5';
const FORBIDDEN_KEYS = ['passphrase', 'secret', 'token', 'password', 'plaintext', 'key', 'credential'];
const sha = (s) => crypto.createHash('sha256').update(s).digest('hex');

export function createDesk() {
  return {
    version: 1, operator: OPERATOR,
    executed: false, remoteWritten: false, deleted: false, accepted: false, fourEvidenceComplete: false,
    tickets: {}, audit: [],
  };
}

function audit(desk, at, action, ticketId, by, detail) {
  const seq = desk.audit.length + 1;
  const prev = desk.audit.length ? desk.audit[desk.audit.length - 1].hash : 'genesis';
  const e = { seq, at, action, ticketId, by, detail, prev };
  e.hash = sha(`${prev}|${seq}|${at}|${action}|${ticketId}|${by}|${detail}`);
  desk.audit.push(e);
  return e;
}
export function verifyAudit(desk) {
  let prev = 'genesis';
  for (const e of desk.audit ?? []) {
    if (e.prev !== prev) return { ok: false, badSeq: e.seq, reason: 'prev-mismatch' };
    if (e.hash !== sha(`${prev}|${e.seq}|${e.at}|${e.action}|${e.ticketId}|${e.by}|${e.detail}`))
      return { ok: false, badSeq: e.seq, reason: 'hash-mismatch' };
    prev = e.hash;
  }
  return { ok: true, entries: (desk.audit ?? []).length };
}

// 差异清单:本地目标集(最新KEEP_LATEST) vs 网盘清单,四类逐名
export function diffManifests(localPacks, remoteManifest = KNOWN_REMOTE) {
  const targets = localPacks.slice(-KEEP_LATEST);
  const remoteBy = new Map(remoteManifest.map((r) => [r.file, r]));
  const localBy = new Map(localPacks.map((p) => [p.file, p]));
  const missingRemote = [], hashConflict = [], verified = [], extraRemote = [];
  for (const t of targets) {
    const r = remoteBy.get(t.file);
    if (!r) missingRemote.push(t.file);
    else if (hashMatch(t, r)) verified.push(t.file);
    else hashConflict.push({ file: t.file, localSha256: t.sha256, remoteSha256: r.sha256 });
  }
  for (const r of remoteManifest) {
    const l = localBy.get(r.file);
    if (!targets.some((t) => t.file === r.file))
      extraRemote.push({ file: r.file, localKnown: !!l, hashMatchesLocal: l ? hashMatch(l, r) : null, disposition: 'retain-no-delete' });
  }
  return {
    targets: targets.map((t) => t.file), missingRemote, hashConflict, verified, extraRemote,
    summary: { missingRemote: missingRemote.length, hashConflict: hashConflict.length, verified: verified.length, extraRemote: extraRemote.length, delete: 0, overwrite: 0 },
  };
}

// 景一:同步计划工单——建单即真跑planSync+diff+保留判定;制单/批准分离;批准≠执行,真写恒拒
export function createTicket(desk, { ticketId, proposer, at, localPacks, remoteManifest = KNOWN_REMOTE, today }) {
  if (!ticketId || desk.tickets[ticketId]) return { ok: false, error: 'ticket-id-missing-or-duplicate' };
  if (!proposer) return { ok: false, error: 'proposer-required' };
  if (!localPacks?.length) return { ok: false, error: 'local-empty' };
  for (const p of [...localPacks, ...remoteManifest])
    for (const k of Object.keys(p)) if (FORBIDDEN_KEYS.includes(k)) return { ok: false, error: `forbidden-key:${p.file}:${k}` };
  const plan = planSync(localPacks, remoteManifest);
  const pv = validatePlan(plan);
  if (!pv.valid) return { ok: false, error: `plan-invalid:${pv.errs.join(',')}` };
  const diff = diffManifests(localPacks, remoteManifest);
  // 景三:保留策略落台——本地面+网盘面各跑一遍判定(网盘面只判定不删)
  const retentionLocal = assessRetention(localPacks, today);
  const retentionRemote = remoteManifest.length ? assessRetention(remoteManifest, today) : null;
  if (!retentionLocal.ok) return { ok: false, error: `retention-local:${retentionLocal.error}` };
  const t = {
    ticketId, proposer, stage: 'proposed', createdAt: at,
    localCount: localPacks.length, remoteKnown: remoteManifest.length,
    plan, diff, retentionLocal, retentionRemote,
    cleanup: planCleanup(retentionLocal, {}), // 无双放行恒拒,只留痕
    approver: null, readback: null, history: ['proposed'],
  };
  desk.tickets[ticketId] = t;
  audit(desk, at, 'ticket-created', ticketId, proposer, `upload=${plan.summary.upload},conflict=${plan.summary.conflict},retain=${plan.summary.retain}`);
  return { ok: true, ticket: t };
}

export function approveTicket(desk, ticketId, approver, at) {
  const t = desk.tickets[ticketId];
  if (!t) return { ok: false, error: 'ticket-not-found' };
  if (t.stage !== 'proposed') return { ok: false, error: `stage-not-proposed:${t.stage}` };
  if (!approver || approver === t.proposer) return { ok: false, error: 'proposer-cannot-approve-own-ticket' };
  if (t.plan.summary.conflict > 0) return { ok: false, error: 'hash-conflict-blocks-approval' };
  t.stage = 'approved-not-executed'; t.approver = approver; t.history.push('approved-not-executed');
  audit(desk, at, 'ticket-approved', ticketId, approver, 'approved-not-executed');
  return { ok: true, stage: t.stage, executed: false, remoteWritten: false };
}

export function rejectTicket(desk, ticketId, by, reason, at) {
  const t = desk.tickets[ticketId];
  if (!t) return { ok: false, error: 'ticket-not-found' };
  if (t.stage !== 'proposed') return { ok: false, error: `stage-not-proposed:${t.stage}` };
  if (!reason) return { ok: false, error: 'reject-reason-required' };
  t.stage = 'rejected'; t.history.push('rejected');
  audit(desk, at, 'ticket-rejected', ticketId, by, reason);
  return { ok: true, stage: t.stage };
}

// 真写恒拒:网盘写档+secret属保留域,须James点头+批准通道施工,本台永不执行
export function executeTicket() {
  return { ok: false, refused: true, error: 'true-netdisk-write-forbidden-reserved-domain', executed: false, remoteWritten: false };
}

// 景四:回读验收——真写后(或合成演练)拿回读清单对计划:目标哈希对版+旧份未删+无多删,漂移逐名
export function readbackAccept(desk, ticketId, readbackManifest, by, at) {
  const t = desk.tickets[ticketId];
  if (!t) return { ok: false, error: 'ticket-not-found' };
  if (t.stage !== 'approved-not-executed') return { ok: false, error: `readback-requires-approved:${t.stage}` };
  if (!Array.isArray(readbackManifest)) return { ok: false, error: 'readback-manifest-required' };
  const rbBy = new Map(readbackManifest.map((r) => [r.file, r]));
  const drift = [];
  for (const a of t.plan.actions) {
    if (a.op === 'upload' || a.op === 'skip-verified') {
      const r = rbBy.get(a.file);
      if (!r) drift.push(`target-missing:${a.file}`);
      else if (r.bytes !== a.bytes || r.sha256 !== a.sha256) drift.push(`target-hash-mismatch:${a.file}`);
    } else if (a.op === 'retain-no-delete') {
      const r = rbBy.get(a.file);
      if (!r) drift.push(`retained-deleted:${a.file}`);
      else if (r.sha256 !== a.sha256) drift.push(`retained-changed:${a.file}`);
    }
  }
  const verdict = drift.length === 0 ? 'readback-pass-proposal' : 'readback-drift';
  t.readback = { by, at, verdict, drift, files: readbackManifest.length, synthetic: true };
  t.history.push(verdict);
  audit(desk, at, 'readback', ticketId, by, `${verdict}:drift=${drift.length}`);
  // 回读过≠四证齐≠已验收:accepted/fourEvidenceComplete恒false,验收归指挥官
  return { ok: true, verdict, drift, accepted: false, fourEvidenceComplete: false };
}

export function validateDesk(d) {
  const errs = [];
  if (!d || typeof d !== 'object') return ['desk-not-object'];
  if (d.version !== 1) errs.push('bad-version');
  if (d.operator !== OPERATOR) errs.push('bad-operator');
  for (const f of ['executed', 'remoteWritten', 'deleted', 'accepted', 'fourEvidenceComplete'])
    if (d[f] !== false) errs.push(`${f}-must-be-false`);
  for (const [id, t] of Object.entries(d.tickets ?? {})) {
    if (t.ticketId !== id) errs.push(`ticket-id-mismatch:${id}`);
    const pv = validatePlan(t.plan);
    if (!pv.valid) errs.push(`plan-invalid:${id}:${pv.errs.join(',')}`);
    const rv = validateAssessment(t.retentionLocal);
    if (rv.length) errs.push(`retention-invalid:${id}:${rv.join(',')}`);
    if (t.cleanup?.executed !== false || t.cleanup?.delete !== 0) errs.push(`cleanup-claims-executed:${id}`);
    if (t.stage === 'approved-not-executed' && (!t.approver || t.approver === t.proposer)) errs.push(`self-approval:${id}`);
    if (t.diff.summary.delete !== 0 || t.diff.summary.overwrite !== 0) errs.push(`diff-claims-delete:${id}`);
    if (t.readback && t.stage !== 'approved-not-executed') errs.push(`readback-without-approval:${id}`);
  }
  const v = verifyAudit(d);
  if (!v.ok) errs.push(`audit-broken:${v.badSeq}`);
  return errs;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv.includes('--execute') || process.argv.includes('--write')) {
    console.error('refused: desk is read-only prototype, never writes netdisk'); process.exit(2);
  }
  const dir = process.argv[2] || path.join(process.env.HOME, 'workspace/repos/Second-Brain/backups');
  const local = scanLocal(dir);
  const desk = createDesk();
  const today = new Date().toISOString().slice(0, 10);
  const r = createTicket(desk, { ticketId: 'SYNC-REAL-READONLY', proposer: OPERATOR, at: today, localPacks: local, today });
  const t = r.ticket;
  console.log(JSON.stringify({
    ok: r.ok, localPacks: local.length, latest: local.at(-1),
    planSummary: t?.plan.summary, targets: t?.plan.targets,
    diff: t?.diff.summary, retentionLocal: t?.retentionLocal.summary,
    retentionRemote: t?.retentionRemote?.summary ?? null,
    cleanupRefused: t?.cleanup.refused === true,
    stage: t?.stage, executed: false, remoteWritten: false, fourEvidenceComplete: false,
    validate: validateDesk(desk),
  }, null, 1));
}
