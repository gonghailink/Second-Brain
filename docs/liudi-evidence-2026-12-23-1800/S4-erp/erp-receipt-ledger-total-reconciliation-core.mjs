// 接口卡五栏（S4续真缺口，只读本地不弹卡不接真账）
// ①归件: 器官ERP+面板 ②唯一操作人: liudi-s4（不弹卡、不追加本体、不点亮、不部署、不自销账）
// ③输入: ERP开卡前置总对账buildTotal/validateTotal（必需回执48封=逐场施工+脚本登记+
//        句式登记×16）+追加回执闸buildGate/validateGate（补丁/式样/逐波追加9封）
//        +点亮验收buildLighting/validateLighting（逐波点亮7封）真调用；回执样本仅SIM-ONLY
// ④输出: 全链回执台账总对账——逐封登记在册/席位、施工回执16封与追加9+点亮7封逐场
//        映射防重复计（毛64封→提案去重48封）、真账P5/P11单独James1封不混批、
//        台账闸情景实算（同信跨封整组作废/带条件/错席/登记席=裁席/凭证键全挡）+总判定
// ⑤边界: synthetic=true、appendReady/applied/appendedToBody/panelLit/deployed/executed/
//        accepted/cardShown/announced/scriptWritten/registered/trueLedgerConnected=false、
//        ruling=null；台账齐≠回执已到≠已裁≠已弹卡≠已追加≠已点亮≠已接真账；
//        去重映射口径/登记落点待指挥官裁，真账P5/P11升James。
// 真缺口: 开卡总对账只覆48封、追加闸只覆9封、点亮只覆7封——开卡48封里16封施工回执
// 与追加9+点亮7封逐场对应，同一封回执会不会跨层重复计、全链到底欠几封归哪席、
// 同一letterRef跨封复用怎样挡，此前无一处实算；同名件施工前文件0、开关账
// 「ERP回执台账」命中0。本包真调用三层build/validate聚合，不复制判定、不改上游本体。
import { writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { buildTotal, validateTotal }
  from './erp-card-precondition-total-reconciliation-core.mjs';
import { buildGate, validateGate } from './erp-append-receipt-gate-dryrun-core.mjs';
import { buildLighting, validateLighting }
  from './erp-lighting-acceptance-precondition-core.mjs';
const dir = new URL('./', import.meta.url);
const sha = s => createHash('sha256').update(s).digest('hex');
const FORBIDDEN_KEYS = ['token', 'secret', 'password', 'apiKey', 'api_key',
  'credential', 'privateKey', 'accessKey'];
// 施工回执16封 <-> 追加9封+点亮7封逐场映射（提案口径，待指挥官裁；裁前毛数64与
// 去重48两数并列明示，不擅自合并计数）
export const CONSTRUCTION_MAP = {
  'patch-construction': 'append:patch-execution',
  'style-construction': 'append:style-finalization',
  ...Object.fromEntries([1,2,3,4,5,6,7].map(w =>
    [`append-construction-wave${w}`, `append:append-wave${w}`])),
  ...Object.fromEntries([1,2,3,4,5,6,7].map(w =>
    [`lighting-construction-wave${w}`, `lighting:lighting-wave${w}`])),
};
export function ledgerRows(total) {
  const rows = [];
  for (const r of total.receiptLedger)
    rows.push({ id: `card:${r.stepId}:${r.kind}`, layer: 'card', stepId: r.stepId,
      kind: r.kind, seat: r.seat, onFile: false,
      mapsTo: r.kind === 'construction-receipt' ? CONSTRUCTION_MAP[r.stepId] : null });
  rows.push({ id: 'append:patch-execution', layer: 'append', stepId: 'patch-construction',
    kind: 'patch-execution', seat: 'commander', onFile: false, mapsTo: null });
  rows.push({ id: 'append:style-finalization', layer: 'append', stepId: 'style-construction',
    kind: 'style-finalization', seat: 'commander', onFile: false, mapsTo: null });
  for (let w = 1; w <= 7; w++)
    rows.push({ id: `append:append-wave${w}`, layer: 'append',
      stepId: `append-construction-wave${w}`, kind: 'append-wave', wave: w,
      seat: 'commander', onFile: false, mapsTo: null });
  for (let w = 1; w <= 7; w++)
    rows.push({ id: `lighting:lighting-wave${w}`, layer: 'lighting',
      stepId: `lighting-construction-wave${w}`, kind: 'lighting-wave', wave: w,
      seat: 'commander', onFile: false, mapsTo: null });
  return rows;
}
// 台账闸:逐封独立letterRef,同信跨封整组作废;带条件/错席/登记席=裁席/凭证键/
// 未知封/已追加宣称逐名invalid。executable恒false,计满≠已追加≠已点亮≠已销账。
export function ledgerGate(rows, events = []) {
  const byId = new Map(rows.map(r => [r.id, r]));
  const refCount = {};
  for (const e of events) if (e && typeof e.letterRef === 'string' && e.letterRef)
    refCount[e.letterRef] = (refCount[e.letterRef] || 0) + 1;
  const invalid = [], counted = [];
  const seen = new Set();
  for (const e of events) {
    const errs = [];
    if (!e || typeof e !== 'object' || Array.isArray(e)) errs.push('bad_event');
    else {
      for (const k of Object.keys(e)) if (FORBIDDEN_KEYS.includes(k))
        errs.push(`forbidden_key:${k}`);
      const row = byId.get(e.receiptId);
      if (!row) errs.push('unknown_receipt');
      else {
        if (e.seat !== row.seat) errs.push(`seat_mismatch:requires-${row.seat}`);
        if (seen.has(e.receiptId)) errs.push('duplicate_receipt');
      }
      if (typeof e.letterRef !== 'string' || !e.letterRef.trim())
        errs.push('letter_ref_missing');
      else if (refCount[e.letterRef] > 1) errs.push('letter_ref_reused_across_receipts');
      if (e.decision !== 'approve') errs.push('not_approved');
      if (e.conditional) errs.push('conditional_approval_not_accepted');
      if (!e.registrar || e.registrar === e.seat) errs.push('registrar_equals_ruler');
      if (e.appended === true || e.lit === true || e.closed === true)
        errs.push('state_claim_forbidden');
      if (e.executable === true) errs.push('executable_claim_forbidden');
      seen.add(e.receiptId);
    }
    if (errs.length) invalid.push({ receiptId: e && e.receiptId, errs });
    else counted.push(e.receiptId);
  }
  return { counted: counted.length, countedIds: counted, invalid,
    remaining: rows.length - counted.length, closed: 0, executable: false };
}
let cached = null;
export async function buildLedger() {
  if (cached) return structuredClone(cached);
  const built = await buildFresh(); cached = built; return structuredClone(built);
}
async function buildFresh() {
  const total = await buildTotal(), gate = await buildGate(),
    lighting = await buildLighting();
  const validations = [await validateTotal(total), await validateGate(gate),
    await validateLighting(lighting)];
  const rows = ledgerRows(total);
  const mapped = rows.filter(r => r.mapsTo);
  const mapTargets = new Set(mapped.map(r => r.mapsTo));
  const ev = (row, extra = {}) => ({ receiptId: row.id, seat: row.seat,
    decision: 'approve', letterRef: `SIM-ONLY-${row.id}`, registrar: 'liudi-s4', ...extra });
  const sim = (id, events) => { const g = ledgerGate(rows, events);
    return { id, simulatedOnly: true, counted: g.counted,
      invalid: g.invalid.length, remaining: g.remaining, closed: 0, executable: false }; };
  const cardRows = rows.filter(r => r.layer === 'card');
  const scenarios = [
    sim('no-receipt', []),
    sim('append-nine', rows.filter(r => r.layer === 'append').map(r => ev(r))),
    sim('card-48', cardRows.map(r => ev(r))),
    sim('gross-64-full', rows.map(r => ev(r))),
    sim('missing-lighting-wave7',
      rows.filter(r => r.id !== 'lighting:lighting-wave7').map(r => ev(r))),
    sim('same-letter-across-layers', rows.map((r, i) =>
      ev(r, i < 2 ? { letterRef: 'SIM-ONLY-SHARED' } : {}))),
    sim('conditional', [ev(rows[0], { conditional: true })]),
    sim('wrong-seat', [ev(rows[0], { seat: 'james' })]),
    sim('registrar-equals-ruler', [ev(rows[0], { registrar: 'commander' })]),
    sim('credential-key', [ev(rows[0], { token: 'x' })]),
    sim('unknown-receipt', [ev({ id: 'card:nope:construction-receipt', seat: 'commander' })]),
    sim('appended-claim', [ev(rows[0], { appended: true })]),
  ];
  const totals = { layers: 3, upstreamValidatePass: validations.filter(v => v.valid).length,
    cardReceipts: cardRows.length,
    scriptRegistrations: rows.filter(r => r.kind === 'script-registration').length,
    announceRegistrations: rows.filter(r => r.kind === 'announce-registration').length,
    constructionReceipts: rows.filter(r => r.kind === 'construction-receipt').length,
    appendReceipts: rows.filter(r => r.layer === 'append').length,
    lightingReceipts: rows.filter(r => r.layer === 'lighting').length,
    grossReceipts: rows.length, mappedPairs: mapped.length,
    mapTargetsUnique: mapTargets.size,
    dedupedReceiptsProposal: rows.length - mapped.length,
    commanderReceipts: rows.filter(r => r.seat === 'commander').length,
    jamesReceiptsInLedger: rows.filter(r => r.seat === 'james').length,
    trueLedgerSeparateJames: 1 };
  return { item: 'erp-receipt-ledger-total-reconciliation', organ: 'ERP+面板',
    operator: 'liudi-s4',
    judgement: 'receipt-ledger-total-reconciliation-awaiting-receipts',
    upstream: { bodyBytes: total.upstream.bodyBytes, patchCount: total.upstream.patchCount,
      cardFingerprint: total.fingerprint },
    rows, scenarios, totals,
    fingerprint: sha(rows.map(r => `${r.id}:${r.seat}:${r.mapsTo || ''}`).join('|')).slice(0, 12),
    receiptsOnFile: 0, countedOnFile: 0, readyCards: 0, blockedCards: 16,
    appendedDesks: 0, totalDesks: 29, lit: total.lit, pendingLit: total.pendingLit,
    appendReady: false, synthetic: true, applied: false, appendedToBody: false,
    panelLit: false, deployed: false, executed: false, accepted: false, cardShown: false,
    announced: false, scriptWritten: false, registered: false,
    trueLedgerConnected: false, ruling: null, pending_unique_total: null };
}
export async function validateLedger(s) {
  const errs = []; const bad = (c, m) => { if (!c) errs.push(m); };
  bad(s.judgement === 'receipt-ledger-total-reconciliation-awaiting-receipts', 'bad-judgement');
  bad(s.operator === 'liudi-s4' && s.organ === 'ERP+面板', 'operator-organ');
  const t = s.totals || {};
  bad(t.upstreamValidatePass === 3, 'upstream-validate');
  bad(t.cardReceipts === 48 && t.scriptRegistrations === 16 &&
      t.announceRegistrations === 16 && t.constructionReceipts === 16, 'card-48');
  bad(t.appendReceipts === 9 && t.lightingReceipts === 7, 'append-lighting');
  bad(t.grossReceipts === 64 && t.mappedPairs === 16 && t.mapTargetsUnique === 16 &&
      t.dedupedReceiptsProposal === 48, 'dedup-map');
  bad(t.commanderReceipts === 64 && t.jamesReceiptsInLedger === 0 &&
      t.trueLedgerSeparateJames === 1, 'seats');
  bad(s.receiptsOnFile === 0 && s.countedOnFile === 0 && s.readyCards === 0 &&
      s.blockedCards === 16 && s.appendedDesks === 0 && s.lit === 1 && s.pendingLit === 29,
    'true-state');
  bad(s.upstream?.bodyBytes === 7522363 && s.upstream?.patchCount === 149, 'upstream');
  bad((s.rows || []).every(r => !r.onFile), 'row-onfile-impersonation');
  const scen = id => (s.scenarios || []).find(x => x.id === id) || {};
  bad(scen('no-receipt').counted === 0, 'scen-none');
  bad(scen('append-nine').counted === 9, 'scen-append9');
  bad(scen('card-48').counted === 48, 'scen-card48');
  bad(scen('gross-64-full').counted === 64 && scen('gross-64-full').closed === 0, 'scen-full');
  bad(scen('missing-lighting-wave7').counted === 63, 'scen-missing');
  bad(scen('same-letter-across-layers').counted === 62 &&
      scen('same-letter-across-layers').invalid === 2, 'scen-shared-ref');
  for (const id of ['conditional', 'wrong-seat', 'registrar-equals-ruler',
      'credential-key', 'unknown-receipt', 'appended-claim'])
    bad(scen(id).counted === 0 && scen(id).invalid === 1, 'scen-' + id);
  bad((s.scenarios || []).every(x => x.executable === false && x.closed === 0),
    'scenarios-executable');
  bad(s.appendReady === false && s.applied === false && s.appendedToBody === false &&
      s.panelLit === false && s.deployed === false && s.executed === false &&
      s.accepted === false && s.cardShown === false && s.announced === false &&
      s.scriptWritten === false && s.registered === false &&
      s.trueLedgerConnected === false && s.ruling === null &&
      s.pending_unique_total === null, 'boundary');
  const fresh = await buildLedger();
  for (const k of ['rows', 'scenarios', 'totals', 'fingerprint'])
    bad(JSON.stringify(s[k]) === JSON.stringify(fresh[k]), k + '-drift');
  return { valid: errs.length === 0, errs };
}
if (import.meta.url === `file://${process.argv[1]}`) {
  if (process.argv.some(a => ['--register', '--show-card', '--dispatch', '--append',
      '--apply', '--deploy', '--light', '--connect-ledger'].includes(a))) {
    console.error('refused: receipt ledger total reconciliation only, no card shown');
    process.exit(2);
  }
  const pkg = await buildLedger();
  if (process.argv.includes('--write')) {
    writeFileSync(new URL('erp-receipt-ledger-total-reconciliation-status-2026-12-23.json', dir),
      JSON.stringify(pkg, null, 2) + '\n');
    writeFileSync(new URL('erp-receipt-ledger-total-reconciliation-page-2026-12-23.md', dir),
      `# ERP回执台账总对账（一页，未发送）\n\n全链毛回执 ${pkg.totals.grossReceipts}封（开卡${pkg.totals.cardReceipts}+追加${pkg.totals.appendReceipts}+点亮${pkg.totals.lightingReceipts}），施工回执${pkg.totals.mappedPairs}封与追加/点亮逐场映射、提案去重${pkg.totals.dedupedReceiptsProposal}封待指挥官裁，真账P5/P11单独James1封不混批；真回执在册0、ready卡0、已追加0/29、已点亮1/待点亮29。\n台账齐≠回执已到≠已弹卡≠已追加≠已接真账；待指挥官验收不自销账。\n`);
  }
  console.log(JSON.stringify({ judgement: pkg.judgement, totals: pkg.totals,
    fingerprint: pkg.fingerprint, receiptsOnFile: pkg.receiptsOnFile }, null, 2));
}
