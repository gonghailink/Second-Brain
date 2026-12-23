// 套餐开卡前置总对账包（S6续真缺口，只读本地不追加不点亮）
// 唯一操作人 liudi-s6。归件：器官会员+面板。
// 接口卡五栏（开工前写死，与证据同文）：
//  输入：上游三层真调用——批准卡合并计划 buildPlan()/
//        validatePlan()/cardGate()、合并脚本登记 buildRegistry()/
//        validateRegistry()、开卡预告句式登记
//        buildAnnounceRegistry()/validateAnnounceRegistry()
//        （只读聚合不复制判定不改上游本体）；三层五件套落盘
//        文件在册核；口径 CMD20261223052/053+LIUDI20261223081，
//        price=null
//  输出：12场逐场跨层对版（步/场次/轮次/执行面/裁席/保留域/
//        卡数/规格指纹钉句式/双指纹唯一/会话计划一致）+
//        必需回执台账（裁定7+脚本登记12+句式登记12=31封全
//        指挥官，价格1封 James 单独不挡追加）+ 三层情景
//        一致性 + combinedGate() 双登记喂开卡闸；判定
//        card-precondition-total-reconciliation-awaiting-receipts
//        （总对账齐≠已登记≠已预告≠已弹卡≠已追加≠已点亮≠
//        可收费，executable 恒 false）
//  字段：rows[]；receiptLedger；layers[]；scenarios[]；totals；
//        receiptsOnFile=0；registrationsOnFile=0；
//        appendedDrafts=0/15；litDrafts=0/15；
//        pending_unique_total=null；price=null；applied/
//        appendedToBody/panelLit/deployed/charging/accepted=false
//  错误态：layer_missing:*/layer_validate_fail:*/row_mismatch:*/
//        unknown_dual:*/duplicate_dual/credential_field/
//        price_not_null/executable_claim 逐名
//  验收数：verify-package-panel-card-precondition-total-
//        reconciliation.mjs 全过
// 边界：只读本地合成样机前置闸；不登记不预告不弹卡不执行补丁
//       不改式样不追加驾驶舱本体不点亮不部署不公开不收费不自
//       销账；总对账口径为提案待指挥官裁，价格/收款开通升
//       James，军师API不外卖。
// 真缺口：合并计划/脚本登记/句式登记三层逐层交付后无总面——
// 同一场在三层里的面/裁席/场次/指纹是否对版、0/66可合并与
// 一场一卡是否一致、全链到底欠几封回执归哪席、单层登记会不
// 会在总面误计 ready，此前无一处实算；同名件施工前文件0、
// 开关账「套餐开卡前置总对账」命中0。
import { writeFileSync, existsSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildPlan, validatePlan, cardGate }
  from './package-panel-approval-card-merge-plan-precondition-core.mjs';
import { buildRegistry, validateRegistry }
  from './package-panel-merged-script-registry-precondition-core.mjs';
import { buildAnnounceRegistry, validateAnnounceRegistry }
  from './package-panel-card-announce-phrasing-registry-precondition-core.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const sha = (x) => createHash('sha256').update(x).digest('hex');

const LAYER_FILES = [
  ['merge-plan', [
    'package-panel-approval-card-merge-plan-precondition-core.mjs',
    'verify-package-panel-approval-card-merge-plan-precondition.mjs',
    'package-panel-approval-card-merge-plan-precondition-status-2026-12-23.json',
    'package-panel-approval-card-merge-plan-precondition-page-2026-12-23.md',
    'package-panel-approval-card-merge-plan-precondition-evidence-2026-12-23.md']],
  ['merged-script-registry', [
    'package-panel-merged-script-registry-precondition-core.mjs',
    'verify-package-panel-merged-script-registry-precondition.mjs',
    'package-panel-merged-script-registry-precondition-status-2026-12-23.json',
    'package-panel-merged-script-registry-precondition-page-2026-12-23.md',
    'package-panel-merged-script-registry-precondition-evidence-2026-12-23.md']],
  ['card-announce-registry', [
    'package-panel-card-announce-phrasing-registry-precondition-core.mjs',
    'verify-package-panel-card-announce-phrasing-registry-precondition.mjs',
    'package-panel-card-announce-phrasing-registry-precondition-status-2026-12-23.json',
    'package-panel-card-announce-phrasing-registry-precondition-page-2026-12-23.md',
    'package-panel-card-announce-phrasing-registry-precondition-evidence-2026-12-23.md']],
];

