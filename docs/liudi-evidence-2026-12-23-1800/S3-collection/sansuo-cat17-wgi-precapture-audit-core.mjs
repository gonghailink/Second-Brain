// S3 采集 cat17 WGI 首抓前置实查包 (2026-12-23) 停轮刷真缺口
// 接口卡五栏:
//  输入: cat17破局包BREAKTHROUGH+备料包PREP真调用对版+5件证据磁盘实查,只读本地
//  输出: 三锁证据链7环逐环实查+缺口清单+首抓前置判定(not-ready)
//  字段: chain[7]{link,have,missing,ruler,state},gaps[]{id,gap,ruler,blocks},verdict,score,completeThreeLocks,registration,captureAllowed,registered,captured,paid,executed,dispatched,deployed,accepted,ruling
//  错误态: 冒充可首抓/三锁虚增/登记虚增/FIW冒充真独立/CCBY冒充构成源可转售/缺口删项/链删环/商业裁者偷换/ruling伪造 整拒
//  验收数: verify全绿;链7环;0/17;0/83;captureAllowed=false;ruling=null
// 唯一操作人 liudi-s3,不首抓不注册不付费不部署不自销账,待指挥官验收。归件:器官collection+总线。
import { existsSync, statSync } from 'node:fs';
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { BREAKTHROUGH, validate as vB } from './sansuo-cat17-wgi-three-lock-breakthrough-core.mjs';
import { PREP, validate as vP } from './sansuo-cat17-prep-version-constituent-independent-core.mjs';
const here = dirname(fileURLToPath(import.meta.url));
const EVIDENCE = [
  'sansuo-cat17-wgi-three-lock-deep-evidence-2026-12-21.md',
  'sansuo-wgi-three-leg-status-evidence-2026-12-22.md',
  'sansuo-cat17-wgi-registration-prep-check-evidence-2026-12-22.md',
  'sansuo-cat17-wgi-three-lock-breakthrough-evidence-2026-12-23.md',
  'sansuo-cat17-prep-version-constituent-independent-evidence-2026-12-23.md',
];
export function buildAudit() {
  const onDisk = EVIDENCE.map(f => ({ file: f, exists: existsSync(join(here, f)), bytes: existsSync(join(here, f)) ? statSync(join(here, f)).size : 0 }));
  const chain = [
    { link: '锁一·许可面', have: 'CC BY 4.0含商用官方直读在册,六维VA/PV/GE/RQ/RL/CC 1996起年更', missing: '六维原始表本体未首抓;版次未钉(跨版可修订)', ruler: '指挥官(首抓放行+版次钉法)', state: 'licence-pass-capture-pending' },
    { link: '锁一·版次钉法', have: `备料包版次字段${PREP.versionPin.fields.length}规则${PREP.versionPin.rules.length}(禁混版/修订留痕/署名随行)`, missing: '钉法与噪声线(变化超标准误判真变)未定版', ruler: '指挥官', state: 'draft-pending-ruling' },
    { link: '锁一·构成源例外', have: `构成源分开登记草案${PREP.constituentDraft.length}行(聚合层唯一可进草案面)`, missing: '35构成源逐源许可未核;商业构成源原始停门外', ruler: '指挥官(逐源核查序);商业升James', state: 'draft-outside-gate' },
    { link: '锁二·容器对照', have: 'FIW映射带口径提案23/0在册', missing: 'FIW是构成源非真独立腿,已降格对照;真独立腿未点名', ruler: '指挥官(真独立点名);FIW商用升James', state: 'same-source-not-independent' },
    { link: '锁二·真独立候选', have: `候选${PREP.independentCandidates.length}面(行政/审计财政/选举/海关税务)`, missing: '构成源名单逐项核+许可核+点名三件全未齐', ruler: '指挥官点名;涉付费升James', state: 'candidates-not-named' },
    { link: '锁三·物理痕迹', have: '评级方向容滞后口径提案在册', missing: 'cat2许可停门外;S&P构成源打折;滞后窗未定版;勾稽未跑真数', ruler: '指挥官(选源+滞后窗);许可升James', state: 'trace-source-missing' },
    { link: '登记/首抓闸', have: '登记备料检查在册(2026-12-22)', missing: '未登记0/83;首抓放行令未下;感知测度客观面未配', ruler: '指挥官', state: 'blocked-no-registration-no-release' },
  ];
  const gaps = [
    { id: 'G1', gap: '首抓放行令未下(只抓一版六维+标准误+nsource)', ruler: '指挥官', blocks: '首抓' },
    { id: 'G2', gap: '版次钉法+噪声线未定版', ruler: '指挥官', blocks: '登记草案入册' },
    { id: 'G3', gap: '35构成源逐源许可未核', ruler: '指挥官', blocks: '构成源例外登记' },
    { id: 'G4', gap: '真独立腿未点名(候选4面三件未齐)', ruler: '指挥官', blocks: '锁二' },
    { id: 'G5', gap: '锁三痕迹选源+滞后窗未定版', ruler: '指挥官', blocks: '锁三' },
    { id: 'G6', gap: '感知测度客观记录面未配', ruler: '指挥官', blocks: '治理结论' },
    { id: 'G7', gap: '商业构成源(EIU/PRS)原始购买/转售', ruler: '升James', blocks: '构成源原始面' },
    { id: 'G8', gap: 'FIW商用+cat2评级许可购买', ruler: '升James', blocks: '锁二商用/锁三许可面' },
  ];
  return {
    cat: 17, name: '治理 WGI 首抓前置实查', score: BREAKTHROUGH.score,
    upstreamValid: vB(BREAKTHROUGH).length === 0 && vP(PREP).length === 0,
    evidenceOnDisk: onDisk, evidenceCount: `${onDisk.filter(e => e.exists).length}/${EVIDENCE.length}`,
    chain, gaps, verdict: 'not-ready-for-first-capture',
    nextStep: '指挥官先裁G1/G2/G4(放行时点/版次钉法/真独立点名),登记回读全过才呈首抓;G7/G8升James',
    completeThreeLocks: '0/17', registration: '0/83',
    captureAllowed: false, registered: false, captured: false, paid: false,
    executed: false, dispatched: false, deployed: false, accepted: false, ruling: null,
  };
}
export function validate(a = buildAudit()) {
  const errs = [];
  if (a.cat !== 17) errs.push('cat');
  if (!a.upstreamValid) errs.push('upstream');
  if (a.evidenceCount !== '5/5') errs.push('evidenceCount');
  if (!Array.isArray(a.chain) || a.chain.length !== 7) errs.push('chain');
  else for (const c of a.chain) for (const k of ['link','have','missing','ruler','state']) if (!c[k]) errs.push(`${c.link||'?'}:${k}`);
  if (!Array.isArray(a.gaps) || a.gaps.length !== 8) errs.push('gaps');
  else for (const g of a.gaps) {
    for (const k of ['id','gap','ruler','blocks']) if (!g[k]) errs.push(`${g.id||'?'}:${k}`);
    if (/商业|FIW商用|评级许可/.test(g.gap) && !/James/.test(g.ruler)) errs.push(`${g.id}:ruler`);
  }
  if (a.verdict !== 'not-ready-for-first-capture') errs.push('verdict');
  if (a.completeThreeLocks !== '0/17') errs.push('completeThreeLocks');
  if (a.registration !== '0/83') errs.push('registration');
  for (const k of ['captureAllowed','registered','captured','paid','executed','dispatched','deployed','accepted']) if (a[k] !== false) errs.push(k);
  if (a.ruling !== null) errs.push('ruling');
  const text = JSON.stringify(a);
  if (/可首抓|三锁齐|已登记|已首抓|真独立腿已配/.test(text.replace(/not-ready|未登记|未首抓|非真独立|未点名/g, ''))) errs.push('exaggerate');
  return errs;
}
export function renderPage(a = buildAudit()) {
  return `# cat17 WGI 首抓前置实查一页（2026-12-23，未发送）\n\n判定 **${a.verdict}**：证据面 ${a.evidenceCount} 在册、打分 ${a.score}，裁定面未过。完整三锁 0/17、登记 0/83。\n\n## 证据链7环\n${a.chain.map(c => `- ${c.link} [${c.state}] 已有:${c.have}｜缺:${c.missing}｜谁裁:${c.ruler}`).join('\n')}\n\n## 缺口8项\n${a.gaps.map(g => `- ${g.id} ${g.gap}（${g.ruler}，挡:${g.blocks}）`).join('\n')}\n\n下一步：${a.nextStep}\n`;
}
if (import.meta.url === `file://${process.argv[1]}`) {
  if (process.argv.includes('--capture') || process.argv.includes('--send')) { console.error('refused: no capture/send'); process.exit(2); }
  const a = buildAudit(); const errs = validate(a);
  if (process.argv.includes('--write')) {
    writeFileSync(join(here, 'sansuo-cat17-wgi-precapture-audit-status-2026-12-23.json'), JSON.stringify(a, null, 2));
    writeFileSync(join(here, 'sansuo-cat17-wgi-precapture-audit-page-2026-12-23.md'), renderPage(a));
  }
  console.log(JSON.stringify({ ok: errs.length === 0, verdict: a.verdict, chain: a.chain.length, gaps: a.gaps.length, evidence: a.evidenceCount, errs }));
  process.exit(errs.length ? 1 : 0);
}
