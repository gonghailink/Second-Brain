// legal_gates_proto.mjs — 法律十二门样机（本地纯逻辑，未送审、未上线、未收费）
// 口径：legal-gate-20261226.md 十二门；缺一 sellable 锁 0；
// 内部自查（internal_self_check）不冒充法律审核（legal_review）；
// 首收门（first_charge）须 James 本人裁，任何其它批准人不算过。
export const GATES = [
  { id: 'terms', name: '服务条款', owner: 'legal' },
  { id: 'privacy', name: '隐私', owner: 'legal' },
  { id: 'payment', name: '支付', owner: 'james_money_gate' },
  { id: 'data_license', name: '数据许可', owner: 'legal' },
  { id: 'agency_split', name: '代理分成', owner: 'james_money_gate' },
  { id: 'user_data_strategist', name: '军师数据', owner: 'legal' },
  { id: 'deletion', name: '删除', owner: 'legal' },
  { id: 'content_ads', name: '开店广告', owner: 'legal' },
  { id: 'ai_disclosure', name: 'AI披露', owner: 'legal' },
  { id: 'security', name: '安全', owner: 'security_gate' },
  { id: 'jurisdiction', name: '法域', owner: 'legal' },
  { id: 'first_charge', name: '首收', owner: 'james_money_gate' },
];
const GATE_IDS = new Set(GATES.map((g) => g.id));
// 证据类型：只有 legal_review（专业法律审核意见）算过门；
// internal_self_check 只记自查进度，永不算过；james_ruling 只对首收门有效。
const EVIDENCE_KINDS = new Set(['legal_review', 'internal_self_check', 'james_ruling']);

export function evaluate(evidence = []) {
  const problems = [];
  if (!Array.isArray(evidence)) return { ok: false, problems: ['evidence_not_array'], sellable: 0, charging: false };
  const byGate = new Map();
  for (const e of evidence) {
    if (!e || typeof e !== 'object') { problems.push('bad_evidence_row'); continue; }
    if (!GATE_IDS.has(e.gate)) { problems.push(`unknown_gate:${e.gate}`); continue; }
    if (!EVIDENCE_KINDS.has(e.kind)) { problems.push(`unknown_kind:${e.gate}:${e.kind}`); continue; }
    if (!e.ref || typeof e.ref !== 'string') { problems.push(`missing_ref:${e.gate}`); continue; }
    if (e.kind === 'james_ruling' && e.gate !== 'first_charge') {
      problems.push(`james_ruling_only_first_charge:${e.gate}`); continue;
    }
    if (e.gate === 'first_charge' && e.kind === 'james_ruling' && e.by !== 'james') {
      problems.push('first_charge_must_be_james'); continue;
    }
    if (!byGate.has(e.gate)) byGate.set(e.gate, []);
    byGate.get(e.gate).push(e);
  }
  const gates = GATES.map((g) => {
    const rows = byGate.get(g.id) || [];
    const selfChecked = rows.some((r) => r.kind === 'internal_self_check');
    let passed = false; let reason = 'no_evidence';
    if (g.id === 'first_charge') {
      passed = rows.some((r) => r.kind === 'james_ruling' && r.by === 'james');
      reason = passed ? 'james_ruled' : 'awaiting_james_ruling';
    } else {
      passed = rows.some((r) => r.kind === 'legal_review');
      reason = passed ? 'legal_review_on_file'
        : selfChecked ? 'internal_self_check_only_not_legal_review' : 'no_evidence';
    }
    return { id: g.id, name: g.name, owner: g.owner, passed, selfChecked, reason };
  });
  const passedCount = gates.filter((g) => g.passed).length;
  const allPassed = passedCount === GATES.length && problems.length === 0;
  return {
    ok: problems.length === 0,
    problems,
    gates,
    passedCount,
    totalGates: GATES.length,
    missing: gates.filter((g) => !g.passed).map((g) => g.id),
    // 缺一锁死：十二门全过才谈 sellable，样机恒 0（真开卖另须 James 裁价+首收）
    sellable: 0,
    charging: false,
    canLaunch: allPassed,
    note: allPassed ? 'all_gates_passed_still_needs_james_price_and_first_charge'
      : 'fail_closed_missing_gates',
  };
}