export function buildRows(plan, registry, announceReg) {
  const specBy = new Map(registry.specs.map((s) => [s.stepId, s]));
  const annBy = new Map(announceReg.announces.map((a) => [a.stepId, a]));
  const sessBy = new Map(plan.sessions.map((s) => [s.stepId, s]));
  return plan.cards.map((c) => {
    const spec = specBy.get(c.stepId), ann = annBy.get(c.stepId);
    const sess = sessBy.get(c.stepId);
    const checks = {
      specPresent: !!spec, announcePresent: !!ann,
      sessionPresent: !!sess,
      sessionMatch: !!spec && !!ann && !!sess &&
        c.session === spec.session && c.session === ann.session &&
        c.session === sess.session,
      roundMatch: !!spec && !!ann &&
        c.round === spec.round && c.round === ann.round &&
        sess?.round === c.round,
      surfaceMatch: !!spec && !!ann && !!sess &&
        c.surface === spec.surface && c.surface === ann.surface &&
        c.surface === sess.surface,
      rulerMatch: !!spec && !!ann && !!sess &&
        c.ruler === spec.ruler && c.ruler === ann.ruler &&
        c.ruler === sess.ruler,
      retainedMatch: !!spec && !!ann &&
        c.retained === spec.retained && c.retained === ann.retained,
      oneCard: !!ann && ann.cards === 1 && sess?.cards === 1,
      specHashPinned: !!spec && !!ann && ann.specHash === spec.specHash,
      phaseWaveMatch: !!spec && !!ann &&
        c.phase === spec.phase && c.phase === ann.phase &&
        (c.wave ?? null) === (spec.wave ?? null) &&
        (c.wave ?? null) === (ann.wave ?? null),
    };
    return { stepId: c.stepId, session: c.session, round: c.round,
      surface: c.surface, ruler: c.ruler, retained: c.retained,
      specHash: spec?.specHash ?? null,
      announceHash: ann?.announceHash ?? null, checks,
      matched: Object.values(checks).every(Boolean),
      executable: false, price: null };
  });
}

export function receiptLedger() {
  const rows = [];
  for (const scope of ['patch-execution', 'style-finalization',
    'append-wave1', 'append-wave2', 'append-wave3', 'append-wave4',
    'append-wave5']) {
    rows.push({ id: `receipt-${scope}`, kind: 'ruling-receipt',
      ruler: 'commander', blocksAppend: true, onFile: false });
  }
  const plan = buildPlan();
  for (const c of plan.cards) {
    rows.push({ id: `script-registration-${c.stepId}`,
      kind: 'script-registration', ruler: 'commander',
      blocksAppend: true, onFile: false });
    rows.push({ id: `announce-registration-${c.stepId}`,
      kind: 'announce-registration', ruler: 'commander',
      blocksAppend: true, onFile: false });
  }
  rows.push({ id: 'price-and-collection', kind: 'price',
    ruler: 'james', blocksAppend: false, onFile: false });
  return rows;
}

// 总面开卡闸：双登记场次清单逐名核后才喂上游 cardGate 的
// mergedScripts（单层登记不进清单即不误计 ready）；其余输入
// 透传上游。executable 恒 false，ready 只给开卡资格。
export function combinedGate(rawInput = {}) {
  const input = rawInput && typeof rawInput === 'object' ? rawInput : {};
  const ids = new Set(buildPlan().cards.map((c) => c.stepId));
  const breaches = [];
  const dual = Array.isArray(input.dualRegistered)
    ? input.dualRegistered : [];
  if (!Array.isArray(input.dualRegistered) &&
      input.dualRegistered !== undefined) breaches.push('bad_list:dual');
  for (const x of dual) {
    if (x && typeof x === 'object') {
      if (['token', 'secret', 'password', 'apiKey', 'credential']
          .some((k) => k in x)) breaches.push('credential_field');
      else breaches.push('bad_entry:dual');
    } else if (!ids.has(x)) breaches.push(`unknown_dual:${x}`);
  }
  if (new Set(dual).size !== dual.length) breaches.push('duplicate_dual');
  if ('price' in input && input.price !== null) {
    breaches.push('price_not_null');
  }
  if (input.executable === true) breaches.push('executable_claim');
  if (breaches.length) {
    return { valid: false, breaches, readyCards: [], pendingJames: [],
      executable: false, price: null };
  }
  const { dualRegistered, ...rest } = input;
  const g = cardGate({ ...rest, mergedScripts: dual });
  return { valid: g.valid, breaches: g.breaches || [],
    readyCards: g.readyCards || [], pendingJames: g.pendingJames || [],
    executable: false, price: null };
}

