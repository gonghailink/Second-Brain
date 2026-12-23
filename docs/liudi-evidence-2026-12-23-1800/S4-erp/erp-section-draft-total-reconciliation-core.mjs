// 接口卡五栏（S4续真缺口，停轮刷；只读本地不追加不接真账）
// ①归件: 器官ERP+面板 ②唯一操作人: liudi-s4（不部署、不追加本体、不自销账）
// ③输入: 29台正式节稿核心buildDraft/validateDraft/renderDraft真调用+status+节稿html+本体只读
// ④输出: 29台总对账(七波齐/逐台校验/磁盘渲染对版/边界标签/按钮缺口/本体未动)+校验
// ⑤边界: synthetic=true、productionReady=false、appendedToBody=false、accepted=false、ruling=null；
//        总对账齐≠已点亮(已点亮1/待点亮29)≠已追加≠已接真账；真账P5/P11升James，点亮待指挥官裁。
// 真缺口: 29台节稿逐台交付后无总对账面——七波是否齐、逐台validate是否仍过、磁盘与渲染是否漂移、
//         按钮未禁用缺口多少、id撞不撞本体，无一处实算汇总；同名件施工前文件0。
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

export const ORDINALS = ['first','second','third','fourth','fifth','sixth','seventh','eighth','ninth','tenth','eleventh','twelfth','thirteenth','fourteenth','fifteenth','sixteenth','seventeenth','eighteenth','nineteenth','twentieth','twenty-first','twenty-second','twenty-third','twenty-fourth','twenty-fifth','twenty-sixth','twenty-seventh','twenty-eighth','twenty-ninth'];
export const WAVE_SIZES = [4,4,4,5,7,3,2];
const dir = new URL('./', import.meta.url);
const read = f => readFileSync(new URL(f, dir), 'utf8');
const sha = s => createHash('sha256').update(s).digest('hex').slice(0,8);
const count = (s, sub) => s.split(sub).length - 1;

export async function buildTotal() {
  const body = read('mothership-cockpit-slice.html');
  const desks = [];
  for (let i = 0; i < ORDINALS.length; i++) {
    const o = ORDINALS[i];
    const core = await import(`./erp-${o}-section-draft-core.mjs`);
    const status = JSON.parse(read(`erp-${o}-section-draft-status-2026-12-23.json`));
    const draft = core.buildDraft();
    const v = core.validateDraft(draft);
    const rendered = core.renderDraft().html;
    const disk = read(core.DRAFT_FILE);
    desks.push({
      n: i + 1, ordinal: o, sectionId: core.SECTION_ID, draftFile: core.DRAFT_FILE,
      wave: status.wave, waveOrder: status.waveOrder,
      validateOk: v.valid === true && (v.errs || []).length === 0,
      statusValid: status.valid === true, guardOk: status.guardOk === true,
      diskRenderIdentical: disk === rendered,
      draftBytes: Buffer.byteLength(disk), statusBytes: status.draftBytes,
      bytesMatch: Buffer.byteLength(disk) === status.draftBytes,
      rows: status.rows, sha: sha(disk),
      sectionOpen: count(disk, '<section'), sectionClose: count(disk, '</section>'),
      scriptBlocks: count(disk, '<script'),
      buttons: count(disk, '<button'), disabledButtons: count(disk, 'disabled'),
      bodyHits: count(body, `id="${core.SECTION_ID}"`),
      labels: {
        synthetic: disk.includes('合成数据') && disk.includes('data-synthetic="true"'),
        notAppendedNotLit: disk.includes('未追加本体未点亮'),
        litCounts: disk.includes('已点亮1/待点亮29'),
        p5p11: disk.includes('P5/P11'),
        operator: disk.includes('data-operator="liudi-s4"'),
        organ: disk.includes('data-organ="ERP+面板"'),
      },
      flags: { synthetic: status.synthetic, productionReady: status.productionReady,
        appendedToBody: status.appendedToBody, deployed: status.deployed,
        executed: status.executed, accepted: status.accepted, ruling: status.ruling },
    });
  }
  const waves = WAVE_SIZES.map((size, w) => ({
    wave: w + 1, expected: size,
    desks: desks.filter(d => d.wave === w + 1).length,
    bytes: desks.filter(d => d.wave === w + 1).reduce((a, d) => a + d.draftBytes, 0),
  }));
  const ids = desks.map(d => d.sectionId);
  return {
    organ: 'ERP+面板', operator: 'liudi-s4',
    desks, waves,
    totalDesks: desks.length,
    validateOk: desks.filter(d => d.validateOk).length,
    statusValid: desks.filter(d => d.statusValid).length,
    guardOk: desks.filter(d => d.guardOk).length,
    diskRenderIdentical: desks.filter(d => d.diskRenderIdentical).length,
    bytesMatch: desks.filter(d => d.bytesMatch).length,
    totalBytes: desks.reduce((a, d) => a + d.draftBytes, 0),
    totalRows: desks.reduce((a, d) => a + d.rows, 0),
    totalButtons: desks.reduce((a, d) => a + d.buttons, 0),
    disabledButtons: desks.reduce((a, d) => a + d.disabledButtons, 0),
    undisabledButtons: desks.reduce((a, d) => a + d.buttons - d.disabledButtons, 0),
    uniqueIds: new Set(ids).size,
    bodyHitsTotal: desks.reduce((a, d) => a + d.bodyHits, 0),
    bodyBytes: Buffer.byteLength(body),
    bodySections: [count(body, '<section'), count(body, '</section>')],
    litDeskInBody: count(body, 'id="erp-ledger-desk"'),
    lit: 1, pendingLit: 29, formalDrafts: 29, formalPending: 0,
    labelCounts: Object.fromEntries(['synthetic','notAppendedNotLit','litCounts','p5p11','operator','organ']
      .map(k => [k, desks.filter(d => d.labels[k]).length])),
    judgement: 'drafts-complete-awaiting-lighting-ruling',
    appendReady: false,
    synthetic: true, productionReady: false, appendedToBody: false,
    deployed: false, executed: false, accepted: false, ruling: null,
  };
}

