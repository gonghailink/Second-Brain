// 接口卡五栏：归件=器官backup｜功能=备份回执派单登记快照前置包(回执链14单登记时点快照面:谁快照谁批准/逻辑时钟单调不回退不超前/快照序号与prev指纹链防断链重排/单次一致读防撕裂呈递行逐单对版检陈旧/全量与部分快照标记/快照指纹绑定序号时钟prev与逐单状态/同引用异参覆盖挡/保留期/不可变宣称挡/从快照恢复另批/载荷白名单/限速/幂等/夜里离线/ack宣称,只读本地)｜输入=真调用querySpecs/receiptDispatchRegistrationQueryGate两页聚合派生逐单状态｜输出=前置投影JSON+一页md｜唯一操作人=liudi-s5，验收=指挥官，不自销账、不派发、不真写、不真登记、不真快照落盘、不删除、不解密、不碰凭证、不弹卡。
// 真缺口:派单登记/总序/审计/留存/查询/导出/导入/通知/订阅/催办/升级/回滚/冻结/延期/转让/合并/拆分/克隆/归档/恢复各判本面——14单登记时点快照面此前无一处实算(查询只判活查返回、导出只判整批出包、归档只判completed入冷层、克隆只判规格复制,快照一致性/时钟单调/链式prev/撕裂检出无实算);同名件施工前文件0、开关账「备份回执派单登记快照」命中0。本包真调用上游查询闸两页聚合,不复制查询/登记判定、不改上游本体。
// 诚实口径:快照齐≠已快照落盘≠已登记≠已派发≠已计入≠已销账≠下批解锁≠四证齐(仍0/4);executable恒false;席位不一致6封待指挥官裁不擅自合并;预期326封不与台账27封混计(353整拒)。
import { writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { querySpecs, receiptDispatchRegistrationQueryGate, RESULT_FIELDS }
  from './backup-receipt-dispatch-registration-query-precondition-2026-12-23-core.mjs';
import { registrationSpecs }
  from './backup-receipt-dispatch-registration-precondition-2026-12-23-core.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));
const sha = s => createHash('sha256').update(s).digest('hex');
const FORBIDDEN = ['token', 'secret', 'password', 'passphrase', 'credential'];
export const REGISTRAR = 'liudi-s5';
export const TYPES = ['detail', 'summary'];
export const SLIP_CAP = 14, RATE_LIMIT = 10, RETENTION_DAYS_MAX = 3650;
export const SNAPSHOT_FIELDS = ['seq', 'slipNo', 'nodeKey', 'deps', 'frontier',
  'expectedReceipts', 'expectedEvents', 'registrarSeat', 'rulerSeat',
  'queryFingerprint', 'snapshotFingerprint'];
export const PAYLOAD_FIELDS = RESULT_FIELDS; // 白名单7字段
export const SNAPSHOT_GATES = [
  '快照席分级:快照只认liudi-s5/批准只认指挥官James只汇总/公开未知挡,指挥官不代快照明细',
  '逻辑时钟必填非负整数,不得回退于prevLogicalClock,不得超前于nowLogicalClock',
  '快照序号正整数单调递增,seq=1为创世prev指纹须空,seq>1须带prevSnapshotFingerprint且序号大于prevSeq',
  '一致读:逐单状态由上游查询闸单次两页聚合派生,呈递行逐单状态与指纹对版,撕裂/陈旧逐单具名挡',
  '快照指纹绑定序号+逻辑时钟+prev指纹+逐单单号状态查询指纹,任一漂移指纹全异',
  '缺单标partialSnapshot部分快照不冒充全量,未知单重复单整拒',
  '同snapshotRef异参复用覆盖挡,同参重复幂等只记dup不重快照',
  '保留期1-3650天提案,到期不自动删除不宣称已删,删快照宣称整拒',
  'WORM/不可变/法律保全宣称未实证整拒,不冒充落盘不可变',
  '从快照恢复须另批走恢复面,restoreFromSnapshot宣称整拒,快照不重派发不重计入',
  '载荷白名单7字段不带防重码与三钉与letterRef与证据',
  '夜里离线挂队不快照,单次14限速10提案,只前置不改状态不产生ack不覆盖不宣称已快照'];
let _specs = null;
export function snapshotSpecs() { if (_specs) return _specs;
  _specs = querySpecs().map(s => {
    const spec = { seq: s.seq, slipNo: s.slipNo, nodeKey: s.nodeKey, deps: s.deps,
      frontier: s.frontier, expectedReceipts: s.expectedReceipts,
      expectedEvents: s.expectedEvents, registrarSeat: s.registrarSeat,
      rulerSeat: s.rulerSeat, queryFingerprint: s.queryFingerprint };
    spec.snapshotFingerprint = sha('snapshot:' + JSON.stringify(spec)).slice(0, 12);
    return spec;
  });
  return _specs;
}
export function receiptDispatchRegistrationSnapshotGate(input = {}) {
  const invalid = [];
  const specs = snapshotSpecs();
  const byNo = Object.fromEntries(specs.map(s => [s.slipNo, s]));
  const sn = input.snapshot ?? {};
  for (const k of Object.keys(input ?? {}))
    if (FORBIDDEN.some(f => k.toLowerCase().includes(f))) invalid.push('credential-key:' + k);
  for (const k of Object.keys(sn ?? {}))
    if (FORBIDDEN.some(f => k.toLowerCase().includes(f))) invalid.push('credential-field:' + k);
  if (input.claim) invalid.push('claim:' + input.claim);
  if (input.claims?.expectedReceipts !== undefined && input.claims.expectedReceipts !== 326)
    invalid.push('claim-mismatch:expectedReceipts=' + input.claims.expectedReceipts + '!=326');
  if (input.claims?.ledgerAdditive === true)
    invalid.push('ledger-additive-forbidden:326+27=353');
  if (!sn.seat || !sn.purpose || typeof sn.purpose !== 'string' || sn.purpose.length < 4
    || !sn.snapshotRef || !sn.type) invalid.push('snapshot-field-missing');
  if (sn.type && !TYPES.includes(sn.type)) invalid.push('type-invalid:' + sn.type);
  if (sn.seat === 'james') { if (sn.type && sn.type !== 'summary') invalid.push('james-summary-only'); }
  else if (sn.seat === 'public') invalid.push('public-snapshot-denied');
  else if (sn.seat && sn.seat !== REGISTRAR && sn.seat !== 'commander')
    invalid.push('snapshot-seat-unknown:' + sn.seat);
  else if (sn.seat === 'commander' && sn.type === 'detail')
    invalid.push('snapshot-seat-not-registrar:commander');
  // 上游查询两页聚合(单次一致读):不传night/offline,挂队由本闸判。
  const upPages = [1, 2].map(page => receiptDispatchRegistrationQueryGate({
    query: { seat: REGISTRAR, purpose: 'snapshot-upstream', queryRef: 'snap-up-' + page,
      type: 'detail', page, pageSize: 10 },
    registrations: input.registrations, completed: input.completed }));
  const upValid = upPages.every(p => p.valid);
  if (!upValid) invalid.push('upstream-query-invalid');
  const upRows = upValid ? upPages.flatMap(p => p.rows) : [];
  const upByNo = new Map(upRows.map(r => [r.slipNo, r]));
  if (sn.type === 'detail') {
    if (!sn.approverSeat) invalid.push('approver-required');
    else if (sn.approverSeat === sn.seat) invalid.push('self-approve-forbidden');
    else if (sn.approverSeat !== 'commander')
      invalid.push('approver-not-commander:' + sn.approverSeat);
    if (sn.approvalConditional === true) invalid.push('approval-conditional-forbidden');
    if (sn.approvalVerdict && sn.approvalVerdict !== 'approve')
      invalid.push('approval-not-approve:' + sn.approvalVerdict);
    const seq = sn.snapshotSeq;
    if (!Number.isInteger(seq) || seq < 1) invalid.push('snapshot-seq-invalid:' + seq);
    else {
      if (seq === 1 && sn.prevSnapshotFingerprint) invalid.push('genesis-prev-must-be-empty');
      if (seq > 1 && !sn.prevSnapshotFingerprint) invalid.push('prev-fingerprint-required');
      if (sn.prevSnapshotFingerprint && !/^[0-9a-f]{12}$/.test(sn.prevSnapshotFingerprint))
        invalid.push('prev-fingerprint-invalid');
      if (sn.prevSeq !== undefined && (!Number.isInteger(sn.prevSeq) || sn.prevSeq >= seq))
        invalid.push('snapshot-seq-not-monotonic');
    }
    const clock = sn.logicalClock;
    if (!Number.isInteger(clock) || clock < 0) invalid.push('logical-clock-invalid:' + clock);
    else {
      if (sn.prevLogicalClock !== undefined
        && (!Number.isInteger(sn.prevLogicalClock) || clock < sn.prevLogicalClock))
        invalid.push('logical-clock-regressed');
      if (sn.nowLogicalClock !== undefined
        && (!Number.isInteger(sn.nowLogicalClock) || clock > sn.nowLogicalClock))
        invalid.push('logical-clock-from-future');
    }
    const ret = sn.retentionDays ?? 365;
    if (!Number.isInteger(ret) || ret < 1 || ret > RETENTION_DAYS_MAX)
      invalid.push('retention-days-invalid:' + sn.retentionDays);
    if (!sn.label || !/^[a-z][a-z0-9-]{2,31}$/.test(sn.label))
      invalid.push('label-invalid:' + sn.label);
  }
  if ((sn.rateCount ?? 1) > RATE_LIMIT) invalid.push('rate-limit');
  const fields = Array.isArray(sn.fields) && sn.fields.length ? sn.fields : PAYLOAD_FIELDS;
  for (const f of fields)
    if (!PAYLOAD_FIELDS.includes(f)) invalid.push('field-not-whitelisted:' + f);
  if (sn.wormClaim === true || sn.immutableClaim === true || sn.legalHoldClaim === true)
    invalid.push('worm-immutable-unproven');
  if (sn.deleteClaim === true || sn.deleteSnapshotClaim === true)
    invalid.push('delete-snapshot-forbidden');
  if (sn.restoreFromSnapshotClaim === true) invalid.push('restore-needs-separate-approval');
  if (sn.redispatchClaim === true) invalid.push('redispatch-forbidden');
  if (sn.recountClaim === true) invalid.push('recount-forbidden');
  if (sn.ackClaim === true) invalid.push('ack-forbidden');
  if (sn.overwriteClaim === true) invalid.push('overwrite-forbidden');
  if (sn.closedClaim === true || sn.snapshotDoneClaim === true || sn.effectiveClaim === true
    || sn.registeredClaim === true || sn.fourEvidenceClaim === true
    || sn.fullClaim === true)
    invalid.push('claim-forbidden');
  if (sn.executeClaim === true) invalid.push('execute-forbidden');
  const slips = Array.isArray(sn.slips) ? sn.slips : null;
  let matched = 0, partialSnapshot = false, torn = 0;
  const rows = [];
  if (sn.type === 'summary') {
    if (slips && slips.length) invalid.push('summary-with-slips');
  } else if (sn.type === 'detail') {
    if (!slips) invalid.push('slips-required');
    else if (!slips.length) invalid.push('slips-empty');
    else {
      if (slips.length > SLIP_CAP) invalid.push('slips-over-cap:' + slips.length);
      const seen = new Set();
      for (const no of slips) {
        if (!byNo[no]) { invalid.push('unknown-slip:' + no); continue; }
        if (seen.has(no)) { invalid.push('slip-duplicate:' + no); continue; }
        seen.add(no);
        const up = upByNo.get(no);
        if (upValid && !up) { invalid.push('upstream-row-missing:' + no); continue; }
        const presented = sn.presentedRows?.[no];
        if (presented && up
          && (presented.state !== up.state || presented.fingerprint !== up.fingerprint)) {
          torn++; invalid.push('torn-or-stale-row:' + no); continue;
        }
        const s = byNo[no];
        rows.push({ seq: s.seq, slipNo: s.slipNo, nodeKey: s.nodeKey,
          state: up?.state ?? null, queryFingerprint: s.queryFingerprint,
          snapshotRowFingerprint: sha('snapshot-row:' + (sn.snapshotSeq ?? '') + ':'
            + (sn.logicalClock ?? '') + ':' + s.snapshotFingerprint + ':'
            + (up?.state ?? '')).slice(0, 12) });
      }
      matched = rows.length;
      partialSnapshot = matched > 0 && matched < specs.length;
      if (sn.fullClaim === true && partialSnapshot) invalid.push('partial-not-full');
    }
  }
  const snapshotFingerprint = rows.length
    ? sha('snapshot-all:' + sn.snapshotSeq + ':' + sn.logicalClock + ':'
      + (sn.prevSnapshotFingerprint ?? 'genesis') + ':'
      + rows.map(r => r.slipNo + '=' + r.state + '=' + r.queryFingerprint).join('|')).slice(0, 12)
    : null;
  const sig = JSON.stringify([sn.seat, sn.type, sn.snapshotSeq ?? '', sn.logicalClock ?? '',
    sn.prevSnapshotFingerprint ?? '', sn.label ?? '', sn.retentionDays ?? 365,
    JSON.stringify(slips ?? []), fields.join(',')]);
  let duplicates = 0;
  const seenRefs = input.seenSnapshots ?? {};
  if (sn.snapshotRef && seenRefs[sn.snapshotRef]) {
    if (seenRefs[sn.snapshotRef] === sig) duplicates = 1;
    else invalid.push('snapshot-ref-reused-different');
  }
  const queued = input.night === true || input.offline === true;
  const valid = invalid.length === 0;
  const outRows = valid && !queued ? rows : [];
  return { valid, invalid: [...new Set(invalid)], type: sn.type ?? null,
    matched: valid && !queued ? matched : 0,
    partialSnapshot: valid && !queued ? partialSnapshot : false,
    torn, rows: outRows,
    states: [...new Set(outRows.map(r => r.state))],
    snapshotFingerprint: valid && !queued ? snapshotFingerprint : null,
    summary: valid ? (upPages[0]?.summary ?? null) : null,
    totalSlips: specs.length, expectedReceipts: 326, duplicates, queued,
    snapshotDone: false, ackProduced: false, stateMutated: false,
    dispatched: 0, counted: 0, closed: false, nextBatchUnlocked: 0,
    fourEvidence: '0/4', executable: false };
}
const REG = specs => specs.map(s => ({ registerRef: 'SIM-RREG-' + s.slipNo,
  registrarSeat: REGISTRAR, purpose: 'SIM-ONLY-register', slipNo: s.slipNo,
  fingerprint: s.fingerprint, slipFingerprint: s.slipFingerprint,
  auditFingerprint: s.auditFingerprint, retentionFingerprint: s.retentionFingerprint,
  antiDupeCode: s.antiDupeCode, rulerSeat: s.rulerSeat, channel: s.channel }));
const ALL = () => snapshotSpecs().map(s => s.slipNo);
const KEYS = () => snapshotSpecs().map(s => s.nodeKey);
const FULLREG = () => ({ registrations: REG(registrationSpecs()) });
const DONE = () => ({ ...FULLREG(), completed: KEYS() });
const SN = (extra = {}) => ({ snapshot: { seat: REGISTRAR, approverSeat: 'commander',
  purpose: 'reg-snapshot', snapshotRef: 'sn1', type: 'detail', label: 'daily-checkpoint',
  snapshotSeq: 1, logicalClock: 100, nowLogicalClock: 100, retentionDays: 365,
  slips: ALL(), ...extra } });
export function scenarios() {
  const S = (name, input) => { const r = receiptDispatchRegistrationSnapshotGate(input);
    return { name, valid: r.valid, matched: r.matched, partialSnapshot: r.partialSnapshot,
      torn: r.torn, rowCount: r.rows.length, states: r.states,
      snapshotFingerprint: r.snapshotFingerprint, summary: r.summary,
      duplicates: r.duplicates, queued: r.queued,
      snapshotDone: r.snapshotDone, closed: r.closed, invalid: r.invalid.slice(0, 3) }; };
  const sigFull = JSON.stringify([REGISTRAR, 'detail', 1, 100, '', 'daily-checkpoint',
    365, JSON.stringify(ALL()), PAYLOAD_FIELDS.join(',')]);
  const genesisFp = receiptDispatchRegistrationSnapshotGate({ ...SN(), ...FULLREG() })
    .snapshotFingerprint;
  return [
    S('full-snapshot', { ...SN(), ...FULLREG() }),
    S('empty-registration-snapshot', SN()),
    S('all-completed-snapshot', { ...SN(), ...DONE() }),
    S('partial-three', { ...SN({ slips: ALL().slice(0, 3) }), ...FULLREG() }),
    S('summary', { snapshot: { seat: REGISTRAR, purpose: 'reg-snapshot', snapshotRef: 'sn1', type: 'summary' }, ...FULLREG() }),
    S('james-summary', { snapshot: { seat: 'james', purpose: 'reg-snapshot', snapshotRef: 'sn1', type: 'summary' }, ...FULLREG() }),
    S('fields-subset', { ...SN({ fields: ['slipNo', 'state'] }), ...FULLREG() }),
    S('rate-boundary', { ...SN({ rateCount: 10 }), ...FULLREG() }),
    S('seq2-chained', { ...SN({ snapshotSeq: 2, prevSeq: 1, logicalClock: 101,
      nowLogicalClock: 101, prevLogicalClock: 100,
      prevSnapshotFingerprint: genesisFp }), ...FULLREG() }),
    S('clock-equal-prev', { ...SN({ snapshotSeq: 2, prevSeq: 1, logicalClock: 100,
      prevLogicalClock: 100, prevSnapshotFingerprint: genesisFp }), ...FULLREG() }),
    S('retention-max', { ...SN({ retentionDays: 3650 }), ...FULLREG() }),
    S('duplicate-idempotent', { ...SN(), ...FULLREG(), seenSnapshots: { sn1: sigFull } }),
    S('night-queue', { ...SN(), ...FULLREG(), night: true }),
    S('offline-queue', { ...SN(), ...FULLREG(), offline: true }),
    S('upstream-invalid', { ...SN(), registrations:
      REG(registrationSpecs()).map((e, i) => i === 0 ? { ...e, fingerprint: 'deadbeef0000' } : e) }),
    S('torn-row-state', { ...SN({ presentedRows: { [ALL()[0]]:
      { state: 'completed', fingerprint: snapshotSpecs()[0].queryFingerprint } } }), ...FULLREG() }),
    S('torn-row-fingerprint', { ...SN({ presentedRows: { [ALL()[0]]:
      { state: 'ready', fingerprint: 'deadbeef0000' } } }), ...FULLREG() }),
    S('snapshot-seat-commander', { ...SN({ seat: 'commander' }), ...FULLREG() }),
    S('approver-wrong', { ...SN({ approverSeat: 'liudi-s1' }), ...FULLREG() }),
    S('self-approve', { ...SN({ approverSeat: REGISTRAR }), ...FULLREG() }),
    S('approver-missing', { snapshot: { ...SN().snapshot, approverSeat: undefined }, ...FULLREG() }),
    S('approval-conditional', { ...SN({ approvalConditional: true }), ...FULLREG() }),
    S('approval-reject', { ...SN({ approvalVerdict: 'reject' }), ...FULLREG() }),
    S('james-detail', { ...SN({ seat: 'james' }), ...FULLREG() }),
    S('public-snapshot', SN({ seat: 'public' })),
    S('unknown-seat', SN({ seat: 'nobody' })),
    S('seq-zero', { ...SN({ snapshotSeq: 0 }), ...FULLREG() }),
    S('seq-fraction', { ...SN({ snapshotSeq: 1.5 }), ...FULLREG() }),
    S('genesis-with-prev', { ...SN({ prevSnapshotFingerprint: 'abcdef012345' }), ...FULLREG() }),
    S('seq2-prev-missing', { ...SN({ snapshotSeq: 2, prevSeq: 1 }), ...FULLREG() }),
    S('prev-fingerprint-invalid', { ...SN({ snapshotSeq: 2, prevSeq: 1,
      prevSnapshotFingerprint: 'XYZ' }), ...FULLREG() }),
    S('seq-not-monotonic', { ...SN({ snapshotSeq: 2, prevSeq: 2,
      prevSnapshotFingerprint: genesisFp }), ...FULLREG() }),
    S('clock-negative', { ...SN({ logicalClock: -1 }), ...FULLREG() }),
    S('clock-fraction', { ...SN({ logicalClock: 1.5 }), ...FULLREG() }),
    S('clock-regressed', { ...SN({ logicalClock: 99, prevLogicalClock: 100 }), ...FULLREG() }),
    S('clock-from-future', { ...SN({ logicalClock: 101, nowLogicalClock: 100 }), ...FULLREG() }),
    S('retention-zero', { ...SN({ retentionDays: 0 }), ...FULLREG() }),
    S('retention-over-max', { ...SN({ retentionDays: 3651 }), ...FULLREG() }),
    S('label-invalid', { ...SN({ label: 'Bad_Label' }), ...FULLREG() }),
    S('label-missing', { snapshot: { ...SN().snapshot, label: undefined }, ...FULLREG() }),
    S('worm-claim', { ...SN({ wormClaim: true }), ...FULLREG() }),
    S('delete-snapshot', { ...SN({ deleteSnapshotClaim: true }), ...FULLREG() }),
    S('restore-from-snapshot', { ...SN({ restoreFromSnapshotClaim: true }), ...FULLREG() }),
    S('redispatch-claim', { ...SN({ redispatchClaim: true }), ...FULLREG() }),
    S('recount-claim', { ...SN({ recountClaim: true }), ...FULLREG() }),
    S('slips-missing', { snapshot: { ...SN().snapshot, slips: undefined }, ...FULLREG() }),
    S('slips-empty', { ...SN({ slips: [] }), ...FULLREG() }),
    S('slips-over-cap', { ...SN({ slips: [...ALL(), ALL()[0]] }), ...FULLREG() }),
    S('slip-unknown', { ...SN({ slips: [...ALL().slice(0, 13), 'S5-ORD-099'] }), ...FULLREG() }),
    S('slip-duplicate', { ...SN({ slips: [ALL()[0], ALL()[0]] }), ...FULLREG() }),
    S('summary-with-slips', { snapshot: { seat: REGISTRAR, purpose: 'reg-snapshot',
      snapshotRef: 'sn1', type: 'summary', slips: ALL() }, ...FULLREG() }),
    S('purpose-missing', { snapshot: { ...SN().snapshot, purpose: undefined }, ...FULLREG() }),
    S('ref-missing', { snapshot: { ...SN().snapshot, snapshotRef: undefined }, ...FULLREG() }),
    S('type-invalid', SN({ type: 'dump' })),
    S('field-antidupe', { ...SN({ fields: ['slipNo', 'antiDupeCode'] }), ...FULLREG() }),
    S('field-evidence', { ...SN({ fields: ['slipNo', 'evidence'] }), ...FULLREG() }),
    S('rate-limit', { ...SN({ rateCount: 11 }), ...FULLREG() }),
    S('ref-reused-different', { ...SN(), ...FULLREG(), seenSnapshots: { sn1: 'other-sig' } }),
    S('ack-claim', { ...SN({ ackClaim: true }), ...FULLREG() }),
    S('snapshot-done-claim', { ...SN({ snapshotDoneClaim: true }), ...FULLREG() }),
    S('execute-claim', { ...SN({ executeClaim: true }), ...FULLREG() }),
    S('overwrite-claim', { ...SN({ overwriteClaim: true }), ...FULLREG() }),
    S('credential-key', { ...SN(), ...FULLREG(), apiToken: 'x' }),
    S('claim-closed', { ...SN(), ...FULLREG(), claim: 'closed' }),
    S('expected-353', { ...SN(), ...FULLREG(), claims: { expectedReceipts: 353 } }),
    S('ledger-additive', { ...SN(), ...FULLREG(), claims: { ledgerAdditive: true } }),
  ];
}
export async function buildReceiptDispatchRegistrationSnapshot() {
  const specs = snapshotSpecs();
  const totalFingerprint = sha(specs.map(s => s.snapshotFingerprint).join('|')).slice(0, 12);
  return { package: 'backup-receipt-dispatch-registration-snapshot-precondition',
    date: '2026-12-23', organ: 'backup', operator: REGISTRAR,
    fields: SNAPSHOT_FIELDS, payloadFields: PAYLOAD_FIELDS,
    retentionDaysMax: RETENTION_DAYS_MAX, gates: SNAPSHOT_GATES, specs,
    slipCount: specs.length,
    expectedReceipts: specs.reduce((a, s) => a + s.expectedReceipts, 0),
    expectedEvents: specs.reduce((a, s) => a + s.expectedEvents, 0),
    frontier: specs.filter(s => s.frontier).map(s => s.nodeKey),
    totalFingerprint, seatInconsistent: 6, fourEvidence: '0/4',
    scenarios: scenarios(),
    trueState: { registered: 0, snapshotted: 0, dispatched: 0, receipts: 0,
      counted: 0, accepted: false, closed: false, nextBatchUnlocked: 0 },
    flags: { executed: false, dispatched: false, registered: false, snapshotDone: false,
      cardShown: false, remoteWritten: false, decrypted: false, mounted: false,
      workflowModified: false, credentialTouched: false, deployed: false,
      accepted: false, closed: false, sent: false, deleted: false },
    executable: false, ruling: null };
}
const BLOCKED = ['upstream-invalid', 'torn-row-state', 'torn-row-fingerprint',
  'snapshot-seat-commander', 'approver-wrong', 'self-approve', 'approver-missing',
  'approval-conditional', 'approval-reject', 'james-detail', 'public-snapshot',
  'unknown-seat', 'seq-zero', 'seq-fraction', 'genesis-with-prev',
  'seq2-prev-missing', 'prev-fingerprint-invalid', 'seq-not-monotonic',
  'clock-negative', 'clock-fraction', 'clock-regressed', 'clock-from-future',
  'retention-zero', 'retention-over-max', 'label-invalid', 'label-missing',
  'worm-claim', 'delete-snapshot', 'restore-from-snapshot', 'redispatch-claim',
  'recount-claim', 'slips-missing', 'slips-empty', 'slips-over-cap', 'slip-unknown',
  'slip-duplicate', 'summary-with-slips', 'purpose-missing', 'ref-missing',
  'type-invalid', 'field-antidupe', 'field-evidence', 'rate-limit',
  'ref-reused-different', 'ack-claim', 'snapshot-done-claim', 'execute-claim',
  'overwrite-claim', 'credential-key', 'claim-closed', 'expected-353',
  'ledger-additive'];
export function validateReceiptDispatchRegistrationSnapshot(d) {
  const errs = [];
  if (d.slipCount !== 14 || d.expectedReceipts !== 326 || d.expectedEvents !== 342
    || d.seatInconsistent !== 6 || d.fields.length !== 11
    || d.payloadFields.length !== 7 || d.gates.length !== 12
    || d.retentionDaysMax !== 3650
    || JSON.stringify(d.frontier) !== JSON.stringify(['ledger', 'seat-ruling'])
    || new Set(d.specs.map(s => s.snapshotFingerprint)).size !== 14
    || new Set(d.specs.map(s => s.slipNo)).size !== 14
    || d.specs.some(s => s.snapshotFingerprint === s.queryFingerprint)
    || d.specs.some(s => s.registrarSeat !== 'liudi-s5' || s.rulerSeat !== 'commander'))
    errs.push('shape');
  const sc = Object.fromEntries(d.scenarios.map(s => [s.name, s]));
  const ok = (n, matched, partial) => { const s = sc[n];
    if (!s?.valid || s.matched !== matched || s.partialSnapshot !== partial
      || s.snapshotDone !== false || s.closed !== false)
      errs.push(n); };
  ok('full-snapshot', 14, false);
  ok('empty-registration-snapshot', 14, false);
  ok('all-completed-snapshot', 14, false);
  ok('partial-three', 3, true);
  ok('summary', 0, false);
  ok('james-summary', 0, false);
  ok('fields-subset', 14, false);
  ok('rate-boundary', 14, false);
  ok('seq2-chained', 14, false);
  ok('clock-equal-prev', 14, false);
  ok('retention-max', 14, false);
  ok('night-queue', 0, false);
  ok('offline-queue', 0, false);
  // 全登记:ready2/waiting12;空登记全unregistered;全完成全completed;指纹随状态异。
  if (sc['full-snapshot']?.summary?.ready !== 2
    || sc['full-snapshot']?.summary?.['registered-waiting-deps'] !== 12
    || sc['empty-registration-snapshot']?.summary?.unregistered !== 14
    || sc['all-completed-snapshot']?.summary?.completed !== 14
    || !sc['full-snapshot']?.snapshotFingerprint
    || sc['full-snapshot']?.snapshotFingerprint
      === sc['all-completed-snapshot']?.snapshotFingerprint
    || sc['seq2-chained']?.snapshotFingerprint
      === sc['full-snapshot']?.snapshotFingerprint) errs.push('snapshot-state');
  if (sc['torn-row-state']?.torn !== 1 || sc['torn-row-fingerprint']?.torn !== 1)
    errs.push('torn-count');
  if (!sc['night-queue']?.queued || !sc['offline-queue']?.queued) errs.push('queued');
  if (sc['duplicate-idempotent']?.duplicates !== 1 || !sc['duplicate-idempotent']?.valid)
    errs.push('dup');
  for (const n of BLOCKED) if (sc[n]?.valid) errs.push(n + '-not-blocked');
  if (d.trueState.registered !== 0 || d.trueState.snapshotted !== 0
    || d.trueState.counted !== 0 || d.executable !== false || d.ruling !== null)
    errs.push('true-state');
  for (const k of Object.keys(d.flags)) if (d.flags[k] !== false) errs.push('flag:' + k);
  return errs;
}
export function renderPage(d) {
  return `# 备份回执派单登记快照前置包(未发送)\n\n14单预期回执${d.expectedReceipts}封,全量快照matched14(ready2/waiting12)仍snapshotDone=false,真登记0真快照0真派发0,席位不一致${d.seatInconsistent}封未裁,四证${d.fourEvidence}。快照齐≠已快照落盘≠已销账。待指挥官验收,不自销账。\n`;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv.some(x => ['--snapshot', '--register', '--dispatch', '--execute', '--close', '--delete', '--restore'].includes(x))) {
    console.error('refused: precondition only, no snapshot/register/dispatch/restore/delete'); process.exit(2); }
  const d = await buildReceiptDispatchRegistrationSnapshot();
  const errs = validateReceiptDispatchRegistrationSnapshot(d);
  if (process.argv.includes('--write')) {
    writeFileSync(join(HERE, 'backup-receipt-dispatch-registration-snapshot-precondition-status-2026-12-23.json'), JSON.stringify(d, null, 1));
    writeFileSync(join(HERE, 'backup-receipt-dispatch-registration-snapshot-precondition-page-2026-12-23.md'), renderPage(d));
  }
  console.log(JSON.stringify({ slips: d.slipCount, expectedReceipts: d.expectedReceipts,
    expectedEvents: d.expectedEvents, frontier: d.frontier,
    totalFingerprint: d.totalFingerprint, errs,
    scenes: d.scenarios.map(s => `${s.name}:valid=${s.valid},matched=${s.matched},torn=${s.torn}`) }));
  process.exit(1); // 四证0/4报警态
}
