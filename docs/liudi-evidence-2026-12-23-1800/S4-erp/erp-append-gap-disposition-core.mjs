// 接口卡五栏（S4续真缺口，停轮刷；只读本地不追加不接真账）
// ①归件: 器官ERP+面板 ②唯一操作人: liudi-s4（不追加本体、不点亮、不部署、不自销账）
// ③输入: ERP29台总对账buildTotal/validateTotal真调用+29稿html/status只读+本体只读
// ④输出: 追加缺口处置计划(逐件补丁)+内存模拟清零实证+七波追加序提案+校验
// ⑤边界: synthetic=true、applied/appendedToBody/panelLit/deployed/executed/accepted=false、
//        ruling=null、appendReady=false；处置模拟齐≠补丁已执行≠已追加≠已点亮≠已接真账；
//        补丁执行/追加波序/点亮时点待指挥官裁，真账P5/P11升James。
// 真缺口: 总对账只登记按钮118未禁用一缺口，未建处置面——逐件落哪文件、panelLit字段、
//         formalDrafts计数缺字段、式样一致性、模拟清零、追加波序全无实物；同名件施工前文件0、
//         开关账「ERP追加缺口」命中0。本包真调用上游总对账，不复制判定、不改上游本体。
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { buildTotal, validateTotal, ORDINALS, WAVE_SIZES } from './erp-section-draft-total-reconciliation-core.mjs';

const dir = new URL('./', import.meta.url);
const read = f => readFileSync(new URL(f, dir), 'utf8');
const sha = s => createHash('sha256').update(s).digest('hex').slice(0, 8);
const count = (s, sub) => s.split(sub).length - 1;

