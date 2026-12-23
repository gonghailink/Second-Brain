// 接口卡五栏（S4续真缺口，停轮刷；只读本地不追加不接真账）
// ①归件: 器官ERP+面板 ②唯一操作人: liudi-s4（不追加本体、不点亮、不部署、不自销账）
// ③输入: ERP追加缺口处置buildDisposition/validateDisposition真调用+29稿html只读+本体只读
// ④输出: 七波追加内存模拟(原稿/补丁稿双景)+逐波字节节平衡+回滚截断复原+重复追加整波拒+校验
// ⑤边界: synthetic=true、applied/appendedToBody/panelLit/deployed/executed/accepted=false、
//        ruling=null、appendReady=false；模拟齐≠补丁已执行≠已追加≠已点亮≠已接真账；
//        补丁执行/追加波序时点/点亮待指挥官裁，真账P5/P11升James。
// 真缺口: 缺口处置只给149件补丁计划+清零模拟+七波序提案，未建追加模拟面——逐波拼进
//         本体后字节/节开闭/id唯一/未禁用按钮增量/回滚复原/重复追加怎么挡全无实物；
//         同名件施工前文件0、开关账「ERP追加模拟」命中0。本包真调用上游，不改上游本体。
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { buildDisposition, validateDisposition } from './erp-append-gap-disposition-core.mjs';
import { buildTotal } from './erp-section-draft-total-reconciliation-core.mjs';

const dir = new URL('./', import.meta.url);
const read = f => readFileSync(new URL(f, dir), 'utf8');
const sha = s => createHash('sha256').update(s).digest('hex');
const bytes = s => Buffer.byteLength(s);
const count = (s, sub) => s.split(sub).length - 1;
const undisabled = s => [...s.matchAll(/<button([^>]*)>/g)].filter(m => !/\bdisabled\b/.test(m[1])).length;
const patchButtons = html => html.replace(/<button([^>]*)>/g, (tag, attrs) =>
  /\bdisabled\b/.test(attrs) ? tag : `<button${attrs} disabled>`);

export async function buildSimulation() {
  const disp = await buildDisposition();
  const dispValid = validateDisposition(disp).valid;
  const total = await buildTotal();
  const body = read('mothership-cockpit-slice.html');
  const bodyHashBefore = sha(body);
  const baseSections = { open: count(body, '<section'), close: count(body, '</section>') };
  const baseUndisabled = undisabled(body);

  const drafts = total.desks.map(d => {
    const html = read(d.draftFile);
    return { sectionId: d.sectionId, wave: d.wave, file: d.draftFile, html,
      patched: patchButtons(html), hash: sha(html).slice(0, 8) };
  });
  const waves = disp.appendWavesProposal.map(ids =>
    ids.map(id => drafts.find(d => d.sectionId === id)));

  // 双景逐波内存拼接：原稿景带入未禁用按钮，补丁景增量0；分隔符每稿1B提案口径
  const scene = key => {
    let sim = body; const perWave = [];
    waves.forEach((wave, w) => {
      for (const d of wave) sim += '\n' + d[key];
      perWave.push({ wave: w + 1, desks: wave.length, simBytes: bytes(sim),
        sectionsOpen: count(sim, '<section'), sectionsClose: count(sim, '</section>'),
        undisabledTotal: undisabled(sim),
        idsPresent: waves.slice(0, w + 1).flat().filter(d => count(sim, `id="${d.sectionId}"`) === 1).length });
    });
    return { perWave, finalBytes: bytes(sim),
      sectionsOpen: count(sim, '<section'), sectionsClose: count(sim, '</section>'),
      undisabledIncrement: undisabled(sim) - baseUndisabled,
      rollbackHashMatches: sha(sim.slice(0, body.length)) === bodyHashBefore,
      simHash: sha(sim).slice(0, 8) };
  };
  const original = scene('html');
  const patched = scene('patched');

  // 重复追加：第一波再拼一次，id各2次整波拒（模拟判定，不真追加）
  const dupSim = body + waves[0].map(d => '\n' + d.patched).join('') +
    waves[0].map(d => '\n' + d.patched).join('');
  const duplicateWave = { wave: 1, desks: waves[0].length,
    collidingIds: waves[0].filter(d => count(dupSim, `id="${d.sectionId}"`) > 1).map(d => d.sectionId),
    judgement: 'reject-whole-wave-id-collision' };

  const bodyAfter = read('mothership-cockpit-slice.html');
  return {
    organ: 'ERP+面板', operator: 'liudi-s4',
    judgement: 'append-simulated-awaiting-ruling',
    dispositionValid: dispValid, patchCount: disp.patchCount, byCategory: disp.byCategory,
    desks: drafts.length, waveSizes: waves.map(w => w.length),
    draftBytes: disp.totalBytes, patchedDraftBytes: disp.simulation.simulatedDraftBytes,
    baseline: { bodyBytes: bytes(body), sectionsOpen: baseSections.open,
      sectionsClose: baseSections.close, undisabledButtons: baseUndisabled,
      bodyHits: drafts.filter(d => body.includes(`id="${d.sectionId}"`)).length },
    original, patched, duplicateWave,
    bodyUnchanged: sha(bodyAfter) === bodyHashBefore && bytes(bodyAfter) === disp.bodyBytes,
    draftFingerprintsUnchanged: drafts.every(d => sha(read(d.file)).slice(0, 8) === d.hash),
    lit: disp.lit, pendingLit: disp.pendingLit,
    appendReady: false, synthetic: true, applied: false, appendedToBody: false,
    panelLit: false, deployed: false, executed: false, accepted: false, ruling: null,
    pending_unique_total: null,
  };
}

