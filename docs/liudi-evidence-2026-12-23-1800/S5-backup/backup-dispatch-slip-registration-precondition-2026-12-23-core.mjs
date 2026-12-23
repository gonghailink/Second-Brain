// 接口卡五栏：归件=器官backup｜功能=备份派单登记前置包(回执全链总序14节点逐单派单登记规格:单号/防重码/依赖/前沿/预期回执,只读本地)｜输入=真调用上游总序NODES/orderMetrics/buildEdges+总对账layerSpecs｜输出=前置投影JSON+一页md｜唯一操作人=liudi-s5，验收=指挥官，不自销账、不派发、不真写、不删除、不真登记、不覆盖、不解密、不碰凭证、不弹卡。
// 真缺口:总序只判14节点谁先谁后、旧派单登记只判8批20单施工批——14节点逐单登记规格(单号/防重码/
// 13字段/依赖钉版/预期回执/裁席/前沿ready)无一处实算;同名件施工前文件0、开关账「备份派单登记」命中0。
// 本包真调用上游NODES/orderMetrics聚合,不复制流转判定、不改上游本体。
// 诚实口径:登记规格齐≠已登记≠已派发≠已计入≠已关闭≠四证齐(仍0/4);executable恒false;
// 席位不一致6封(批3/5)待指挥官裁不擅自合并;证据只记面名不记凭证值。
import { writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { NODES, NODE_KEYS, orderMetrics, buildEdges } from './backup-receipt-full-chain-total-order-precondition-2026-12-23-core.mjs';
import { layerSpecs } from './backup-receipt-full-chain-total-reconciliation-precondition-2026-12-23-core.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));
const sha = s => createHash('sha256').update(s).digest('hex');
const FORBIDDEN = ['token', 'secret', 'password', 'passphrase', 'credential'];
export const REGISTRAR = 'liudi-s5';
// 逐单登记规格提案:13字段;层单预期回执=该层规格封数27,席位裁定/关闭核各1封裁定回执(提案)。
export function slipSpecs() {
  const m = orderMetrics();
  const specsByLayer = layerSpecs();
  return m.order.map((key, i) => {
    const nd = NODES.find(n => n.key === key);
    const slip = {
      slipNo: 'S5-ORD-' + String(i + 1).padStart(3, '0'),
      nodeKey: key, zh: nd.zh, kind: nd.kind,
      registrar: REGISTRAR, rulerSeat: 'commander',
      deps: m.deps[key], unlocks: m.succ[key], depth: m.depth[key],
      expectedReceipts: nd.kind === 'layer' ? specsByLayer[key].length : 1,
      frontier: m.frontier.includes(key),
      antiDupeCode: sha('S5-ORD|' + key + '|' + m.deps[key].join(',')).slice(0, 12),
    };
    slip.fingerprint = sha(JSON.stringify(slip)).slice(0, 12);
    return slip;
  });
}
export const SLIP_FIELDS = ['slipNo', 'nodeKey', 'zh', 'kind', 'registrar', 'rulerSeat', 'deps', 'unlocks', 'depth', 'expectedReceipts', 'frontier', 'antiDupeCode', 'fingerprint'];
// 登记闸(干跑投影):登记单须钉规格指纹/单号/防重码,登记席≠裁席,ready=已登记∩依赖完成∩未已派。
export function registerGate({ registrations = [], completed = [] } = {}) {
  const specs = slipSpecs();
  const byNo = Object.fromEntries(specs.map(s => [s.slipNo, s]));
  const invalid = [], registered = new Map(), seenRef = new Map();
  let duplicates = 0;
  for (const e of registrations) {
    const errs = [];
    for (const k of Object.keys(e ?? {})) if (FORBIDDEN.some(f => k.toLowerCase().includes(f))) errs.push('credential-field:' + k);
    if (e?.mutate === true || e?.deleteOriginal === true || e?.overwrite === true) errs.push('registration-must-be-readonly');
    if (![REGISTRAR, 'commander', 'james'].includes(e?.registrarSeat)) errs.push(e?.registrarSeat === 'public' ? 'public-registration-denied' : 'registrar-seat-unknown');
    if (!e?.purpose || typeof e.purpose !== 'string' || e.purpose.length < 4) errs.push('purpose-required');
    if (!e?.registerRef) errs.push('register-ref-missing');
    const spec = byNo[e?.slipNo];
    if (!spec) errs.push('unknown-slip:' + e?.slipNo);
    else {
      if (e?.fingerprint !== spec.fingerprint) errs.push('fingerprint-drift');
      if (e?.antiDupeCode !== spec.antiDupeCode) errs.push('anti-dupe-drift');
      if (e?.rulerSeat !== spec.rulerSeat) errs.push('ruler-seat-mismatch');
      if (e?.registrarSeat === spec.rulerSeat) errs.push('registrar-equals-ruler');
    }
    if (e?.dispatchedClaim === true || e?.closedClaim === true || e?.fourEvidenceClaim === true) errs.push('dispatch-claim-forbidden');
    if (!errs.length && seenRef.has(e.registerRef)) {
      if (seenRef.get(e.registerRef) === e.slipNo) { duplicates++; continue; }
      errs.push('register-ref-reused-different');
    }
    if (!errs.length && registered.has(e.slipNo)) { duplicates++; continue; }
    if (errs.length) { invalid.push({ slipNo: e?.slipNo ?? null, errs: [...new Set(errs)] }); continue; }
    seenRef.set(e.registerRef, e.slipNo);
    registered.set(e.slipNo, spec);
  }
  const doneKeys = new Set(completed.filter(k => NODE_KEYS.includes(k)));
  const ready = [...registered.values()]
    .filter(s => s.deps.every(d => doneKeys.has(d)))
    .map(s => s.slipNo);
  return { registered: [...registered.keys()], ready, invalid, duplicates,
    dispatched: 0, closed: false, deleted: false, executable: false };
}
export async function buildRegistration() {
  const specs = slipSpecs();
  const m = orderMetrics();
  const root = layerSpecs().ledger;
  let n = 0;
  const reg = (slip, extra = {}) => ({ registerRef: 'SIM-ONLY-' + (++n), registrarSeat: REGISTRAR,
    purpose: 'SIM-ONLY-register', slipNo: slip.slipNo, fingerprint: slip.fingerprint,
    antiDupeCode: slip.antiDupeCode, rulerSeat: slip.rulerSeat, ...extra });
  const all = () => specs.map(s => reg(s));
  const frontierSlips = specs.filter(s => s.frontier);
  const mk = (name, registrations, completed = []) => ({ name, ...registerGate({ registrations, completed }) });
  const scenes = [
    mk('no-registration', []),
    mk('all-registered-frontier-ready', all()),
    mk('frontier-only-registered', frontierSlips.map(s => reg(s))),
    mk('frontier-completed-unlocks-next', all(), m.frontier),
    mk('all-completed-all-ready-not-dispatched', all(), NODE_KEYS),
    mk('duplicate-registration-idempotent', [reg(specs[0]), reg(specs[0])]),
    mk('ref-reused-different-denied', [{ ...reg(specs[0]), registerRef: 'SIM-ONLY-reuse' }, { ...reg(specs[1]), registerRef: 'SIM-ONLY-reuse' }]),
    mk('unknown-slip-denied', [reg({ slipNo: 'S5-ORD-999', fingerprint: 'x', antiDupeCode: 'y', rulerSeat: 'commander' })]),
    mk('fingerprint-drift-denied', [reg(specs[0], { fingerprint: 'deadbeef0000' })]),
    mk('anti-dupe-drift-denied', [reg(specs[0], { antiDupeCode: 'deadbeef0000' })]),
    mk('ruler-mismatch-denied', [reg(specs[0], { rulerSeat: 'james' })]),
    mk('registrar-equals-ruler-denied', [reg(specs[0], { registrarSeat: 'commander' })]),
    mk('public-denied', [reg(specs[0], { registrarSeat: 'public' })]),
    mk('unknown-seat-denied', [reg(specs[0], { registrarSeat: 'nobody' })]),
    mk('purpose-missing', [{ ...reg(specs[0]), purpose: undefined }]),
    mk('dispatched-claim-denied', [reg(specs[0], { dispatchedClaim: true })]),
    mk('closed-claim-denied', [reg(specs[0], { closedClaim: true })]),
    mk('four-evidence-claim-denied', [reg(specs[0], { fourEvidenceClaim: true })]),
    mk('mutate-denied', [reg(specs[0], { mutate: true })]),
    mk('credential-field-invalid', [reg(specs[0], { apiToken: 'x' })]),
    mk('skip-frontier-register-later-not-ready', [reg(specs.at(-1))]),
  ];
  const d = {
    organ: 'backup', operator: REGISTRAR, slips: specs, slipCount: specs.length,
    slipFields: SLIP_FIELDS, fieldCount: SLIP_FIELDS.length,
    nodeCount: NODES.length, edgeCount: buildEdges().length,
    frontier: m.frontier, frontierSlips: frontierSlips.map(s => s.slipNo),
    expectedReceiptsTotal: specs.reduce((a, s) => a + s.expectedReceipts, 0),
    layerSlips: specs.filter(s => s.kind === 'layer').length,
    totalReceipts: root.length,
    commanderReceipts: root.filter(s => s.rulerSeat === 'commander').length,
    jamesReceipts: root.filter(s => s.rulerSeat === 'james').length,
    seatMismatchReceipts: root.filter(s => !s.seatConsistent).length,
    seatMismatchBatches: [...new Set(root.filter(s => !s.seatConsistent).map(s => s.dispatchBatch))].sort(),
    scenes, trueRegistrations: 0, trueDispatched: 0, trueCounted: 0, fourEvidence: '0/4',
    judgement: 'dispatch-slip-registration-precondition-awaiting-registration',
    boundary: '登记规格齐≠已登记≠已派发≠已计入≠已关闭≠四证齐(仍0/4);14节点逐单13字段规格,单号/防重码/指纹14唯一,层单预期回执27封、席位裁定与关闭核各1封(提案),真前沿ledger+seat-ruling,ready=已登记∩依赖完成,登记席≠裁席,跳前沿登记不ready,宣称全挡,席位不一致6封(批3/5)待指挥官裁不擅自合并',
    executed: false, dispatched: false, registered: false, cardShown: false, remoteWritten: false,
    decrypted: false, mounted: false, workflowModified: false, credentialTouched: false,
    deployed: false, accepted: false, closed: false, sent: false, deleted: false, ruling: null,
  };
  d.fingerprint = sha(JSON.stringify(specs.map(s => s.fingerprint))).slice(0, 12);
  return d;
}
export function validateRegistration(d) {
  const errs = [];
  if (d.slipCount !== 14 || d.nodeCount !== 14 || d.layerSlips !== 12) errs.push('单数漂移');
  if (d.fieldCount !== 13) errs.push('字段数漂移');
  for (const f of ['slipNo', 'antiDupeCode', 'fingerprint'])
    if (new Set(d.slips.map(s => s[f])).size !== 14) errs.push(f + '不唯一');
  if (d.expectedReceiptsTotal !== 12 * 27 + 2) errs.push('预期回执漂移:' + d.expectedReceiptsTotal);
  if (!d.frontier.includes('ledger') || !d.frontier.includes('seat-ruling')) errs.push('真前沿漂移');
  if (d.totalReceipts !== 27 || d.commanderReceipts !== 19 || d.jamesReceipts !== 8) errs.push('封数漂移');
  if (d.seatMismatchReceipts !== 6 || d.seatMismatchBatches.join(',') !== '3,5') errs.push('席位不一致漂移');
  const sc = Object.fromEntries(d.scenes.map(s => [s.name, s]));
  if (sc['no-registration']?.registered.length !== 0) errs.push('基础场景漂移');
  const all = sc['all-registered-frontier-ready'];
  if (all?.registered.length !== 14 || all?.ready.length !== d.frontier.length || all?.dispatched !== 0) errs.push('全登记ready漂移');
  if (sc['all-completed-all-ready-not-dispatched']?.ready.length !== 14
    || sc['all-completed-all-ready-not-dispatched']?.closed !== false) errs.push('全完成漂移');
  if (sc['duplicate-registration-idempotent']?.registered.length !== 1
    || sc['duplicate-registration-idempotent']?.duplicates !== 1) errs.push('重复登记双记');
  if (sc['skip-frontier-register-later-not-ready']?.ready.length !== 0) errs.push('跳前沿ready漂移');
  for (const nm of ['ref-reused-different-denied', 'unknown-slip-denied', 'fingerprint-drift-denied',
    'anti-dupe-drift-denied', 'ruler-mismatch-denied', 'registrar-equals-ruler-denied', 'public-denied',
    'unknown-seat-denied', 'purpose-missing', 'dispatched-claim-denied', 'closed-claim-denied',
    'four-evidence-claim-denied', 'mutate-denied', 'credential-field-invalid'])
    if (!sc[nm]?.invalid?.length) errs.push(nm + '未挡');
  if (d.trueRegistrations || d.trueDispatched || d.trueCounted || d.fourEvidence !== '0/4') errs.push('真数漂移');
  for (const k of ['executed', 'dispatched', 'registered', 'cardShown', 'accepted', 'closed', 'sent', 'deleted'])
    if (d[k] !== false) errs.push(`${k}须false`);
  if (d.ruling !== null) errs.push('ruling须null');
  return errs;
}
export function renderPage(d) {
  return `# 备份派单登记前置包(2026-12-23,未发送)\n\n判定 ${d.judgement};${d.slipCount}单(12层单+席位裁定+关闭核,逐单${d.fieldCount}字段,单号/防重码/指纹14唯一,预期回执共${d.expectedReceiptsTotal}封提案,真前沿${d.frontier.join('+')}),真登记0、真派发0、席位不一致${d.seatMismatchReceipts}封(批${d.seatMismatchBatches.join('/')})待裁、四证0/4。\n\n${d.boundary}\n`;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv.some(x => ['--execute', '--dispatch', '--register', '--show-card', '--close', '--send', '--ack', '--deliver', '--return', '--archive', '--delete', '--query', '--export', '--import', '--audit', '--retain', '--purge', '--reconcile', '--order'].includes(x))) {
    console.error('拒绝:派单登记前置包只读本地不派发不真写'); process.exit(2);
  }
  const d = await buildRegistration();
  const errs = validateRegistration(d);
  if (process.argv.includes('--write')) {
    writeFileSync(join(HERE, 'backup-dispatch-slip-registration-precondition-status-2026-12-23.json'), JSON.stringify(d, null, 2) + '\n');
    writeFileSync(join(HERE, 'backup-dispatch-slip-registration-precondition-page-2026-12-23.md'), renderPage(d));
  }
  console.log(JSON.stringify({ judgement: d.judgement, slipCount: d.slipCount,
    expectedReceiptsTotal: d.expectedReceiptsTotal, frontier: d.frontier, frontierSlips: d.frontierSlips,
    scenes: d.scenes.map(s => `${s.name}:registered${s.registered.length}/ready${s.ready.length}/invalid${s.invalid.length}`),
    fourEvidence: d.fourEvidence, fingerprint: d.fingerprint, validateErrs: errs }, null, 2));
  process.exit(1); // 四证0/4报警态
}