function selftest() {
  let pass = 0; let fail = 0;
  const t = (name, cond) => { if (cond) pass += 1; else { fail += 1; console.error('FAIL', name); } };
  const legalAll = GATES.filter((g) => g.id !== 'first_charge')
    .map((g) => ({ gate: g.id, kind: 'legal_review', ref: `opinion-${g.id}` }));
  // 1 空证据全拒
  let r = evaluate([]); t('empty_all_missing', r.passedCount === 0 && r.sellable === 0 && !r.canLaunch);
  // 2 内部自查全齐也不算过（不冒充法律审核）
  r = evaluate(GATES.map((g) => ({ gate: g.id, kind: 'internal_self_check', ref: 'self' })));
  t('self_check_never_passes', r.passedCount === 0 && r.gates.every((g) => g.selfChecked) && r.sellable === 0);
  // 3 十一门法律意见、首收未裁 → 缺一锁死
  r = evaluate(legalAll);
  t('eleven_of_twelve_locked', r.passedCount === 11 && r.missing.join() === 'first_charge' && !r.canLaunch && r.sellable === 0);
  // 4 首收非 James 裁不算
  r = evaluate([...legalAll, { gate: 'first_charge', kind: 'james_ruling', by: 'deeprhys', ref: 'x' }]);
  t('first_charge_not_james_rejected', !r.canLaunch && r.problems.includes('first_charge_must_be_james'));
  // 5 首收 James 裁+十一门齐 → canLaunch（sellable 仍 0，样机不开卖）
  r = evaluate([...legalAll, { gate: 'first_charge', kind: 'james_ruling', by: 'james', ref: 'ruling-1' }]);
  t('all_pass_can_launch_sellable_still_0', r.canLaunch && r.passedCount === 12 && r.sellable === 0 && r.charging === false);
  // 6 缺一门法律意见（只自查）→ 点名缺门
  r = evaluate([...legalAll.filter((e) => e.gate !== 'privacy'),
    { gate: 'privacy', kind: 'internal_self_check', ref: 'self' },
    { gate: 'first_charge', kind: 'james_ruling', by: 'james', ref: 'r' }]);
  t('one_gate_self_check_only_named', !r.canLaunch && r.missing.join() === 'privacy'
    && r.gates.find((g) => g.id === 'privacy').reason === 'internal_self_check_only_not_legal_review');
  // 7 未知门拒
  r = evaluate([{ gate: 'nope', kind: 'legal_review', ref: 'x' }]);
  t('unknown_gate_rejected', !r.ok && r.problems.some((p) => p.startsWith('unknown_gate')));
  // 8 james_ruling 用在非首收门拒（不能拿 James 裁定顶法律审核）
  r = evaluate([{ gate: 'terms', kind: 'james_ruling', by: 'james', ref: 'x' }]);
  t('james_ruling_not_substitute_legal', !r.ok && r.passedCount === 0);
  // 9 缺 ref 拒
  r = evaluate([{ gate: 'terms', kind: 'legal_review' }]);
  t('missing_ref_rejected', !r.ok && r.passedCount === 0);
  // 10 首收门给法律意见不算过（须 James 裁）
  r = evaluate([...legalAll, { gate: 'first_charge', kind: 'legal_review', ref: 'opinion' }]);
  t('first_charge_legal_opinion_not_enough', !r.canLaunch && r.missing.join() === 'first_charge');
  // 11 十二门登记齐、owner 分布
  t('twelve_gates_registered', GATES.length === 12 && new Set(GATES.map((g) => g.id)).size === 12);
  // 12 坏输入 fail-closed
  r = evaluate('nope'); t('bad_input_fail_closed', !r.ok && r.sellable === 0);
  console.log(`selftest ok pass=${pass} fail=${fail} gates=${GATES.length} sellable=0 charging=false`);
  process.exit(fail === 0 ? 0 : 1);
}
if (process.argv.includes('--selftest')) selftest();
else console.log(JSON.stringify(evaluate([]), null, 1));
