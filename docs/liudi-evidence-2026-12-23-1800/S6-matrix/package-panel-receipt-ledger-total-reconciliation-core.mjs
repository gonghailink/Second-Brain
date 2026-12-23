// 套餐回执台账总对账包（S6续真缺口，只读本地不追加不点亮）
// 唯一操作人 liudi-s6。归件：器官会员+面板。
// 接口卡五栏（开工前写死，与证据同文）：
//  输入：上游真调用——三重回执 REQUIRED_RECEIPTS（8行）、开卡
//        前置总对账 receiptLedger()（32行）、追加回执闸
//        RECEIPT_SCOPES、点亮 validateLightingReceipt()（逐波
//        lighting-wave 指挥官席）；只读聚合不复制判定不改上游
//        本体；口径 CMD20261223052/053+LIUDI20261223081，
//        price=null
//  输出：全链必需回执台账毛/去重两数并列——毛52封（裁定三层
//        重复计+价格两层重复计）去重37封（裁定7+脚本登记12+
//        句式登记12+点亮5+价格1），指挥官36封、James价格1封
//        单独不挡追加；台账闸 ledgerGate() 逐封计入（同信跨层
//        复用整组作废提案口径）；判定 receipt-ledger-total-
//        reconciliation-awaiting-receipts（台账齐≠回执已到≠
//        已追加≠已点亮≠可收费，executable 恒 false）
//  字段：rows[]；grossLayers[]；scenarios[]；totals；
//        receiptsOnFile=0；appendedDrafts=0/15；litDrafts=0/15；
//        pending_unique_total=null；price=null；applied/
//        appendedToBody/panelLit/deployed/charging/accepted=false
//  错误态：unknown_receipt:*/duplicate_receipt:*/wrong_ruler:*/
//        conditional:*/registrar_is_ruler:*/letter_ref_missing:*/
//        letter_ref_reused:*/credential_field/price_not_null/
//        executable_claim 逐名
//  验收数：verify-package-panel-receipt-ledger-total-
//        reconciliation.mjs 全过
// 边界：只读本地合成样机前置闸；不登记不预告不弹卡不追加本体
//       不点亮不部署不公开不收费不自销账；去重口径为提案待
//       指挥官裁，价格/收款开通升 James，军师API不外卖。
// 真缺口：开卡总对账只覆31封、追加闸只覆7封、点亮只覆5封——
// 同一封裁定回执在三层重复计、价格回执两层重复计、全链到底
// 欠几封归哪席、同一letterRef跨层复用怎样挡，此前无一处实
// 算；同名件施工前文件0、开关账「套餐回执台账」命中0。
import { writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { REQUIRED_RECEIPTS }
  from './package-panel-append-triple-receipt-reconciliation-core.mjs';
import { receiptLedger as cardReceiptLedger }
  from './package-panel-card-precondition-total-reconciliation-core.mjs';
import { RECEIPT_SCOPES }
  from './package-panel-append-receipt-gate-dryrun-core.mjs';
import { validateLightingReceipt }
  from './package-panel-lighting-acceptance-precondition-core.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const sha = (x) => createHash('sha256').update(x).digest('hex');
const FORBIDDEN = ['token', 'secret', 'password', 'apiKey', 'api_key',
  'credential', 'privateKey', 'accessKey'];

// 去重台账：裁定7（id与开卡层 receipt-* 对版）+脚本12+句式12
// （开卡层真调用）+点亮5（lighting-wave逐波，指挥官席）+价格1。
export function ledgerRows() {
  const card = cardReceiptLedger();
  const rows = card.map((r) => ({ id: r.id, kind: r.kind,
    ruler: r.ruler, blocksAppend: r.blocksAppend,
    blocksLighting: false, onFile: false,
    layers: r.kind === 'ruling-receipt'
      ? ['triple', 'card-precondition', 'append-gate']
      : r.kind === 'price' ? ['triple', 'card-precondition']
        : ['card-precondition'] }));
  for (let w = 1; w <= 5; w++) {
    rows.push({ id: `receipt-lighting-wave${w}`, kind: 'lighting-receipt',
      ruler: 'commander', blocksAppend: false, blocksLighting: true,
      onFile: false, layers: ['lighting-acceptance'] });
  }
  return rows;
}

export function grossLayers() {
  const card = cardReceiptLedger();
  const appendScopes = Object.entries(RECEIPT_SCOPES)
    .filter(([, ruler]) => ruler === 'commander').length + 4;
  // 追加闸必需：patch+style+append-wave×5=7（append-wave一scope五波）
  return [
    { id: 'triple-receipt', receipts: REQUIRED_RECEIPTS.length },
    { id: 'card-precondition', receipts: card.length },
    { id: 'append-gate', receipts: 7, scopes: appendScopes },
    { id: 'lighting-acceptance', receipts: 5 },
  ];
}

// 台账闸：逐封计入。同一 letterRef 跨封复用整组作废（提案）；
// 带条件/错席/登记席=裁席/未知封/重复封逐名 invalid 不计。
export function ledgerGate(rawInput = {}) {
  const input = rawInput && typeof rawInput === 'object' ? rawInput : {};
  const rows = ledgerRows();
  const byId = new Map(rows.map((r) => [r.id, r]));
  const receipts = Array.isArray(input.receipts) ? input.receipts : [];
  const breaches = [];
  if ('price' in input && input.price !== null) {
    breaches.push('price_not_null');
  }
  if (input.executable === true) breaches.push('executable_claim');
  const refCount = new Map();
  for (const r of receipts) {
    if (r && typeof r.letterRef === 'string' && r.letterRef.trim()) {
      refCount.set(r.letterRef, (refCount.get(r.letterRef) || 0) + 1);
    }
  }
  const seen = new Set();
  let counted = 0;
  const invalid = [];
  for (const r of receipts) {
    const id = r && r.id;
    const fail = (why) => invalid.push(`${why}:${id ?? '?'}`);
    if (!r || typeof r !== 'object') { fail('bad_receipt'); continue; }
    if (FORBIDDEN.some((k) => k in r)) { fail('credential_field'); continue; }
    if ('price' in r && r.price !== null) { fail('price_not_null'); continue; }
    if (r.executable === true || r.appended === true) {
      fail('executable_claim'); continue;
    }
    const row = byId.get(id);
    if (!row) { fail('unknown_receipt'); continue; }
    if (seen.has(id)) { fail('duplicate_receipt'); continue; }
    seen.add(id);
    if (typeof r.letterRef !== 'string' || !r.letterRef.trim()) {
      fail('letter_ref_missing'); continue;
    }
    if (refCount.get(r.letterRef) > 1) {
      fail('letter_ref_reused'); continue;
    }
    if (r.ruler !== row.ruler) { fail('wrong_ruler'); continue; }
    if (r.decision !== 'approve') { fail('not_approved'); continue; }
    if (r.conditional) { fail('conditional'); continue; }
    if (r.registrar && r.registrar === row.ruler) {
      fail('registrar_is_ruler'); continue;
    }
    counted++;
  }
  return { valid: breaches.length === 0 && invalid.length === 0,
    breaches, invalid, counted,
    remaining: rows.length - counted,
    closed: 0, executable: false, price: null };
}

const sim = (rows, extra = {}) => rows.map((r, i) => ({
  id: r.id, letterRef: `SIM-ONLY-${i}`, ruler: r.ruler,
  decision: 'approve', conditional: false, registrar: 'liudi-s6',
  ...extra }));

function buildFresh() {
  const rows = ledgerRows();
  const gross = grossLayers();
  const grossTotal = gross.reduce((n, l) => n + l.receipts, 0);
  const commander = rows.filter((r) => r.ruler === 'commander');
  const james = rows.filter((r) => r.ruler === 'james');
  const ruling = rows.filter((r) => r.kind === 'ruling-receipt');
  const scen = (id, receipts, extra = {}) => {
    const g = ledgerGate({ receipts, ...extra });
    return { id, simulatedOnly: true, counted: g.counted,
      remaining: g.remaining, invalid: g.invalid,
      breaches: g.breaches, closed: 0, executable: false, price: null };
  };
  const reuse = sim(rows.slice(0, 2));
  reuse[1].letterRef = reuse[0].letterRef;
  const scenarios = [
    scen('none', []),
    scen('ruling-seven', sim(ruling)),
    scen('card-thirty-one', sim(rows.filter((r) =>
      r.kind !== 'lighting-receipt' && r.kind !== 'price'))),
    scen('all-thirty-seven', sim(rows)),
    scen('missing-lighting', sim(rows.filter((r) =>
      r.kind !== 'lighting-receipt'))),
    scen('letter-ref-reused', reuse),
    scen('conditional', sim(ruling.slice(0, 1), { conditional: true })),
    scen('wrong-ruler', sim(ruling.slice(0, 1), { ruler: 'james' })),
    scen('registrar-is-ruler',
      sim(ruling.slice(0, 1), { registrar: 'commander' })),
    scen('unknown-receipt', [{ id: 'no-such', letterRef: 'SIM-X',
      ruler: 'commander', decision: 'approve', registrar: 'liudi-s6' }]),
    scen('duplicate-receipt', [...sim(ruling.slice(0, 1)),
      { ...sim(ruling.slice(0, 1))[0], letterRef: 'SIM-ONLY-DUP' }]),
    scen('price-claim', [], { price: 100 }),
  ];
  // 点亮回执格式上游真调用抽验：指挥官席过、James席挡
  const lightingProbe = {
    commanderPass: validateLightingReceipt({ scope: 'lighting-wave',
      wave: 1, ruler: 'commander', decision: 'approve',
      letterRef: 'SIM-ONLY' }).pass,
    jamesBlocked: !validateLightingReceipt({ scope: 'lighting-wave',
      wave: 1, ruler: 'james', decision: 'approve',
      letterRef: 'SIM-ONLY' }).pass,
  };
  return {
    item: 'package-panel-receipt-ledger-total-reconciliation',
    verdict: 'receipt-ledger-total-reconciliation-awaiting-receipts',
    appendReady: false, price: null, synthetic: true,
    applied: false, appendedToBody: false, panelLit: false,
    deployed: false, publicOpen: false, charging: false,
    registeredOnBus: false, executed: false, accepted: false,
    cardShown: false, announced: false, scriptWritten: false,
    registered: false,
    operator: 'liudi-s6', organ: 'membership+panel', ruling: null,
    upstream: {
      tripleRequired: REQUIRED_RECEIPTS.length,
      tripleCommander: REQUIRED_RECEIPTS
        .filter((r) => r.ruler === 'commander').length,
      cardLedgerRows: cardReceiptLedger().length,
      appendScopes: RECEIPT_SCOPES, lightingProbe,
    },
    rows, grossLayers: gross, scenarios,
    totals: {
      grossReceipts: grossTotal,
      dedupReceipts: rows.length,
      duplicateCounted: grossTotal - rows.length,
      commanderReceipts: commander.length,
      jamesSeparateReceipts: james.length,
      rulingReceipts: ruling.length,
      scriptRegistrations: rows
        .filter((r) => r.kind === 'script-registration').length,
      announceRegistrations: rows
        .filter((r) => r.kind === 'announce-registration').length,
      lightingReceipts: rows
        .filter((r) => r.kind === 'lighting-receipt').length,
      blocksAppend: rows.filter((r) => r.blocksAppend).length,
      blocksLighting: rows.filter((r) => r.blocksLighting).length,
      receiptsOnFile: 0, counted: 0, remaining: rows.length,
      readyCards: 0, blockedCards: 12,
    },
    fingerprint: sha(rows.map((r) => `${r.id}:${r.ruler}`).join('|'))
      .slice(0, 12),
    receiptsOnFile: 0, appendedDrafts: 0, litDrafts: 0, totalDrafts: 15,
    blockers: [
      { name: 'dedup-calibre', ruler: 'commander',
        detail: '毛52/去重37两数并列，去重口径待裁，未擅自合并计数' },
      { name: 'receipts-on-file-zero', ruler: 'commander',
        detail: '指挥官36封真回执在册0' },
      { name: 'letter-ref-reuse', ruler: 'commander',
        detail: '逐封独立letterRef跨层复用整组作废口径待裁' },
      { name: 'price-and-collection', ruler: 'james',
        detail: 'price=null，价格1封 James 单独不挡追加' },
    ],
    pending_unique_total: null,
  };
}
let cached = null;
export function buildLedger() {
  if (!cached) cached = buildFresh();
  return structuredClone(cached);
}
export function validateLedger(s) {
  const errors = [];
  if (!s || typeof s !== 'object') return { ok: false, errors: ['bad_state'] };
  if (s.price !== null) errors.push('price_not_null');
  for (const f of ['applied', 'appendedToBody', 'panelLit', 'deployed',
    'publicOpen', 'charging', 'registeredOnBus', 'executed', 'accepted',
    'appendReady', 'cardShown', 'announced', 'scriptWritten',
    'registered']) {
    if (s[f] !== false) errors.push(`${f}_not_false`);
  }
  if (s.operator !== 'liudi-s6') errors.push('bad_operator');
  if (s.verdict !==
      'receipt-ledger-total-reconciliation-awaiting-receipts') {
    errors.push('bad_verdict');
  }
  if (s.pending_unique_total !== null) errors.push('pending_total_not_null');
  if (s.receiptsOnFile !== 0) errors.push('on_file_not_zero');
  if (s.appendedDrafts !== 0 || s.litDrafts !== 0) {
    errors.push('drafts_not_zero');
  }
  const fresh = buildLedger();
  for (const k of ['rows', 'grossLayers', 'scenarios', 'totals',
    'upstream', 'fingerprint']) {
    if (JSON.stringify(s[k]) !== JSON.stringify(fresh[k])) {
      errors.push(`${k}_drift_from_disk`);
    }
  }
  const t = s.totals || {};
  if (t.grossReceipts !== 52 || t.dedupReceipts !== 37 ||
      t.duplicateCounted !== 15 || t.commanderReceipts !== 36 ||
      t.jamesSeparateReceipts !== 1 || t.rulingReceipts !== 7 ||
      t.scriptRegistrations !== 12 || t.announceRegistrations !== 12 ||
      t.lightingReceipts !== 5 || t.blocksAppend !== 31 ||
      t.blocksLighting !== 5 || t.receiptsOnFile !== 0 ||
      t.counted !== 0 || t.remaining !== 37 ||
      t.readyCards !== 0 || t.blockedCards !== 12) {
    errors.push('totals_impersonation');
  }
  if (!s.upstream?.lightingProbe?.commanderPass ||
      !s.upstream?.lightingProbe?.jamesBlocked) {
    errors.push('lighting_probe_fail');
  }
  const expect = { none: 0, 'ruling-seven': 7, 'card-thirty-one': 31,
    'all-thirty-seven': 37, 'missing-lighting': 32,
    'letter-ref-reused': 0, conditional: 0, 'wrong-ruler': 0,
    'registrar-is-ruler': 0, 'unknown-receipt': 0,
    'duplicate-receipt': 1, 'price-claim': 0 };
  for (const [id, counted] of Object.entries(expect)) {
    const x = (s.scenarios || []).find((y) => y.id === id);
    if (!x || x.counted !== counted || x.closed !== 0 ||
        x.executable !== false || x.price !== null) {
      errors.push(`scenario:${id}`);
    }
  }
  return { ok: errors.length === 0, errors, price: null, accepted: false };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const args = process.argv.slice(2);
  if (args.some((a) => ['--apply', '--append', '--deploy', '--charge',
    '--publish', '--execute', '--light', '--show-card', '--register',
    '--announce', '--dispatch'].includes(a))) {
    console.error('refused: receipt ledger total reconciliation only');
    process.exit(2);
  }
  const s = buildLedger();
  const v = validateLedger(s);
  console.log(JSON.stringify({ ok: v.ok, errors: v.errors,
    verdict: s.verdict, totals: s.totals, fingerprint: s.fingerprint,
    price: null }, null, 1));
  if (args.includes('--write')) {
    writeFileSync(join(HERE,
      'package-panel-receipt-ledger-total-reconciliation-' +
      'status-2026-12-23.json'), JSON.stringify(s, null, 1) + '\n');
    writeFileSync(join(HERE,
      'package-panel-receipt-ledger-total-reconciliation-' +
      'page-2026-12-23.md'),
      '# 套餐回执台账总对账包（一页，未发送）\n\n' +
      `- 毛${s.totals.grossReceipts}封/去重${s.totals.dedupReceipts}封` +
      `（重复计${s.totals.duplicateCounted}封：裁定7三层+价格1两层），` +
      '两数并列待指挥官裁去重口径\n' +
      `- 去重构成：裁定7+脚本登记12+句式登记12+点亮5+价格1，` +
      `指挥官${s.totals.commanderReceipts}封、James价格1封单独不挡追加\n` +
      '- 真状态：真回执在册0、已计0、余37、已追加0/15、已点亮0/15，' +
      'price=null\n' +
      '- 判定 receipt-ledger-total-reconciliation-awaiting-receipts，' +
      '回执齐≠已追加≠已销账；价格升 James。\n');
  }
  process.exit(v.ok ? 0 : 1);
}