export async function buildDisposition() {
  const total = await buildTotal();
  const totalValid = validateTotal(total).valid;
  const patchPlan = [];
  const fingerprints = {};
  let simUndisabled = 0, simPanelLitMissing = 0, simFormalMissing = 0;
  const style = { rootSchemas: {}, heading: {}, commentHead: 0, classDesks: 0, inlineStyleDesks: 0, colors: new Set(), tableDesks: 0 };

  for (let i = 0; i < ORDINALS.length; i++) {
    const o = ORDINALS[i], desk = total.desks[i];
    const html = read(desk.draftFile);
    const statusFile = `erp-${o}-section-draft-status-2026-12-23.json`;
    const statusRaw = read(statusFile);
    const status = JSON.parse(statusRaw);
    fingerprints[desk.draftFile] = sha(html);
    fingerprints[statusFile] = sha(statusRaw);

    // G1 未禁用按钮118：无脚本未接线，追加前统一 disabled fail-closed（逐件）
    for (const m of html.matchAll(/<button([^>]*)>([^<]*)/g)) {
      if (!/\bdisabled\b/.test(m[1])) patchPlan.push({
        category: 'button-disable', sectionId: desk.sectionId, file: desk.draftFile,
        action: 'add-attribute', attribute: 'disabled', buttonLabel: m[2].trim(),
        from: 'enabled', to: 'disabled', basis: 'no-script-unwired-fail-closed',
        applied: false, executionGate: 'commander-ruling' });
    }
    const simHtml = html.replace(/<button([^>]*)>/g, (tag, attrs) =>
      /\bdisabled\b/.test(attrs) ? tag : `<button${attrs} disabled>`);
    simUndisabled += [...simHtml.matchAll(/<button([^>]*)>/g)]
      .filter(m => !/\bdisabled\b/.test(m[1])).length;

    // G2 panelLit 缺字段：html边界行明示未点亮，补 false 不虚构状态
    if (!('panelLit' in status)) {
      patchPlan.push({ category: 'panelLit-backfill', sectionId: desk.sectionId,
        file: statusFile, action: 'add-field', field: 'panelLit',
        from: 'missing', to: false, basis: 'html-boundary-not-lit',
        applied: false, executionGate: 'commander-ruling' });
      status.panelLit = false; // 仅内存模拟
    }
    if (!('panelLit' in status)) simPanelLitMissing += 1;

    // G3 formalDrafts/formalPending 计数缺字段（早期稿）：按总对账实数补 29/0
    for (const [field, to] of [['formalDrafts', 29], ['formalPending', 0]]) {
      if (!(field in status)) {
        patchPlan.push({ category: 'formal-count-backfill', sectionId: desk.sectionId,
          file: statusFile, action: 'add-field', field, from: 'missing', to,
          basis: 'total-reconciliation-29-of-29', applied: false,
          executionGate: 'commander-ruling' });
        status[field] = to; // 仅内存模拟
      }
    }
    if (!('formalDrafts' in status) || !('formalPending' in status)) simFormalMissing += 1;

    // 式样实测（只登记不一致，不在本包改式样；定版另裁）
    const root = (html.match(/<section([^>]*)>/) || [, ''])[1];
    const schema = [...root.matchAll(/ (data-[a-z-]+)=/g)].map(m => m[1]).sort().join(',');
    style.rootSchemas[schema] = (style.rootSchemas[schema] || 0) + 1;
    const h = (html.match(/<(h[23])[ >]/) || [, 'none'])[1];
    style.heading[h] = (style.heading[h] || 0) + 1;
    if (html.trimStart().startsWith('<!--')) style.commentHead += 1;
    if (/ class=/.test(html)) style.classDesks += 1;
    if (/ style=/.test(html)) style.inlineStyleDesks += 1;
    for (const c of html.matchAll(/#[0-9a-fA-F]{6}\b/g)) style.colors.add(c[0].toLowerCase());
    if (html.includes('<table')) style.tableDesks += 1;
  }

  const byCategory = {};
  for (const p of patchPlan) byCategory[p.category] = (byCategory[p.category] || 0) + 1;
  const perFile = {};
  for (const p of patchPlan) perFile[p.file] = (perFile[p.file] || 0) + 1;
  const appendWavesProposal = WAVE_SIZES.map((_, w) =>
    total.desks.filter(d => d.wave === w + 1).map(d => d.sectionId));

  return {
    organ: 'ERP+面板', operator: 'liudi-s4',
    judgement: 'mechanical-disposition-simulated-awaiting-ruling',
    totalValid, totalDesks: total.totalDesks, waves: total.waves.map(w => w.desks),
    totalBytes: total.totalBytes, bodyBytes: total.bodyBytes,
    bodyHitsTotal: total.bodyHitsTotal, lit: total.lit, pendingLit: total.pendingLit,
    gaps: { undisabledButtons: total.undisabledButtons, totalButtons: total.totalButtons,
      panelLitMissing: byCategory['panelLit-backfill'] || 0,
      formalCountMissing: byCategory['formal-count-backfill'] || 0 },
    patchPlan, patchCount: patchPlan.length, byCategory,
    perFileCount: Object.keys(perFile).length,
    trueWriteFiles: Object.keys(perFile).length,
    simulation: { undisabledAfter: simUndisabled, panelLitMissingAfter: simPanelLitMissing,
      formalMissingAfter: simFormalMissing,
      // 模拟追加字节：118按钮各加 ' disabled'=9B（提案口径）
      simulatedDraftBytes: total.totalBytes + (byCategory['button-disable'] || 0) * 9,
      simulatedBodyBytes: total.bodyBytes + total.totalBytes + (byCategory['button-disable'] || 0) * 9 + 29 },
    style: { rootSchemaKinds: Object.keys(style.rootSchemas).length, rootSchemas: style.rootSchemas,
      heading: style.heading, commentHead: style.commentHead, classDesks: style.classDesks,
      inlineStyleDesks: style.inlineStyleDesks, colorKinds: style.colors.size, tableDesks: style.tableDesks },
    appendWavesProposal,
    fingerprints, fingerprintCount: Object.keys(fingerprints).length,
    appendReady: false, synthetic: true, applied: false, appendedToBody: false,
    panelLit: false, deployed: false, executed: false, accepted: false, ruling: null,
    pending_unique_total: null,
  };
}

export function validateDisposition(d) {
  const errs = [];
  const bad = (c, m) => { if (!c) errs.push(m); };
  bad(d.totalValid === true, 'upstream-total-invalid');
  bad(d.totalDesks === 29 && JSON.stringify(d.waves) === JSON.stringify(WAVE_SIZES), 'desks-waves');
  bad(d.gaps.undisabledButtons === 118 && d.gaps.totalButtons === 118, 'button-gap!=118');
  bad((d.byCategory['button-disable'] || 0) === d.gaps.undisabledButtons, 'button-patch-mismatch');
  bad((d.byCategory['panelLit-backfill'] || 0) === d.gaps.panelLitMissing, 'panelLit-patch-mismatch');
  bad(d.patchCount === d.patchPlan.length &&
    d.patchCount === Object.values(d.byCategory).reduce((a, b) => a + b, 0), 'patch-count');
  bad(d.patchPlan.every(p => p.applied === false && p.executionGate === 'commander-ruling'), 'patch-applied');
  bad(d.simulation.undisabledAfter === 0 && d.simulation.panelLitMissingAfter === 0 &&
    d.simulation.formalMissingAfter === 0, 'simulation-not-zero');
  bad(d.appendWavesProposal.length === 7 &&
    d.appendWavesProposal.flat().length === 29 &&
    new Set(d.appendWavesProposal.flat()).size === 29, 'waves-proposal');
  bad(d.bodyHitsTotal === 0 && d.lit === 1 && d.pendingLit === 29, 'body-lit');
  bad(d.fingerprintCount === 58, 'fingerprints!=58');
  bad(d.appendReady === false && d.applied === false && d.appendedToBody === false &&
    d.panelLit === false && d.accepted === false && d.ruling === null, 'boundary');
  bad(d.judgement === 'mechanical-disposition-simulated-awaiting-ruling', 'bad-judgement');
  return { valid: errs.length === 0, errs };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  if (process.argv.includes('--append') || process.argv.includes('--apply')) {
    console.error('refused: patch execution/append requires commander ruling'); process.exit(2);
  }
  const d = await buildDisposition();
  const v = validateDisposition(d);
  if (process.argv.includes('--write')) {
    writeFileSync(new URL('erp-append-gap-disposition-status-2026-12-23.json', dir),
      JSON.stringify({ ...d, valid: v.valid, errs: v.errs }, null, 2) + '\n');
    writeFileSync(new URL('erp-append-gap-disposition-page-2026-12-23.md', dir),
`# ERP追加缺口处置前置（未发送，待指挥官验收）\n\n判定 ${d.judgement}：补丁${d.patchCount}件（按钮禁用${d.byCategory['button-disable']}／panelLit补字段${d.byCategory['panelLit-backfill']}／formal计数补字段${d.byCategory['formal-count-backfill'] || 0}）落${d.perFileCount}文件，内存模拟清零（未禁用${d.simulation.undisabledAfter}／panelLit缺${d.simulation.panelLitMissingAfter}），七波追加序提案${d.waves.join('/')}，本体${d.bodyBytes}B未动、已点亮1/待点亮29不变。\n\n边界：处置模拟齐≠补丁已执行≠已追加≠已点亮≠已接真账；appendReady=false、accepted=false、ruling=null；真账P5/P11升James。\n`);
  }
  console.log(JSON.stringify({ patchCount: d.patchCount, byCategory: d.byCategory,
    perFileCount: d.perFileCount, gaps: d.gaps, simulation: d.simulation, style: d.style,
    bodyBytes: d.bodyBytes, valid: v.valid, errs: v.errs }, null, 2));
  process.exit(v.valid ? 0 : 1);
}