export function validateSimulation(s) {
  const errs = [];
  const bad = (c, m) => { if (!c) errs.push(m); };
  bad(s.dispositionValid === true, 'upstream-disposition-invalid');
  bad(s.desks === 29 && JSON.stringify(s.waveSizes) === JSON.stringify([4,4,4,5,7,3,2]), 'desks-waves');
  bad(s.baseline.bodyBytes === 7522363 && s.baseline.bodyHits === 0, 'baseline');
  bad(s.baseline.sectionsOpen === s.baseline.sectionsClose, 'baseline-sections');
  bad(s.original.finalBytes === s.baseline.bodyBytes + s.draftBytes + 29, 'original-bytes');
  bad(s.patched.finalBytes === s.baseline.bodyBytes + s.patchedDraftBytes + 29, 'patched-bytes');
  bad(s.patched.finalBytes - s.original.finalBytes === 118 * 9, 'patch-delta!=1062');
  bad(s.original.sectionsOpen === s.baseline.sectionsOpen + 29 &&
      s.original.sectionsClose === s.baseline.sectionsClose + 29, 'original-sections');
  bad(s.patched.sectionsOpen === s.patched.sectionsClose, 'patched-sections');
  bad(s.original.undisabledIncrement === 118, 'original-undisabled!=118');
  bad(s.patched.undisabledIncrement === 0, 'patched-undisabled!=0');
  bad(s.original.rollbackHashMatches && s.patched.rollbackHashMatches, 'rollback');
  bad(s.duplicateWave.collidingIds.length === s.duplicateWave.desks &&
      s.duplicateWave.judgement === 'reject-whole-wave-id-collision', 'duplicate-wave');
  bad(s.patched.perWave.every((w, i) => w.idsPresent ===
      s.waveSizes.slice(0, i + 1).reduce((a, b) => a + b, 0)), 'per-wave-ids');
  bad(s.bodyUnchanged && s.draftFingerprintsUnchanged, 'fingerprints-changed');
  bad(s.lit === 1 && s.pendingLit === 29, 'lit');
  bad(s.appendReady === false && s.applied === false && s.appendedToBody === false &&
      s.panelLit === false && s.accepted === false && s.ruling === null, 'boundary');
  bad(s.judgement === 'append-simulated-awaiting-ruling', 'bad-judgement');
  return { valid: errs.length === 0, errs };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  if (process.argv.includes('--append') || process.argv.includes('--apply')) {
    console.error('refused: append requires commander ruling'); process.exit(2);
  }
  const s = await buildSimulation();
  const v = validateSimulation(s);
  if (process.argv.includes('--write')) {
    writeFileSync(new URL('erp-append-simulation-dryrun-status-2026-12-23.json', dir),
      JSON.stringify({ ...s, valid: v.valid, errs: v.errs }, null, 2) + '\n');
    writeFileSync(new URL('erp-append-simulation-dryrun-page-2026-12-23.md', dir),
`# ERP追加模拟干跑（未发送，待指挥官验收）\n\n判定 ${s.judgement}：基线本体${s.baseline.bodyBytes}B节${s.baseline.sectionsOpen}/${s.baseline.sectionsClose}；原稿景模拟${s.original.finalBytes}B带入未禁用按钮${s.original.undisabledIncrement}个；补丁稿景模拟${s.patched.finalBytes}B未禁用增量${s.patched.undisabledIncrement}；七波${s.waveSizes.join('/')}逐波id恰1次、节平衡、回滚截断哈希复原；重复追加第一波${s.duplicateWave.collidingIds.length}个id撞整波拒。本体未动、已点亮1/待点亮29不变。\n\n边界：模拟齐≠补丁已执行≠已追加≠已点亮≠已接真账；appendReady=false、accepted=false、ruling=null；真账P5/P11升James。\n`);
  }
  console.log(JSON.stringify({ baseline: s.baseline, originalBytes: s.original.finalBytes,
    patchedBytes: s.patched.finalBytes, undisabled: [s.original.undisabledIncrement, s.patched.undisabledIncrement],
    duplicate: s.duplicateWave, valid: v.valid, errs: v.errs }, null, 2));
  process.exit(v.valid ? 0 : 1);
}