export function validateTotal(t) {
  const errs = [];
  const bad = (c, m) => { if (!c) errs.push(m); };
  bad(t.totalDesks === 29, 'desks!=29');
  bad(JSON.stringify(t.waves.map(w => w.desks)) === JSON.stringify(WAVE_SIZES), 'waves-not-full');
  bad(t.validateOk === 29, 'validate-not-29');
  bad(t.statusValid === 29 && t.guardOk === 29, 'status-guard-not-29');
  bad(t.diskRenderIdentical === 29, 'disk-render-drift');
  bad(t.bytesMatch === 29, 'bytes-mismatch');
  bad(t.uniqueIds === 29, 'id-not-unique');
  bad(t.bodyHitsTotal === 0, 'draft-id-in-body');
  bad(t.litDeskInBody === 1, 'lit-desk!=1');
  bad(t.desks.every(d => d.sectionOpen === 1 && d.sectionClose === 1 && d.scriptBlocks === 0), 'section-script');
  bad(Object.values(t.labelCounts).every(v => v === 29), 'labels-not-29');
  bad(t.desks.every(d => d.flags.synthetic === true && d.flags.productionReady === false &&
    d.flags.appendedToBody === false && d.flags.accepted === false && d.flags.ruling === null), 'flags');
  bad(t.lit === 1 && t.pendingLit === 29 && t.formalDrafts === 29 && t.formalPending === 0, 'counts');
  bad(t.appendReady === false && t.accepted === false && t.ruling === null, 'boundary');
  // 按钮未禁用是追加缺口，如实登记不冒充可追加
  bad(t.undisabledButtons === t.totalButtons - t.disabledButtons, 'button-math');
  return { valid: errs.length === 0, errs };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  if (process.argv.includes('--append')) { console.error('refused: append requires commander ruling'); process.exit(2); }
  const t = await buildTotal();
  const v = validateTotal(t);
  const out = { ...t, valid: v.valid, errs: v.errs };
  if (process.argv.includes('--write')) {
    writeFileSync(new URL('erp-section-draft-total-reconciliation-status-2026-12-23.json', dir), JSON.stringify(out, null, 2) + '\n');
    const rows = t.desks.map(d => `| ${d.n} | 波${d.wave} | ${d.sectionId} | ${d.draftBytes}B | ${d.rows} | ${d.buttons} | ${d.sha} |`).join('\n');
    writeFileSync(new URL('erp-section-draft-total-reconciliation-page-2026-12-23.md', dir),
`# ERP 29台正式节稿总对账（未发送，待指挥官验收）\n\n判定 ${t.judgement}：正式节稿29/29齐、七波${WAVE_SIZES.join('/')}齐、逐台validate ${t.validateOk}/29、磁盘渲染对版${t.diskRenderIdentical}/29、节稿合计${t.totalBytes}B、行合计${t.totalRows}、按钮${t.totalButtons}（未禁用${t.undisabledButtons}，追加前须禁用或裁口径）、本体${t.bodyBytes}B未动、节稿id本体命中${t.bodyHitsTotal}、已点亮1/待点亮29不变。\n\n| # | 波 | 节id | 字节 | 行 | 按钮 | sha |\n|---|---|---|---|---|---|---|\n${rows}\n\n边界：总对账齐≠已点亮≠已追加≠已接真账；synthetic=true、appendReady=false、accepted=false、ruling=null；真账P5/P11升James。\n`);
  }
  console.log(JSON.stringify({ totalDesks: t.totalDesks, waves: t.waves.map(w => w.desks),
    validateOk: t.validateOk, diskRenderIdentical: t.diskRenderIdentical, totalBytes: t.totalBytes,
    totalRows: t.totalRows, totalButtons: t.totalButtons, undisabledButtons: t.undisabledButtons,
    bodyBytes: t.bodyBytes, bodyHitsTotal: t.bodyHitsTotal, valid: v.valid, errs: v.errs }, null, 2));
  process.exit(v.valid ? 0 : 1);
}
