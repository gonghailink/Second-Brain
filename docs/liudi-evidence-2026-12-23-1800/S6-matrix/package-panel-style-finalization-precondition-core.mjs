// 套餐15稿式样定版前置包（S6续真缺口，只读本地不改式样不追加不点亮）
// 唯一操作人 liudi-s6。归件：器官会员+面板。
// 接口卡五栏（开工前写死，与证据同文）：
//  输入：15张套餐/会员面板节稿 html 实物只读式样扫描（根属性/标题级/
//        注释头/布局容器/class命名/内联style/硬编码颜色/边界标签句式，
//        不改上游本体）；上游总对账 snapshot()/validateTotalState()
//        与追加回执闸 validateReceipt()（style-finalization 归指挥官
//        席，真回执在册0，样本仅 SIM-ONLY）；口径 CMD20261223052/053
//        + LIUDI20261223081，price=null
//  输出：式样定版前置面——逐稿式样行+不一致维度实算（每维变体数与
//        逐稿分布）+ 定版规格提案八维（每维提案/裁席/状态 awaiting，
//        提案≠定版）+ 定版闸 styleFinalizationGate()（指挥官式样回执
//        批准+八维逐维裁定齐+15稿指纹全对版+快照引用+合并卡计划+
//        复扫截图回读计划+回滚计划齐才
//        ready-for-style-finalization-construction，executable 恒
//        false，ready 只给施工资格，真改式样另走批准通道）；判定
//        style-finalization-precondition-awaiting-receipt
//  字段：rows[]；dimensions[]；specProposal[]；gate{status,ready,
//        blockers[]}；scenarios[]；receiptsOnFile=0；finalizedDrafts=0/15；
//        pending_unique_total=null；price=null；
//        applied/appendedToBody/panelLit/deployed/charging/accepted=false
//  错误态：bad_receipt/seat_mismatch/conditional_approval_not_accepted/
//        dimension_unruled:*/fingerprint_drift:*/snapshot_ref_missing/
//        merged_card_missing/readback_plan_missing/rollback_plan_missing/
//        partial_finalization_forbidden/price_not_null/bad_verdict 逐名
//  验收数：verify-package-panel-style-finalization-precondition.mjs 全过
// 边界：只读本地合成样机前置干跑；不改15稿式样不追加驾驶舱本体不点亮
//       不部署不公开不收费不登记不自销账；模拟回执标 SIM-ONLY 非真信；
//       式样定版回执与八维裁定待指挥官裁，价格/收款开通升 James，
//       军师API不外卖。
import { writeFileSync, readFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { REGISTRY, snapshot, validateTotalState }
  from './package-panel-section-draft-total-reconciliation-core.mjs';
import { validateReceipt }
  from './package-panel-append-receipt-gate-dryrun-core.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const count = (html, re) => (html.match(re) || []).length;

export function scanStyle() {
  const rows = REGISTRY.map(({ sectionId, stem }) => {
    const file = `${stem}.html`;
    const path = join(HERE, file);
    const html = existsSync(path) ? readFileSync(path, 'utf8') : '';
    const rootTag = (html.match(/<section[^>]*>/) || [''])[0];
    const rootAttrs = [...rootTag.matchAll(/\s(data-[a-z-]+)=/g)]
      .map((m) => m[1]).sort();
    const organ = (rootTag.match(/data-organ="([^"]*)"/) || [])[1] || null;
    const classes = [...html.matchAll(/class="([^"]*)"/g)]
      .flatMap((m) => m[1].split(/\s+/).filter(Boolean));
    const inlineStyles = [...html.matchAll(/style="([^"]*)"/g)]
      .map((m) => m[1]);
    const hexColors = [...new Set(
      [...html.matchAll(/#[0-9a-fA-F]{6}\b/g)].map((m) => m[0].toLowerCase()))]
      .sort();
    return {
      sectionId, file,
      fingerprint: createHash('sha256').update(html).digest('hex').slice(0, 8),
      rootAttrSchema: rootAttrs.join('+'),
      organ,
      headingLevel: /<h2[\s>]/.test(html) ? 'h2' : /<h3[\s>]/.test(html)
        ? 'h3' : 'none',
      commentHeader: html.startsWith('<!--'),
      layout: count(html, /<table[\s>]/g) > 0 ? 'table'
        : classes.length > 0 ? 'class-rows' : 'plain-flow',
      tables: count(html, /<table[\s>]/g),
      classAttrs: count(html, /class=/g),
      classNames: [...new Set(classes)].sort(),
      classPrefixes: [...new Set(classes.map((c) => c.split('-')[0]))].sort(),
      inlineStyleAttrs: inlineStyles.length,
      hexColors,
      boundaryPhrasing: html.includes('未追加驾驶舱本体、未点亮')
        ? 'long-form' : html.includes('未追加本体未点亮')
          ? 'short-form' : html.includes('未追加驾驶舱本体')
            ? 'comment-only' : 'other',
    };
  });
  const variantOf = (key) => {
    const groups = {};
    for (const r of rows) {
      const v = String(r[key]);
      groups[v] = groups[v] || [];
      groups[v].push(r.sectionId);
    }
    return Object.entries(groups)
      .map(([variant, drafts]) => ({ variant, drafts: drafts.length,
        sectionIds: drafts }))
      .sort((a, b) => b.drafts - a.drafts || a.variant.localeCompare(b.variant));
  };
  const dimensions = [
    { id: 'root-attr-schema', variants: variantOf('rootAttrSchema') },
    { id: 'organ-naming', variants: variantOf('organ') },
    { id: 'heading-level', variants: variantOf('headingLevel') },
    { id: 'comment-header', variants: variantOf('commentHeader') },
    { id: 'layout-container', variants: variantOf('layout') },
    { id: 'boundary-phrasing', variants: variantOf('boundaryPhrasing') },
  ].map((d) => ({ ...d, variantCount: d.variants.length,
    consistent: d.variantCount === 1 }));
  const totals = {
    drafts: rows.length,
    classDrafts: rows.filter((r) => r.classAttrs > 0).length,
    classAttrs: rows.reduce((a, r) => a + r.classAttrs, 0),
    classPrefixes: [...new Set(rows.flatMap((r) => r.classPrefixes))].sort(),
    inlineStyleDrafts: rows.filter((r) => r.inlineStyleAttrs > 0).length,
    inlineStyleAttrs: rows.reduce((a, r) => a + r.inlineStyleAttrs, 0),
    hexColors: [...new Set(rows.flatMap((r) => r.hexColors))].sort(),
    tableDrafts: rows.filter((r) => r.tables > 0).length,
    inconsistentDimensions: dimensions.filter((d) => !d.consistent).length,
  };
  return { rows, dimensions, totals,
    fingerprints: Object.fromEntries(rows.map((r) => [r.file, r.fingerprint])) };
}

// 定版规格提案八维（仅提案，指挥官逐维裁定前不定版不施工）
export const SPEC_PROPOSAL = [
  { id: 'root-attr-schema', ruler: 'commander',
    proposal: '根section属性一套写死：id/data-synthetic/data-price/' +
      'data-appended/data-lit/data-accepted/data-operator/data-organ' },
  { id: 'organ-naming', ruler: 'commander',
    proposal: 'organ命名统一一种（membership+panel或会员+面板二选一）' },
  { id: 'heading-level', ruler: 'commander',
    proposal: '节标题统一一级（h2或h3二选一，与驾驶舱本体层级对齐）' },
  { id: 'comment-header', ruler: 'commander',
    proposal: '文件头注释统一有/无与句式（合成/未追加/点亮待放行）' },
  { id: 'layout-container', ruler: 'commander',
    proposal: '布局容器口径：表格式与行式各自适用面写死，不混装无据' },
  { id: 'class-and-inline-style', ruler: 'commander',
    proposal: 'class命名空间统一前缀；内联style只留动态数值（宽/位），' +
      '静态样式入共享class' },
  { id: 'color-tokens', ruler: 'commander',
    proposal: '硬编码十六进制颜色改共享色标token，明暗双主题可切换' },
  { id: 'boundary-phrasing', ruler: 'commander',
    proposal: '边界标签句式统一：合成样机/价格待定/未追加本体未点亮/' +
      '待指挥官验收四件齐' },
].map((d) => ({ ...d, status: 'proposal-awaiting-commander-ruling' }));

// 定版闸：回执+八维裁定+指纹+快照+合并卡+回读+回滚七齐才 ready（资格）
export function styleFinalizationGate(rawInput = {}) {
  const input = rawInput && typeof rawInput === 'object' ? rawInput : {};
  const scan = scanStyle();
  const blockers = [];
  const receipts = Array.isArray(input.receipts) ? input.receipts : [];
  const styleReceipts = receipts.filter((r) => r &&
    r.scope === 'style-finalization');
  let receiptStatus;
  if (styleReceipts.length === 0) {
    receiptStatus = 'blocked-awaiting-commander-receipt';
    blockers.push('style_receipt_missing');
  } else if (styleReceipts.length > 1) {
    receiptStatus = 'blocked-invalid-receipt';
    blockers.push('duplicate_receipt');
  } else {
    const v = validateReceipt(styleReceipts[0]);
    if (!v.pass) {
      receiptStatus = 'blocked-invalid-receipt';
      blockers.push(...v.errors);
    } else if (styleReceipts[0].decision !== 'approve') {
      receiptStatus = 'blocked-rejected';
      blockers.push('style_receipt_rejected');
    } else receiptStatus = 'approved-recorded-only';
  }
  const ruled = new Set(Array.isArray(input.ruledDimensions)
    ? input.ruledDimensions : []);
  for (const d of SPEC_PROPOSAL) {
    if (!ruled.has(d.id)) blockers.push(`dimension_unruled:${d.id}`);
  }
  for (const id of ruled) {
    if (!SPEC_PROPOSAL.some((d) => d.id === id)) {
      blockers.push(`dimension_unknown:${id}`);
    }
  }
  const observed = input.observedFingerprints || null;
  const drift = [];
  if (!observed || typeof observed !== 'object') {
    blockers.push('fingerprint_observation_missing');
  } else {
    for (const [f, h] of Object.entries(scan.fingerprints)) {
      if (observed[f] !== h) drift.push(f);
    }
    for (const f of Object.keys(observed)) {
      if (!(f in scan.fingerprints)) drift.push(`extra:${f}`);
    }
    for (const f of drift) blockers.push(`fingerprint_drift:${f}`);
  }
  if (!input.snapshotRef) blockers.push('snapshot_ref_missing');
  if (!input.mergedCardPlan) blockers.push('merged_card_missing');
  if (!input.readbackPlan) blockers.push('readback_plan_missing');
  if (!input.rollbackPlan) blockers.push('rollback_plan_missing');
  if (input.partialFinalization) {
    blockers.push('partial_finalization_forbidden');
  }
  if ('price' in input && input.price !== null) blockers.push('price_not_null');
  const ready = blockers.length === 0;
  return {
    status: ready ? 'ready-for-style-finalization-construction'
      : receiptStatus === 'approved-recorded-only'
        ? 'blocked-precondition-incomplete' : receiptStatus,
    ready, executable: false, executed: false,
    receiptStatus, fingerprintDrift: drift, blockers,
    constructionGate:
      'approval-channel-merged-card+pre-style-snapshot+rescan-screenshot',
    price: null, charging: false,
  };
}

const simReceipt = (extra = {}) => ({ ruler: 'commander',
  scope: 'style-finalization', decision: 'approve', letterRef: 'SIM-ONLY',
  ...extra });

function buildFresh() {
  const scan = scanStyle();
  const total = snapshot();
  const totalValidation = validateTotalState(total);
  const allDims = SPEC_PROPOSAL.map((d) => d.id);
  const full = { receipts: [simReceipt()], ruledDimensions: allDims,
    observedFingerprints: { ...scan.fingerprints },
    snapshotRef: 'SIM-ONLY-snapshot', mergedCardPlan: 'SIM-ONLY-one-card',
    readbackPlan: 'SIM-ONLY-rescan-screenshot',
    rollbackPlan: 'SIM-ONLY-rollback' };
  const drifted = { ...scan.fingerprints };
  const firstFile = Object.keys(drifted)[0];
  drifted[firstFile] = 'deadbeef';
  const scenarios = [
    { id: 'no-receipt-no-precondition', input: {} },
    { id: 'receipt-only', input: { receipts: [simReceipt()] } },
    { id: 'receipt-dims-no-card',
      input: { ...full, mergedCardPlan: null } },
    { id: 'all-preconditions-ready', input: full },
    { id: 'one-dimension-unruled',
      input: { ...full, ruledDimensions: allDims.slice(1) } },
    { id: 'fingerprint-drift-one-file',
      input: { ...full, observedFingerprints: drifted } },
    { id: 'reject-receipt',
      input: { ...full, receipts: [simReceipt({ decision: 'reject' })] } },
    { id: 'james-seat-mismatch',
      input: { ...full, receipts: [simReceipt({ ruler: 'james' })] } },
    { id: 'conditional-receipt',
      input: { ...full, receipts: [simReceipt({ conditional: 'if-cheap' })] } },
    { id: 'duplicate-receipt',
      input: { ...full, receipts: [simReceipt(),
        simReceipt({ decision: 'reject' })] } },
    { id: 'partial-finalization',
      input: { ...full, partialFinalization: true } },
    { id: 'no-readback-plan', input: { ...full, readbackPlan: null } },
    { id: 'no-rollback-plan', input: { ...full, rollbackPlan: null } },
  ].map(({ id, input }) => {
    const g = styleFinalizationGate(input);
    return { id, simulatedOnly: true, status: g.status, ready: g.ready,
      blockers: g.blockers, executable: false, price: null };
  });

  return {
    item: 'package-panel-style-finalization-precondition',
    verdict: 'style-finalization-precondition-awaiting-receipt',
    appendReady: false, styleReady: false,
    price: null, synthetic: true,
    applied: false, appendedToBody: false, panelLit: false,
    deployed: false, publicOpen: false, charging: false,
    registeredOnBus: false, executed: false, accepted: false,
    operator: 'liudi-s6', organ: 'membership+panel', ruling: null,
    upstream: { verdict: total.verdict, validationOk: totalValidation.ok,
      drafts: total.totals.drafts, htmlBytes: total.totals.htmlBytes,
      bodyBytes: total.bodyBytes, idsInBody: total.totals.idsInBody },
    rows: scan.rows, dimensions: scan.dimensions, totals: scan.totals,
    fingerprints: scan.fingerprints,
    specProposal: SPEC_PROPOSAL,
    receiptsOnFile: 0, finalizedDrafts: 0, totalDrafts: scan.totals.drafts,
    gate: styleFinalizationGate({}),
    scenarios,
    blockers: [
      { name: 'style-finalization-receipt', ruler: 'commander',
        detail: '式样定版回执未到，真回执在册0' },
      { name: 'spec-eight-dimensions', ruler: 'commander',
        detail: '八维规格提案逐维裁定未到，提案≠定版' },
      { name: 'append-order-and-timing', ruler: 'commander',
        detail: '式样齐≠可追加，五波追加序与时点另裁' },
      { name: 'price-and-collection', ruler: 'james',
        detail: 'price=null，价格/收款开通升 James' },
    ],
    pending_unique_total: null,
  };
}

let cached = null;
export function buildPrecondition() {
  if (!cached) cached = buildFresh();
  return structuredClone(cached);
}

export function validatePrecondition(s) {
  const errors = [];
  if (!s || typeof s !== 'object') return { ok: false, errors: ['bad_state'] };
  if (s.price !== null) errors.push('price_not_null');
  for (const f of ['applied', 'appendedToBody', 'panelLit', 'deployed',
    'publicOpen', 'charging', 'registeredOnBus', 'executed', 'accepted',
    'appendReady', 'styleReady']) {
    if (s[f] !== false) errors.push(`${f}_not_false`);
  }
  if (s.operator !== 'liudi-s6') errors.push('bad_operator');
  if (s.verdict !== 'style-finalization-precondition-awaiting-receipt') {
    errors.push('bad_verdict');
  }
  if (s.pending_unique_total !== null) errors.push('pending_total_not_null');
  if (s.receiptsOnFile !== 0) errors.push('receipts_on_file_not_zero');
  if (s.finalizedDrafts !== 0) errors.push('finalized_drafts_not_zero');
  const fresh = buildPrecondition();
  for (const k of ['rows', 'dimensions', 'totals', 'fingerprints',
    'specProposal', 'gate', 'scenarios', 'upstream']) {
    if (JSON.stringify(s[k]) !== JSON.stringify(fresh[k])) {
      errors.push(`${k}_drift_from_disk`);
    }
  }
  if ((s.specProposal || []).length !== 8 ||
      s.specProposal.some((d) => d.ruler !== 'commander' ||
        d.status !== 'proposal-awaiting-commander-ruling')) {
    errors.push('spec_proposal_mismatch');
  }
  if (s.gate?.ready !== false || s.gate?.executable !== false ||
      s.gate?.status !== 'blocked-awaiting-commander-receipt') {
    errors.push('gate_impersonation');
  }
  const scen = (id) => (s.scenarios || []).find((x) => x.id === id);
  const expectReady = { 'no-receipt-no-precondition': false,
    'receipt-only': false, 'receipt-dims-no-card': false,
    'all-preconditions-ready': true, 'one-dimension-unruled': false,
    'fingerprint-drift-one-file': false, 'reject-receipt': false,
    'james-seat-mismatch': false, 'conditional-receipt': false,
    'duplicate-receipt': false, 'partial-finalization': false,
    'no-readback-plan': false, 'no-rollback-plan': false };
  for (const [id, r] of Object.entries(expectReady)) {
    if (scen(id)?.ready !== r) errors.push(`scenario:${id}`);
    if (scen(id)?.executable !== false || scen(id)?.price !== null) {
      errors.push(`scenario_flags:${id}`);
    }
  }
  if (!scen('one-dimension-unruled')?.blockers
    ?.some((b) => b.startsWith('dimension_unruled:'))) {
    errors.push('scenario_dimension_named');
  }
  if (!scen('fingerprint-drift-one-file')?.blockers
    ?.some((b) => b.startsWith('fingerprint_drift:'))) {
    errors.push('scenario_drift_named');
  }
  if (!scen('partial-finalization')?.blockers
    ?.includes('partial_finalization_forbidden')) {
    errors.push('scenario_partial_named');
  }
  if (!scen('james-seat-mismatch')?.blockers
    ?.some((b) => b.startsWith('seat_mismatch:'))) {
    errors.push('scenario_seat_named');
  }
  return { ok: errors.length === 0, errors, price: null, accepted: false };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const args = process.argv.slice(2);
  if (args.some((a) => ['--apply', '--append', '--deploy', '--charge',
    '--publish', '--execute', '--light', '--restyle'].includes(a))) {
    console.error('refused: style finalization precondition only');
    process.exit(2);
  }
  const s = buildPrecondition();
  const v = validatePrecondition(s);
  console.log(JSON.stringify({ ok: v.ok, errors: v.errors,
    verdict: s.verdict, totals: s.totals,
    dimensions: s.dimensions.map((d) => [d.id, d.variantCount,
      d.variants.map((x) => [x.variant, x.drafts])]),
    gate: s.gate.status, receiptsOnFile: s.receiptsOnFile,
    finalizedDrafts: s.finalizedDrafts,
    scenarios: s.scenarios.map((x) => [x.id, x.ready]),
    price: null }, null, 2));
  if (args.includes('--write')) {
    writeFileSync(join(HERE,
      'package-panel-style-finalization-precondition-status-2026-12-23.json'),
      JSON.stringify({ ...s, validation: v }, null, 2) + '\n');
    writeFileSync(join(HERE,
      'package-panel-style-finalization-precondition-page-2026-12-23.md'),
      '# 套餐15稿式样定版前置（未发送）\n\n' +
      `15稿式样不一致维度${s.totals.inconsistentDimensions}/` +
      `${s.dimensions.length}（根属性/organ/标题级/注释头/布局/边界句式），` +
      `class稿${s.totals.classDrafts}稿${s.totals.classAttrs}处` +
      `（前缀${s.totals.classPrefixes.join('/')}），内联style` +
      `${s.totals.inlineStyleDrafts}稿${s.totals.inlineStyleAttrs}处，` +
      `硬编码颜色${s.totals.hexColors.length}种，表格式` +
      `${s.totals.tableDrafts}稿。\n` +
      `真回执在册${s.receiptsOnFile}、已定版${s.finalizedDrafts}/` +
      `${s.totalDrafts}稿，闸状态${s.gate.status}。\n` +
      '闸序：指挥官式样回执批准+八维逐维裁定齐+15稿指纹全对版+快照引用+' +
      '合并卡计划+复扫截图回读计划+回滚计划七齐才' +
      'ready-for-style-finalization-construction（executable恒false，' +
      '真改式样另走批准通道）；部分定版整拒、指纹漂移逐名挡、' +
      '未裁维度逐名挡。\n' +
      `判定 ${s.verdict}，price=null，不改式样不追加本体不点亮。\n`);
  }
  process.exit(v.ok ? 0 : 1);
}
