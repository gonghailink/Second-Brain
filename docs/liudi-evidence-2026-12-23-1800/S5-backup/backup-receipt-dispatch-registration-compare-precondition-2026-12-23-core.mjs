// 接口卡五栏：归件=器官backup｜功能=备份回执派单登记对比前置包(回执链14单登记两快照对比面:谁对比谁批准/左右快照序号时钟方向/同序分叉检出/左右指纹呈递对版/逐单状态跃迁与变更计数/状态回退检出/部分对比标记/呈递变更数对版/载荷白名单/限速/幂等/夜里离线/ack宣称,只读本地)｜输入=真调用querySpecs/receiptDispatchRegistrationQueryGate左右各两页聚合派生逐单状态+snapshotSpecs指纹基底｜输出=前置投影JSON+一页md｜唯一操作人=liudi-s5，验收=指挥官，不自销账、不派发、不真写、不真登记、不真合并、不真恢复、不删除、不解密、不碰凭证、不弹卡。
// 真缺口:派单登记/总序/审计/留存/查询/导出/导入/通知/订阅/催办/升级/回滚/冻结/延期/转让/合并/拆分/克隆/归档/恢复/快照各判本面——14单登记两快照对比面此前无一处实算(快照只判单时点一致读与链,查询只判活查,合并只判两源合一;左右方向/同序分叉/逐单跃迁计数/回退检出/呈递指纹与变更数对版无实算);同名件施工前文件0、开关账「备份回执派单登记对比」命中0。本包真调用上游查询闸左右聚合,不复制查询/登记/快照判定、不改上游本体。
// 诚实口径:对比齐≠已合并≠已恢复≠已登记≠已派发≠已计入≠已销账≠下批解锁≠四证齐(仍0/4);executable恒false;席位不一致6封待指挥官裁不擅自合并;预期326封不与台账27封混计(353整拒)。
import { writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { querySpecs, receiptDispatchRegistrationQueryGate, RESULT_FIELDS }
  from './backup-receipt-dispatch-registration-query-precondition-2026-12-23-core.mjs';
import { registrationSpecs }
  from './backup-receipt-dispatch-registration-precondition-2026-12-23-core.mjs';
import { snapshotSpecs }
  from './backup-receipt-dispatch-registration-snapshot-precondition-2026-12-23-core.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));
const sha = s => createHash('sha256').update(s).digest('hex');
const FORBIDDEN = ['token', 'secret', 'password', 'passphrase', 'credential'];
export const REGISTRAR = 'liudi-s5';
export const TYPES = ['detail', 'summary'];
export const SLIP_CAP = 14, RATE_LIMIT = 10;
export const RANK = { unregistered: 0, 'registered-waiting-deps': 1, ready: 2, completed: 3 };
export const COMPARE_FIELDS = ['seq', 'slipNo', 'nodeKey', 'deps', 'frontier',
  'expectedReceipts', 'expectedEvents', 'registrarSeat', 'rulerSeat',
  'snapshotFingerprint', 'compareFingerprint'];
export const PAYLOAD_FIELDS = RESULT_FIELDS; // 白名单7字段
export const COMPARE_GATES = [
  '对比席分级:对比只认liudi-s5/批准只认指挥官James只汇总/公开未知挡,指挥官不代对比明细',
  '左右快照序号正整数且右不小于左,逻辑时钟非负整数且右不小于左,逆序对比整拒',
  '同序同钟两快照逐单状态须一致,同序分叉整拒不冒充同一时点',
  '左右快照指纹按序号+时钟+逐单状态查询指纹重算,呈递指纹不对版整拒',
  '逐单跃迁逐名计数:变更/未变更/跃迁分布,呈递变更数与实算不对版整拒',
  '状态回退逐单检出计数,宣称无回退而实有回退整拒,回退不自动修复不合并',
  '缺单标partialCompare部分对比不冒充全量,未知单重复单整拒',
  '同compareRef异参复用覆盖挡,同参重复幂等只记dup不重对比',
  '对比不合并左右不恢复不覆盖不删原件,合并/恢复/删除宣称整拒',
  'WORM/不可变宣称未实证整拒,对比结果不冒充已落盘不可变',
  '载荷白名单7字段不带防重码与三钉与letterRef与证据',
  '夜里离线挂队不对比,单次14限速10提案,只前置不改状态不产生ack不宣称已对比销账'];
let _specs = null;
export function compareSpecs() { if (_specs) return _specs;
  const snap = Object.fromEntries(snapshotSpecs().map(s => [s.slipNo, s]));
  _specs = querySpecs().map(s => {
    const spec = { seq: s.seq, slipNo: s.slipNo, nodeKey: s.nodeKey, deps: s.deps,
      frontier: s.frontier, expectedReceipts: s.expectedReceipts,
      expectedEvents: s.expectedEvents, registrarSeat: s.registrarSeat,
      rulerSeat: s.rulerSeat, snapshotFingerprint: snap[s.slipNo].snapshotFingerprint };
    spec.compareFingerprint = sha('compare:' + JSON.stringify(spec)).slice(0, 12);
    return spec;
  });
  return _specs;
}
function sideRows(registrations, completed, tag) {
  const pages = [1, 2].map(page => receiptDispatchRegistrationQueryGate({
    query: { seat: REGISTRAR, purpose: 'compare-upstream', queryRef: 'cmp-' + tag + '-' + page,
      type: 'detail', page, pageSize: 10 }, registrations, completed }));
  return { valid: pages.every(p => p.valid),
    rows: pages.flatMap(p => p.rows), summary: pages[0]?.summary ?? null };
}
export function receiptDispatchRegistrationCompareGate(input = {}) {
  const invalid = [];
  const specs = compareSpecs();
  const byNo = Object.fromEntries(specs.map(s => [s.slipNo, s]));
  const cp = input.compare ?? {};
  for (const k of Object.keys(input ?? {}))
    if (FORBIDDEN.some(f => k.toLowerCase().includes(f))) invalid.push('credential-key:' + k);
  for (const k of Object.keys(cp ?? {}))
    if (FORBIDDEN.some(f => k.toLowerCase().includes(f))) invalid.push('credential-field:' + k);
  if (input.claim) invalid.push('claim:' + input.claim);
  if (input.claims?.expectedReceipts !== undefined && input.claims.expectedReceipts !== 326)
    invalid.push('claim-mismatch:expectedReceipts=' + input.claims.expectedReceipts + '!=326');
  if (input.claims?.ledgerAdditive === true)
    invalid.push('ledger-additive-forbidden:326+27=353');
  if (!cp.seat || !cp.purpose || typeof cp.purpose !== 'string' || cp.purpose.length < 4
    || !cp.compareRef || !cp.type) invalid.push('compare-field-missing');
  if (cp.type && !TYPES.includes(cp.type)) invalid.push('type-invalid:' + cp.type);
  if (cp.seat === 'james') { if (cp.type && cp.type !== 'summary') invalid.push('james-summary-only'); }
  else if (cp.seat === 'public') invalid.push('public-compare-denied');
  else if (cp.seat && cp.seat !== REGISTRAR && cp.seat !== 'commander')
    invalid.push('compare-seat-unknown:' + cp.seat);
  else if (cp.seat === 'commander' && cp.type === 'detail')
    invalid.push('compare-seat-not-registrar:commander');
  const left = sideRows(input.leftRegistrations, input.leftCompleted, 'left');
  const right = sideRows(input.rightRegistrations, input.rightCompleted, 'right');
  if (!left.valid) invalid.push('upstream-left-invalid');
  if (!right.valid) invalid.push('upstream-right-invalid');
  const leftByNo = new Map(left.rows.map(r => [r.slipNo, r]));
  const rightByNo = new Map(right.rows.map(r => [r.slipNo, r]));
  if (cp.type === 'detail') {
    if (!cp.approverSeat) invalid.push('approver-required');
    else if (cp.approverSeat === cp.seat) invalid.push('self-approve-forbidden');
    else if (cp.approverSeat !== 'commander')
      invalid.push('approver-not-commander:' + cp.approverSeat);
    if (cp.approvalConditional === true) invalid.push('approval-conditional-forbidden');
    if (cp.approvalVerdict && cp.approvalVerdict !== 'approve')
      invalid.push('approval-not-approve:' + cp.approvalVerdict);
  }
  for (const [k, v] of [['leftSeq', cp.leftSeq], ['rightSeq', cp.rightSeq]])
    if (!Number.isInteger(v) || v < 1) invalid.push(k + '-invalid:' + v);
  for (const [k, v] of [['leftClock', cp.leftClock], ['rightClock', cp.rightClock]])
    if (!Number.isInteger(v) || v < 0) invalid.push(k + '-invalid:' + v);
  if (Number.isInteger(cp.leftSeq) && Number.isInteger(cp.rightSeq) && cp.rightSeq < cp.leftSeq)
    invalid.push('snapshot-order-reversed');
  if (Number.isInteger(cp.leftClock) && Number.isInteger(cp.rightClock) && cp.rightClock < cp.leftClock)
    invalid.push('logical-clock-reversed');
  if ((cp.rateCount ?? 1) > RATE_LIMIT) invalid.push('rate-limit');
  const fields = Array.isArray(cp.fields) && cp.fields.length ? cp.fields : PAYLOAD_FIELDS;
  for (const f of fields)
    if (!PAYLOAD_FIELDS.includes(f)) invalid.push('field-not-whitelisted:' + f);
  if (cp.wormClaim === true || cp.immutableClaim === true) invalid.push('worm-immutable-unproven');
  if (cp.mergeClaim === true) invalid.push('merge-forbidden');
  if (cp.restoreClaim === true) invalid.push('restore-needs-separate-approval');
  if (cp.deleteClaim === true) invalid.push('delete-forbidden');
  if (cp.overwriteClaim === true) invalid.push('overwrite-forbidden');
  if (cp.ackClaim === true) invalid.push('ack-forbidden');
  if (cp.closedClaim === true || cp.compareDoneClaim === true || cp.effectiveClaim === true
    || cp.registeredClaim === true || cp.fourEvidenceClaim === true || cp.fullClaim === true)
    invalid.push('claim-forbidden');
  if (cp.executeClaim === true) invalid.push('execute-forbidden');
  const slips = Array.isArray(cp.slips) ? cp.slips : null;
  let scope = specs.map(s => s.slipNo), partialCompare = false;
  if (cp.type === 'summary') {
    if (slips && slips.length) invalid.push('summary-with-slips');
  } else if (cp.type === 'detail') {
    if (!slips) invalid.push('slips-required');
    else if (!slips.length) invalid.push('slips-empty');
    else {
      if (slips.length > SLIP_CAP) invalid.push('slips-over-cap:' + slips.length);
      const seen = new Set(); scope = [];
      for (const no of slips) {
        if (!byNo[no]) { invalid.push('unknown-slip:' + no); continue; }
        if (seen.has(no)) { invalid.push('slip-duplicate:' + no); continue; }
        seen.add(no); scope.push(no);
      }
      partialCompare = scope.length > 0 && scope.length < specs.length;
      if (cp.fullClaim === true && partialCompare) invalid.push('partial-not-full');
    }
  }
  const rows = [];
  if (left.valid && right.valid) {
    for (const no of scope) {
      const l = leftByNo.get(no), r = rightByNo.get(no);
      if (!l || !r) { invalid.push('upstream-row-missing:' + no); continue; }
      rows.push({ seq: byNo[no].seq, slipNo: no, nodeKey: byNo[no].nodeKey,
        leftState: l.state, rightState: r.state, changed: l.state !== r.state,
        regression: RANK[r.state] < RANK[l.state],
        transition: l.state + '->' + r.state });
    }
  }
  const changed = rows.filter(r => r.changed).length;
  const regressions = rows.filter(r => r.regression).length;
  const transitions = {};
  for (const r of rows) transitions[r.transition] = (transitions[r.transition] ?? 0) + 1;
  if (cp.leftSeq === cp.rightSeq && cp.leftClock === cp.rightClock && changed > 0)
    invalid.push('same-seq-divergent:' + changed);
  if (cp.noRegressionClaim === true && regressions > 0)
    invalid.push('regression-present:' + regressions);
  if (cp.presentedChanged !== undefined && cp.presentedChanged !== changed)
    invalid.push('presented-changed-mismatch:' + cp.presentedChanged + '!=' + changed);
  const sideFp = (seq, clock, bySide) => sha('snapshot-all:' + seq + ':' + clock + ':genesis:'
    + scope.map(no => no + '=' + (bySide.get(no)?.state ?? '')
      + '=' + (bySide.get(no)?.fingerprint ?? '')).join('|')).slice(0, 12);
  const leftFingerprint = left.valid ? sideFp(cp.leftSeq, cp.leftClock, leftByNo) : null;
  const rightFingerprint = right.valid ? sideFp(cp.rightSeq, cp.rightClock, rightByNo) : null;
  if (cp.presentedLeftFingerprint !== undefined && cp.presentedLeftFingerprint !== leftFingerprint)
    invalid.push('left-fingerprint-mismatch');
  if (cp.presentedRightFingerprint !== undefined && cp.presentedRightFingerprint !== rightFingerprint)
    invalid.push('right-fingerprint-mismatch');
  const sig = JSON.stringify([cp.seat, cp.type, cp.leftSeq ?? '', cp.rightSeq ?? '',
    cp.leftClock ?? '', cp.rightClock ?? '', JSON.stringify(scope), fields.join(',')]);
  let duplicates = 0;
  const seenRefs = input.seenCompares ?? {};
  if (cp.compareRef && seenRefs[cp.compareRef]) {
    if (seenRefs[cp.compareRef] === sig) duplicates = 1;
    else invalid.push('compare-ref-reused-different');
  }
  const queued = input.night === true || input.offline === true;
  const valid = invalid.length === 0;
  const outRows = valid && !queued && cp.type === 'detail' ? rows : [];
  return { valid, invalid: [...new Set(invalid)], type: cp.type ?? null,
    matched: valid && !queued ? rows.length : 0,
    changed: valid && !queued ? changed : 0,
    unchanged: valid && !queued ? rows.length - changed : 0,
    regressions: valid && !queued ? regressions : 0,
    transitions: valid && !queued ? transitions : {},
    partialCompare: valid && !queued ? partialCompare : false,
    rows: outRows, leftFingerprint: valid && !queued ? leftFingerprint : null,
    rightFingerprint: valid && !queued ? rightFingerprint : null,
    leftSummary: valid ? left.summary : null, rightSummary: valid ? right.summary : null,
    totalSlips: specs.length, expectedReceipts: 326, duplicates, queued,
    compareDone: false, merged: false, ackProduced: false, stateMutated: false,
    dispatched: 0, counted: 0, closed: false, nextBatchUnlocked: 0,
    fourEvidence: '0/4', executable: false };
}
const REG = specs => specs.map(s => ({ registerRef: 'SIM-RREG-' + s.slipNo,
  registrarSeat: REGISTRAR, purpose: 'SIM-ONLY-register', slipNo: s.slipNo,
  fingerprint: s.fingerprint, slipFingerprint: s.slipFingerprint,
  auditFingerprint: s.auditFingerprint, retentionFingerprint: s.retentionFingerprint,
  antiDupeCode: s.antiDupeCode, rulerSeat: s.rulerSeat, channel: s.channel }));
const ALL = () => compareSpecs().map(s => s.slipNo);
const KEYS = () => compareSpecs().map(s => s.nodeKey);
const FULL = () => REG(registrationSpecs());
const CP = (extra = {}) => ({ compare: { seat: REGISTRAR, approverSeat: 'commander',
  purpose: 'reg-compare', compareRef: 'cp1', type: 'detail',
  leftSeq: 1, rightSeq: 2, leftClock: 100, rightClock: 101, slips: ALL(), ...extra } });
const BOTH_FULL = () => ({ leftRegistrations: FULL(), rightRegistrations: FULL() });
export function scenarios() {
  const S = (name, input) => { const r = receiptDispatchRegistrationCompareGate(input);
    return { name, valid: r.valid, matched: r.matched, changed: r.changed,
      unchanged: r.unchanged, regressions: r.regressions, transitions: r.transitions,
      partialCompare: r.partialCompare, rowCount: r.rows.length,
      leftFingerprint: r.leftFingerprint, rightFingerprint: r.rightFingerprint,
      duplicates: r.duplicates, queued: r.queued,
      compareDone: r.compareDone, closed: r.closed, invalid: r.invalid.slice(0, 3) }; };
  const sigFull = JSON.stringify([REGISTRAR, 'detail', 1, 2, 100, 101,
    JSON.stringify(ALL()), PAYLOAD_FIELDS.join(',')]);
  const base = receiptDispatchRegistrationCompareGate({ ...CP(), ...BOTH_FULL() });
  return [
    S('identical-full', { ...CP(), ...BOTH_FULL() }),
    S('empty-to-full', { ...CP(), rightRegistrations: FULL() }),
    S('full-to-completed', { ...CP(), leftRegistrations: FULL(),
      rightRegistrations: FULL(), rightCompleted: KEYS() }),
    S('empty-to-completed', { ...CP(), rightRegistrations: FULL(), rightCompleted: KEYS() }),
    S('full-to-empty-regression', { ...CP(), leftRegistrations: FULL() }),
    S('frontier-progress', { ...CP(), leftRegistrations: FULL(),
      rightRegistrations: FULL(), rightCompleted: ['ledger', 'seat-ruling'] }),
    S('partial-three', { ...CP({ slips: ALL().slice(0, 3) }),
      rightRegistrations: FULL() }),
    S('summary', { compare: { seat: REGISTRAR, purpose: 'reg-compare', compareRef: 'cp1',
      type: 'summary', leftSeq: 1, rightSeq: 2, leftClock: 100, rightClock: 101 },
      ...BOTH_FULL() }),
    S('james-summary', { compare: { seat: 'james', purpose: 'reg-compare', compareRef: 'cp1',
      type: 'summary', leftSeq: 1, rightSeq: 2, leftClock: 100, rightClock: 101 },
      rightRegistrations: FULL() }),
    S('fields-subset', { ...CP({ fields: ['slipNo', 'state'] }), ...BOTH_FULL() }),
    S('rate-boundary', { ...CP({ rateCount: 10 }), ...BOTH_FULL() }),
    S('same-seq-identical', { ...CP({ leftSeq: 2, leftClock: 101 }), ...BOTH_FULL() }),
    S('presented-fingerprints-ok', { ...CP({ presentedLeftFingerprint: base.leftFingerprint,
      presentedRightFingerprint: base.rightFingerprint, presentedChanged: 0 }), ...BOTH_FULL() }),
    S('duplicate-idempotent', { ...CP(), ...BOTH_FULL(), seenCompares: { cp1: sigFull } }),
    S('night-queue', { ...CP(), ...BOTH_FULL(), night: true }),
    S('offline-queue', { ...CP(), ...BOTH_FULL(), offline: true }),
    S('upstream-left-invalid', { ...CP(),
      leftRegistrations: FULL().map((e, i) => i === 0 ? { ...e, fingerprint: 'deadbeef0000' } : e),
      rightRegistrations: FULL() }),
    S('upstream-right-invalid', { ...CP(), leftRegistrations: FULL(),
      rightRegistrations: FULL().map((e, i) => i === 0 ? { ...e, fingerprint: 'deadbeef0000' } : e) }),
    S('same-seq-divergent', { ...CP({ leftSeq: 2, leftClock: 101 }),
      rightRegistrations: FULL() }),
    S('order-reversed', { ...CP({ leftSeq: 3, rightSeq: 2 }), ...BOTH_FULL() }),
    S('clock-reversed', { ...CP({ leftClock: 102, rightClock: 101 }), ...BOTH_FULL() }),
    S('seq-invalid', { ...CP({ leftSeq: 0 }), ...BOTH_FULL() }),
    S('seq-fraction', { ...CP({ rightSeq: 2.5 }), ...BOTH_FULL() }),
    S('clock-negative', { ...CP({ leftClock: -1 }), ...BOTH_FULL() }),
    S('clock-fraction', { ...CP({ rightClock: 101.5 }), ...BOTH_FULL() }),
    S('left-fingerprint-mismatch', { ...CP({ presentedLeftFingerprint: 'deadbeef0000' }), ...BOTH_FULL() }),
    S('right-fingerprint-mismatch', { ...CP({ presentedRightFingerprint: 'deadbeef0000' }), ...BOTH_FULL() }),
    S('presented-changed-mismatch', { ...CP({ presentedChanged: 5 }), ...BOTH_FULL() }),
    S('no-regression-claim-false', { ...CP({ noRegressionClaim: true }),
      leftRegistrations: FULL() }),
    S('compare-seat-commander', { ...CP({ seat: 'commander' }), ...BOTH_FULL() }),
    S('approver-wrong', { ...CP({ approverSeat: 'liudi-s1' }), ...BOTH_FULL() }),
    S('self-approve', { ...CP({ approverSeat: REGISTRAR }), ...BOTH_FULL() }),
    S('approver-missing', { compare: { ...CP().compare, approverSeat: undefined }, ...BOTH_FULL() }),
    S('approval-conditional', { ...CP({ approvalConditional: true }), ...BOTH_FULL() }),
    S('approval-reject', { ...CP({ approvalVerdict: 'reject' }), ...BOTH_FULL() }),
    S('james-detail', { ...CP({ seat: 'james' }), ...BOTH_FULL() }),
    S('public-compare', CP({ seat: 'public' })),
    S('unknown-seat', CP({ seat: 'nobody' })),
    S('merge-claim', { ...CP({ mergeClaim: true }), ...BOTH_FULL() }),
    S('restore-claim', { ...CP({ restoreClaim: true }), ...BOTH_FULL() }),
    S('delete-claim', { ...CP({ deleteClaim: true }), ...BOTH_FULL() }),
    S('worm-claim', { ...CP({ wormClaim: true }), ...BOTH_FULL() }),
    S('slips-missing', { compare: { ...CP().compare, slips: undefined }, ...BOTH_FULL() }),
    S('slips-empty', { ...CP({ slips: [] }), ...BOTH_FULL() }),
    S('slips-over-cap', { ...CP({ slips: [...ALL(), ALL()[0]] }), ...BOTH_FULL() }),
    S('slip-unknown', { ...CP({ slips: [...ALL().slice(0, 13), 'S5-ORD-099'] }), ...BOTH_FULL() }),
    S('slip-duplicate', { ...CP({ slips: [ALL()[0], ALL()[0]] }), ...BOTH_FULL() }),
    S('summary-with-slips', { compare: { seat: REGISTRAR, purpose: 'reg-compare',
      compareRef: 'cp1', type: 'summary', leftSeq: 1, rightSeq: 2,
      leftClock: 100, rightClock: 101, slips: ALL() }, ...BOTH_FULL() }),
    S('purpose-missing', { compare: { ...CP().compare, purpose: undefined }, ...BOTH_FULL() }),
    S('ref-missing', { compare: { ...CP().compare, compareRef: undefined }, ...BOTH_FULL() }),
    S('type-invalid', CP({ type: 'diff' })),
    S('field-antidupe', { ...CP({ fields: ['slipNo', 'antiDupeCode'] }), ...BOTH_FULL() }),
    S('field-evidence', { ...CP({ fields: ['slipNo', 'evidence'] }), ...BOTH_FULL() }),
    S('rate-limit', { ...CP({ rateCount: 11 }), ...BOTH_FULL() }),
    S('ref-reused-different', { ...CP(), ...BOTH_FULL(), seenCompares: { cp1: 'other-sig' } }),
    S('ack-claim', { ...CP({ ackClaim: true }), ...BOTH_FULL() }),
    S('compare-done-claim', { ...CP({ compareDoneClaim: true }), ...BOTH_FULL() }),
    S('execute-claim', { ...CP({ executeClaim: true }), ...BOTH_FULL() }),
    S('overwrite-claim', { ...CP({ overwriteClaim: true }), ...BOTH_FULL() }),
    S('credential-key', { ...CP(), ...BOTH_FULL(), apiToken: 'x' }),
    S('claim-closed', { ...CP(), ...BOTH_FULL(), claim: 'closed' }),
    S('expected-353', { ...CP(), ...BOTH_FULL(), claims: { expectedReceipts: 353 } }),
    S('ledger-additive', { ...CP(), ...BOTH_FULL(), claims: { ledgerAdditive: true } }),
  ];
}
export async function buildReceiptDispatchRegistrationCompare() {
  const specs = compareSpecs();
  const totalFingerprint = sha(specs.map(s => s.compareFingerprint).join('|')).slice(0, 12);
  return { package: 'backup-receipt-dispatch-registration-compare-precondition',
    date: '2026-12-23', organ: 'backup', operator: REGISTRAR,
    fields: COMPARE_FIELDS, payloadFields: PAYLOAD_FIELDS, gates: COMPARE_GATES, specs,
    slipCount: specs.length,
    expectedReceipts: specs.reduce((a, s) => a + s.expectedReceipts, 0),
    expectedEvents: specs.reduce((a, s) => a + s.expectedEvents, 0),
    frontier: specs.filter(s => s.frontier).map(s => s.nodeKey),
    totalFingerprint, seatInconsistent: 6, fourEvidence: '0/4',
    scenarios: scenarios(),
    trueState: { registered: 0, compared: 0, merged: 0, dispatched: 0, receipts: 0,
      counted: 0, accepted: false, closed: false, nextBatchUnlocked: 0 },
    flags: { executed: false, dispatched: false, registered: false, compareDone: false,
      merged: false, cardShown: false, remoteWritten: false, decrypted: false,
      mounted: false, workflowModified: false, credentialTouched: false,
      deployed: false, accepted: false, closed: false, sent: false, deleted: false },
    executable: false, ruling: null };
}
const BLOCKED = ['upstream-left-invalid', 'upstream-right-invalid', 'same-seq-divergent',
  'order-reversed', 'clock-reversed', 'seq-invalid', 'seq-fraction', 'clock-negative',
  'clock-fraction', 'left-fingerprint-mismatch', 'right-fingerprint-mismatch',
  'presented-changed-mismatch', 'no-regression-claim-false', 'compare-seat-commander',
  'approver-wrong', 'self-approve', 'approver-missing', 'approval-conditional',
  'approval-reject', 'james-detail', 'public-compare', 'unknown-seat', 'merge-claim',
  'restore-claim', 'delete-claim', 'worm-claim', 'slips-missing', 'slips-empty',
  'slips-over-cap', 'slip-unknown', 'slip-duplicate', 'summary-with-slips',
  'purpose-missing', 'ref-missing', 'type-invalid', 'field-antidupe', 'field-evidence',
  'rate-limit', 'ref-reused-different', 'ack-claim', 'compare-done-claim',
  'execute-claim', 'overwrite-claim', 'credential-key', 'claim-closed',
  'expected-353', 'ledger-additive'];
export function validateReceiptDispatchRegistrationCompare(d) {
  const errs = [];
  if (d.slipCount !== 14 || d.expectedReceipts !== 326 || d.expectedEvents !== 342
    || d.seatInconsistent !== 6 || d.fields.length !== 11
    || d.payloadFields.length !== 7 || d.gates.length !== 12
    || JSON.stringify(d.frontier) !== JSON.stringify(['ledger', 'seat-ruling'])
    || new Set(d.specs.map(s => s.compareFingerprint)).size !== 14
    || new Set(d.specs.map(s => s.slipNo)).size !== 14
    || d.specs.some(s => s.compareFingerprint === s.snapshotFingerprint)
    || d.specs.some(s => s.registrarSeat !== 'liudi-s5' || s.rulerSeat !== 'commander'))
    errs.push('shape');
  const sc = Object.fromEntries(d.scenarios.map(s => [s.name, s]));
  const ok = (n, matched, changed, partial) => { const s = sc[n];
    if (!s?.valid || s.matched !== matched || s.changed !== changed
      || s.partialCompare !== partial || s.compareDone !== false || s.closed !== false)
      errs.push(n); };
  ok('identical-full', 14, 0, false);
  ok('empty-to-full', 14, 14, false);
  ok('full-to-completed', 14, 14, false);
  ok('empty-to-completed', 14, 14, false);
  ok('full-to-empty-regression', 14, 14, false);
  ok('partial-three', 3, 3, true);
  ok('summary', 14, 0, false);
  ok('james-summary', 14, 14, false);
  ok('fields-subset', 14, 0, false);
  ok('rate-boundary', 14, 0, false);
  ok('same-seq-identical', 14, 0, false);
  ok('presented-fingerprints-ok', 14, 0, false);
  ok('night-queue', 0, 0, false);
  ok('offline-queue', 0, 0, false);
  if (sc['full-to-empty-regression']?.regressions !== 14
    || sc['empty-to-full']?.regressions !== 0
    || sc['identical-full']?.unchanged !== 14
    || sc['identical-full']?.leftFingerprint === sc['identical-full']?.rightFingerprint
    || sc['empty-to-full']?.transitions?.['unregistered->ready'] !== 2
    || sc['empty-to-full']?.transitions?.['unregistered->registered-waiting-deps'] !== 12
    || !(sc['frontier-progress']?.valid)) errs.push('compare-state');
  if (!sc['night-queue']?.queued || !sc['offline-queue']?.queued) errs.push('queued');
  if (sc['duplicate-idempotent']?.duplicates !== 1 || !sc['duplicate-idempotent']?.valid)
    errs.push('dup');
  for (const n of BLOCKED) if (sc[n]?.valid) errs.push(n + '-not-blocked');
  if (d.trueState.registered !== 0 || d.trueState.compared !== 0
    || d.trueState.merged !== 0 || d.trueState.counted !== 0
    || d.executable !== false || d.ruling !== null) errs.push('true-state');
  for (const k of Object.keys(d.flags)) if (d.flags[k] !== false) errs.push('flag:' + k);
  return errs;
}
export function renderPage(d) {
  return `# 备份回执派单登记对比前置包(未发送)\n\n14单预期回执${d.expectedReceipts}封,同态对比changed0、空到全登记changed14仍compareDone=false,真登记0真对比0真合并0真派发0,席位不一致${d.seatInconsistent}封未裁,四证${d.fourEvidence}。对比齐≠已合并≠已销账。待指挥官验收,不自销账。\n`;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv.some(x => ['--compare', '--merge', '--register', '--dispatch', '--execute', '--close', '--delete', '--restore'].includes(x))) {
    console.error('refused: precondition only, no compare/merge/register/dispatch/restore/delete'); process.exit(2); }
  const d = await buildReceiptDispatchRegistrationCompare();
  const errs = validateReceiptDispatchRegistrationCompare(d);
  if (process.argv.includes('--write')) {
    writeFileSync(join(HERE, 'backup-receipt-dispatch-registration-compare-precondition-status-2026-12-23.json'), JSON.stringify(d, null, 1));
    writeFileSync(join(HERE, 'backup-receipt-dispatch-registration-compare-precondition-page-2026-12-23.md'), renderPage(d));
  }
  console.log(JSON.stringify({ slips: d.slipCount, expectedReceipts: d.expectedReceipts,
    expectedEvents: d.expectedEvents, frontier: d.frontier,
    totalFingerprint: d.totalFingerprint, errs,
    scenes: d.scenarios.map(s => `${s.name}:valid=${s.valid},matched=${s.matched},changed=${s.changed},reg=${s.regressions}`) }));
  process.exit(1); // 四证0/4报警态
}