function buildFresh() {
  const plan = buildPlan();
  const registry = buildRegistry();
  const announceReg = buildAnnounceRegistry();
  const rows = buildRows(plan, registry, announceReg);
  const layers = LAYER_FILES.map(([id, files]) => {
    const present = files.map((f) => {
      const p = join(HERE, f);
      return { file: f, present: existsSync(p),
        bytes: existsSync(p) ? statSync(p).size : 0 };
    });
    return { id, files: present,
      presentCount: present.filter((x) => x.present).length,
      bytes: present.reduce((n, x) => n + x.bytes, 0) };
  });
  const ledger = receiptLedger();
  const scen = (id, input) => {
    const g = combinedGate(input);
    return { id, simulatedOnly: true, valid: g.valid,
      readyCards: g.readyCards, pendingJames: g.pendingJames,
      breaches: g.breaches, executable: false, price: null };
  };
  const scenarios = [
    scen('no-dual-no-receipt', { dualRegistered: [] }),
    scen('dual-wave1-no-receipt',
      { dualRegistered: ['append-wave1-append'] }),
    scen('dual-all-no-receipt',
      { dualRegistered: rows.map((r) => r.stepId) }),
    scen('unknown-dual', { dualRegistered: ['no-such-step'] }),
    scen('duplicate-dual',
      { dualRegistered: ['patch-execution', 'patch-execution'] }),
    scen('credential-dual',
      { dualRegistered: [{ token: 'SIM-ONLY' }] }),
    scen('price-claim', { dualRegistered: [], price: 100 }),
    scen('executable-claim', { dualRegistered: [], executable: true }),
  ];
  const upstreamScen = {
    mergePlan: plan.scenarios.length,
    scriptRegistry: registry.scenarios.length,
    announceRegistry: announceReg.scenarios.length,
    announceDualWave1Ready: announceReg.scenarios
      .find((x) => x.id === 'dual-wave1')?.readyCards ?? [],
    announceSingleLayerReady: ['announce-only-wave1',
      'script-only-wave1'].map((id) => announceReg.scenarios
      .find((x) => x.id === id)?.readyCards.length ?? -1),
  };
  return {
    item: 'package-panel-card-precondition-total-reconciliation',
    verdict: 'card-precondition-total-reconciliation-awaiting-receipts',
    appendReady: false, price: null, synthetic: true,
    applied: false, appendedToBody: false, panelLit: false,
    deployed: false, publicOpen: false, charging: false,
    registeredOnBus: false, executed: false, accepted: false,
    cardShown: false, announced: false, scriptWritten: false,
    registered: false,
    operator: 'liudi-s6', organ: 'membership+panel', ruling: null,
    upstream: {
      mergePlanVerdict: plan.verdict,
      scriptRegistryVerdict: registry.verdict,
      announceRegistryVerdict: announceReg.verdict,
      validatePlan: validatePlan(plan).ok,
      validateRegistry: validateRegistry(registry).ok,
      validateAnnounceRegistry: validateAnnounceRegistry(announceReg).ok,
      scenarios: upstreamScen,
    },
    layers, rows, receiptLedger: ledger, scenarios,
    totals: {
      layers: layers.length,
      layerFilesPresent: layers.reduce((n, l) => n + l.presentCount, 0),
      layerBytes: layers.reduce((n, l) => n + l.bytes, 0),
      sessions: rows.length,
      matchedSessions: rows.filter((r) => r.matched).length,
      checksPerSession: Object.keys(rows[0].checks).length,
      checksPassed: rows.reduce((n, r) =>
        n + Object.values(r.checks).filter(Boolean).length, 0),
      surfaces: new Set(rows.map((r) => r.surface)).size,
      cards: plan.totals.cards, pairs: plan.totals.pairs,
      mergeablePairs: plan.totals.mergeablePairs,
      maxCardsPerSession: plan.totals.maxCardsPerSession,
      rounds: plan.totals.rounds,
      retainedSessions: rows.filter((r) => r.retained).length,
      uniqueSpecHashes: new Set(rows.map((r) => r.specHash)).size,
      uniqueAnnounceHashes:
        new Set(rows.map((r) => r.announceHash)).size,
      requiredReceipts: ledger.filter((x) => x.blocksAppend).length,
      commanderReceipts: ledger
        .filter((x) => x.blocksAppend && x.ruler === 'commander').length,
      jamesSeparateReceipts: ledger
        .filter((x) => !x.blocksAppend && x.ruler === 'james').length,
      receiptsOnFile: 0, registrationsOnFile: 0,
      readyCards: 0, blockedCards: plan.totals.blockedCards,
    },
    fingerprint: sha(rows.map((r) =>
      `${r.stepId}:${r.specHash}:${r.announceHash}`).join('|'))
      .slice(0, 12),
    receiptsOnFile: 0, registrationsOnFile: 0,
    appendedDrafts: 0, litDrafts: 0, totalDrafts: 15,
    blockers: [
      { name: 'triple-receipts-commander', ruler: 'commander',
        detail: '裁定7封回执未到，真回执在册0' },
      { name: 'dual-registration-receipts', ruler: 'commander',
        detail: '脚本登记12+句式登记12共24封未到，真登记在册0' },
      { name: 'total-reconciliation-finalization', ruler: 'commander',
        detail: '31封台账与总对账登记落点待裁' },
      { name: 'price-and-collection', ruler: 'james',
        detail: 'price=null，价格/收款开通升 James，不挡追加' },
    ],
    pending_unique_total: null,
  };
}
let cached = null;
export function buildTotal() {
  if (!cached) cached = buildFresh();
  return structuredClone(cached);
}
export function validateTotal(s) {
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
      'card-precondition-total-reconciliation-awaiting-receipts') {
    errors.push('bad_verdict');
  }
  if (s.pending_unique_total !== null) errors.push('pending_total_not_null');
  if (s.receiptsOnFile !== 0 || s.registrationsOnFile !== 0) {
    errors.push('on_file_not_zero');
  }
  if (s.appendedDrafts !== 0 || s.litDrafts !== 0) {
    errors.push('drafts_not_zero');
  }
  const fresh = buildTotal();
  for (const k of ['layers', 'rows', 'receiptLedger', 'scenarios',
    'totals', 'upstream', 'fingerprint']) {
    if (JSON.stringify(s[k]) !== JSON.stringify(fresh[k])) {
      errors.push(`${k}_drift_from_disk`);
    }
  }
  const t = s.totals || {};
  if (t.layers !== 3 || t.layerFilesPresent !== 15 ||
      t.sessions !== 12 || t.matchedSessions !== 12 ||
      t.checksPassed !== t.sessions * t.checksPerSession ||
      t.surfaces !== 3 || t.cards !== 12 || t.pairs !== 66 ||
      t.mergeablePairs !== 0 || t.maxCardsPerSession !== 1 ||
      t.rounds !== 12 || t.retainedSessions !== 0 ||
      t.uniqueSpecHashes !== 12 || t.uniqueAnnounceHashes !== 12 ||
      t.requiredReceipts !== 31 || t.commanderReceipts !== 31 ||
      t.jamesSeparateReceipts !== 1 || t.readyCards !== 0 ||
      t.blockedCards !== 12) {
    errors.push('totals_impersonation');
  }
  if (!s.upstream?.validatePlan || !s.upstream?.validateRegistry ||
      !s.upstream?.validateAnnounceRegistry) {
    errors.push('upstream_validate_fail');
  }
  const scen = (id) => (s.scenarios || []).find((x) => x.id === id);
  const expect = {
    'no-dual-no-receipt': [true, 0], 'dual-wave1-no-receipt': [true, 0],
    'dual-all-no-receipt': [true, 0], 'unknown-dual': [false, 0],
    'duplicate-dual': [false, 0], 'credential-dual': [false, 0],
    'price-claim': [false, 0], 'executable-claim': [false, 0],
  };
  for (const [id, [valid, ready]] of Object.entries(expect)) {
    const x = scen(id);
    if (!x || x.valid !== valid || x.readyCards.length !== ready ||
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
    '--announce'].includes(a))) {
    console.error('refused: card precondition total reconciliation only');
    process.exit(2);
  }
  const s = buildTotal();
  const v = validateTotal(s);
  console.log(JSON.stringify({ ok: v.ok, errors: v.errors,
    verdict: s.verdict, totals: s.totals, fingerprint: s.fingerprint,
    price: null }, null, 1));
  if (args.includes('--write')) {
    writeFileSync(join(HERE,
      'package-panel-card-precondition-total-reconciliation-' +
      'status-2026-12-23.json'), JSON.stringify(s, null, 1) + '\n');
    writeFileSync(join(HERE,
      'package-panel-card-precondition-total-reconciliation-' +
      'page-2026-12-23.md'),
      '# 套餐开卡前置总对账包（一页，未发送）\n\n' +
      `- 三层五件套${s.totals.layerFilesPresent}/15，12场逐场跨层` +
      `对版${s.totals.matchedSessions}/12（逐场${s.totals.checksPerSession}检` +
      `共${s.totals.checksPassed}检），可合并${s.totals.mergeablePairs}/66对\n` +
      `- 必需回执${s.totals.requiredReceipts}封全指挥官（裁定7+脚本登记12` +
      '+句式登记12），价格1封 James 单独不挡追加，在册0\n' +
      '- 真状态：真回执0、真登记0、ready卡0、已追加0/15、已点亮0/15，' +
      'price=null\n' +
      '- 判定 card-precondition-total-reconciliation-awaiting-receipts，' +
      '待指挥官裁台账与登记落点；价格升 James。\n');
  }
  process.exit(v.ok ? 0 : 1);
}
