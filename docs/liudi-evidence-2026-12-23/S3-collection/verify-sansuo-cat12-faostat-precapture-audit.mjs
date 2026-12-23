import { buildAudit, validate, renderPage } from './sansuo-cat12-faostat-precapture-audit-core.mjs';
let pass = 0, fail = 0;
const t = (name, cond) => { if (cond) pass++; else { fail++; console.log('FAIL', name); } };
const a = buildAudit();
t('validate-clean', validate(a).length === 0);
t('cat12-score', a.cat === 12 && a.score === '5/6');
t('locks-0/17', a.completeThreeLocks === '0/17');
t('reg-0/83', a.registration === '0/83');
t('capture-false', a.captureAllowed === false && a.registered === false && a.captured === false);
t('verdict', a.verdict === 'not-ready-for-first-capture');
t('gate-blocked', a.capGateState === 'blocked-registration-readback' && a.capGateExecutable === false);
t('judge-incomplete', a.regJudgeState === 'incomplete');
t('psd-4-3', a.psdHave === 4 && a.psdMissing === 3);
t('mapping-draft', a.mappingRows === 5 && a.mappingStatus === 'draft-unverified' && a.weightsOk === true);
t('chain7', a.chain.length === 7 && a.chain.every(l => l.have && l.missing && l.ruler && l.state));
t('gaps10', a.gaps.length === 10 && new Set(a.gaps.map(g => g.id)).size === 10);
t('james-gap', a.gaps.some(g => g.ruler === 'James'));
t('evidence-present', a.evidencePresent === a.evidenceFiles.length);
t('page-honest', /0\/17/.test(renderPage(a)) && /not-ready/.test(renderPage(a)));
const clone = () => JSON.parse(JSON.stringify(a));
const tampers = [
  ['capture-true', x => x.captureAllowed = true],
  ['locks-inflate', x => x.completeThreeLocks = '1/17'],
  ['reg-inflate', x => x.registration = '1/83'],
  ['verdict-ready', x => x.verdict = 'ready-for-first-capture'],
  ['gate-executable', x => x.capGateExecutable = true],
  ['gate-state', x => x.capGateState = 'open'],
  ['judge-ready', x => x.regJudgeState = 'ready-for-capture-gate'],
  ['psd-missing-hide', x => x.psdMissing = 0],
  ['mapping-verified', x => x.mappingStatus = 'verified'],
  ['chain-drop', x => x.chain.pop()],
  ['gap-drop', x => x.gaps.pop()],
  ['james-steal', x => x.gaps.forEach(g => g.ruler = 'commander')],
  ['ruling-forge', x => x.ruling = 'approved'],
  ['score-inflate', x => x.score = '6/6'],
];
for (const [name, fn] of tampers) { const x = clone(); fn(x); t('tamper-' + name, validate(x).length > 0); }
console.log(`${pass} pass / ${fail} fail`);
if (fail) process.exit(1);
