// 套餐派单登记对比前置包（S6续真缺口，只读本地不追加 price=null）
// 唯一操作人 liudi-s6。归件：器官会员+面板。
// 接口卡五栏（开工前写死，与证据同文）：
//  输入：上游真导入登记快照 snapshotSpecs()/manifestFor()/
//        RESULT_FIELDS/TIERS/tierChecks()、登记查询
//        deriveStates() 与登记 slips() 依赖边——13单
//        S6-ORD-R01..R13、预期回执363封（十层各36+派发/总
//        对账/关闭核各1，不与台账36封混计，价格1封 James
//        全链外单独）、全登记ready只dispatch1单；四档正本
//        PACKAGE_FOUR_TIERS.md 经 tierChecks 回读核对19/19
//        （CMD20261223061，旧三档作废，中档=个人开发者）；
//        价格与全部数值（容量/互联台数/群数量/入门数据源数
//        量等）会员系统自主设置不写死、改数值不重新发布版
//        本，表内为当前默认值（James 16:23/16:26/16:28/
//        16:31）；对比仅SIM-ONLY（真登记0真对比落盘0）；
//        price=null；不复制快照/查询/登记判定不改上游本体，
//        只判13单登记两切面对比面，两侧状态 deriveStates
//        真派生、清单 manifestFor 真算、依赖边 slips() 真取
//  输出：对比规格13单逐单12字段（序/步/单号/依赖数/预期回执/
//        裁席/登记席/单指纹/快照指纹/对比策略/载荷白名单/对
//        比指纹），预期回执363封；对比闸12闸提案（对比席只
//        认登记席liudi-s6、批准只认指挥官approve非附条件+
//        独立letterRef不复用compareRef、自批挡、James只汇
//        总明细挡、公开未知挡；方向只认baseline-to-
//        candidate反向整拒；两侧引用必填互异同引用自比挡；
//        两侧已完成须先登记、未知单逐名挡；逐单状态两侧
//        deriveStates真派生、跃迁按unregistered<waiting<
//        ready<completed分级unchanged/progressed/
//        regressed，退步未确认整拒；呈递claimedDiffs逐单
//        对版漂移具名挡、claimedCounts对版；候选新鲜窗
//        candidateAgeMinutes 0-60、基线不新于候选；清单
//        行数+预期+校验和对版；全量13单、缺单标
//        partialCompare；不改两侧不覆盖不删原件；原因+用途
//        必填；载荷白名单7字段不带防重码/letterRef/证据；
//        单次上限13单、限速10；夜里离线挂队不对比；重复幂
//        等compareRef异参复用挡；只读不改状态不产生ack不
//        宣称已对比已关闭）；判定
//        receipt-dispatch-registration-compare-precondition-
//        awaiting-comparisons
//  字段：compareSpecs[]；tiers[]；tierChecks[]；scenarios[]；
//        totals；trueRegistered=0；trueCompared=0；
//        trueDispatched=0；counted=0；closed=0；
//        nextBatchUnlocked=0；appendedDrafts=0/15；
//        litDrafts=0/15；pending_unique_total=null；
//        price=null；applied/appendedToBody/panelLit/deployed/
//        publicOpen/charging/accepted/compared/registered/
//        deleted=false
//  错误态：compare_missing_field:*/comparer_blocked:*/
//        approver_blocked:*/self_approve_blocked/
//        compare_detail_blocked:james/viewer_blocked:*/
//        direction_blocked:*/baseline_ref_missing/
//        candidate_ref_missing/refs_identical/
//        completed_without_registration:*/step_unknown:*/
//        regression_unacknowledged/diff_drift:*/
//        counts_drift/age_stale/age_future/
//        baseline_newer_than_candidate/type_unknown:*/
//        reason_missing/purpose_missing/approval_not_approve/
//        approval_conditional/approval_letter_missing/
//        approval_letter_reused/manifest_rows_drift/
//        manifest_expected_drift/manifest_checksum_drift/
//        steps_missing/steps_empty/steps_over_cap/
//        step_duplicate:*/summary_with_steps/
//        payload_extra_field:*/rate_over_cap/ack_claim/
//        mutation_claim/overwrite_claim/delete_claim/
//        tier_unknown:*/tier_calibre_mismatch:*/
//        values_hardcoded_claim/price_hardcoded_claim/
//        closed_claim/dispatched_claim/registered_claim/
//        compare_claim/charging_claim/executable_claim/
//        credential_key:*/price_field/extra_field:*/
//        compare_ref_reused
//  验收数：verify-package-panel-receipt-dispatch-registration-
//        compare-precondition.mjs 全过
// 边界：只读本地合成样机前置闸；不登记不真对比不派发不预告不
//       弹卡不追加本体不点亮不部署不公开不收费不删除不自销账；
//       对比齐≠已对比≠已登记≠已派发≠已计入≠已追加≠已点亮≠
//       已销账≠下批解锁≠可收费≠已删除；12闸/对比批准席分级/
//       方向/两侧引用互异/跃迁分级与退步确认/新鲜窗60分/清单
//       对版/partialCompare标记/限速10/登记落点待指挥官裁；
//       价格数值会员系统自主设置不写死，具体数按发达国家收入+
//       大厂对比+先收未来钱定（James未定），军师API不外卖。
// 真缺口：派单登记只判13单规格ready1、审计/留存/查询/导出/导
// 入/通知/订阅/催办/升级/回滚/冻结/延期/转让/合并/拆分/克隆/
// 归档/恢复/快照各判本面——13单登记对比面（谁对比谁批准、方向、
// 两侧引用互异自比挡、两侧状态真派生逐单跃迁分级、退步确认、
// 呈递diff与计数对版、候选新鲜窗与基线时序、清单钉版、缺单部
// 分对比、不改两侧、原因必填、载荷白名单、限速、幂等、夜里离
// 线、ack与宣称）此前无一处实算；同名件施工前文件0、开关账
// 「套餐派单登记对比」命中0（ERP同名对比件判ERP13单，不混）。
// 本包真调用上游 snapshotSpecs()/manifestFor()/deriveStates()/
// slips() 聚合，不复制快照/查询/登记判定、不改上游本体
// （7,522,363B未动）。
import { writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { snapshotSpecs, manifestFor, RESULT_FIELDS, TIERS,
  tierChecks }
  from './package-panel-receipt-dispatch-registration-snapshot-precondition-core.mjs';
import { deriveStates }
  from './package-panel-receipt-dispatch-registration-query-precondition-core.mjs';
import { slips }
  from './package-panel-receipt-dispatch-registration-precondition-core.mjs';

const dir = new URL('./', import.meta.url);
const sha = (s) => createHash('sha256').update(s).digest('hex');
const FORBIDDEN_KEYS = ['token', 'secret', 'password', 'apiKey',
  'api_key', 'credential', 'privateKey', 'accessKey'];
export const COMPARE_FIELDS = ['comparer', 'approver', 'viewer',
  'purpose', 'compareRef', 'reason', 'type', 'steps', 'direction',
  'baselineRef', 'candidateRef', 'baselineRegistered',
  'baselineCompleted', 'candidateRegistered', 'candidateCompleted',
  'claimedDiffs', 'claimedCounts', 'acknowledgeRegression',
  'baselineAgeMinutes', 'candidateAgeMinutes', 'manifest',
  'approval', 'scanCount', 'night', 'offline', 'payloadFields',
  'tierClaim', 'calibreClaim', 'ack', 'mutate', 'overwrite',
  'deletePrior'];
export const COMPARE_TYPES = ['detail', 'summary'];
export const COMPARER = 'liudi-s6';
export const COMPARE_DIRECTION = 'baseline-to-candidate';
export const COMPARE_APPROVER = 'commander';
export const COMPARE_VIEWERS = ['commander', 'liudi-s6', 'james'];
export const COMPARE_POLICY = 'two-cut-state-diff';
export const COMPARE_FRESH_MINUTES = 60;
export const COMPARE_STEP_CAP = 13;
export const COMPARE_RATE_CAP = 10;
export const STATE_RANK = { unregistered: 0,
  'registered-waiting-deps': 1, ready: 2, completed: 3 };
export { RESULT_FIELDS, TIERS, tierChecks, manifestFor };

export function compareSpecs() {
  return snapshotSpecs().map((s) => {
    const spec = {
      seq: s.seq, step: s.step, slipId: s.slipId,
      depsCount: s.depsCount, expectedReceipts: s.expectedReceipts,
      ruler: s.ruler, registrar: s.registrar,
      slipFingerprint: s.slipFingerprint,
      snapshotFingerprint: s.snapshotFingerprint,
      comparePolicy: COMPARE_POLICY,
      payloadFields: [...RESULT_FIELDS],
    };
    spec.compareFingerprint = sha(JSON.stringify(
      ['compare', spec.slipId, spec.snapshotFingerprint,
        spec.registrar])).slice(0, 12);
    return spec;
  });
}

export function diffStates(baseline, candidate, steps) {
  const rows = steps.map((st) => {
    const from = baseline[st]; const to = candidate[st];
    const transition = STATE_RANK[to] > STATE_RANK[from]
      ? 'progressed' : STATE_RANK[to] < STATE_RANK[from]
        ? 'regressed' : 'unchanged';
    return { step: st, from, to, transition };
  });
  const counts = { unchanged: 0, progressed: 0, regressed: 0 };
  for (const r of rows) counts[r.transition] += 1;
  return { rows, counts };
}

const seenRefs = new Map();
export function receiptDispatchRegistrationCompareGate(rawInput = {}) {
  const input = rawInput || {};
  const errors = [];
  const CLAIM_KEYS = { closed: 'closed_claim',
    accepted: 'closed_claim', dispatched: 'dispatched_claim',
    registered: 'registered_claim', compared: 'compare_claim',
    charging: 'charging_claim', executable: 'executable_claim',
    nextBatchUnlocked: 'next_batch_unlock_claim' };
  for (const k of Object.keys(input)) {
    if (FORBIDDEN_KEYS.includes(k)) errors.push(`credential_key:${k}`);
    else if (k === 'price') errors.push('price_field');
    else if (CLAIM_KEYS[k] && input[k]) errors.push(CLAIM_KEYS[k]);
    else if (!COMPARE_FIELDS.includes(k) && !CLAIM_KEYS[k]) {
      errors.push(`extra_field:${k}`);
    }
  }
  for (const f of ['comparer', 'purpose', 'compareRef', 'reason',
    'baselineRef', 'candidateRef']) {
    if (!input[f]) {
      errors.push(f === 'purpose' ? 'purpose_missing'
        : f === 'reason' ? 'reason_missing'
          : f === 'baselineRef' ? 'baseline_ref_missing'
            : f === 'candidateRef' ? 'candidate_ref_missing'
              : `compare_missing_field:${f}`);
    }
  }
  if (input.comparer && input.comparer !== COMPARER) {
    errors.push(`comparer_blocked:${input.comparer}`);
  }
  const direction = input.direction || COMPARE_DIRECTION;
  if (direction !== COMPARE_DIRECTION) {
    errors.push(`direction_blocked:${direction}`);
  }
  if (input.baselineRef && input.candidateRef &&
    input.baselineRef === input.candidateRef) {
    errors.push('refs_identical');
  }
  const candAge = input.candidateAgeMinutes ?? 0;
  if (!Number.isInteger(candAge) || candAge < 0) {
    errors.push('age_future');
  } else if (candAge > COMPARE_FRESH_MINUTES) {
    errors.push('age_stale');
  }
  const baseAge = input.baselineAgeMinutes ?? candAge;
  if (!Number.isInteger(baseAge) || baseAge < 0) {
    errors.push('age_future');
  } else if (Number.isInteger(candAge) && baseAge < candAge) {
    errors.push('baseline_newer_than_candidate');
  }
  const type = input.type || 'summary';
  if (!COMPARE_TYPES.includes(type)) {
    errors.push(`type_unknown:${type}`);
  }
  const viewer = input.viewer || 'commander';
  if (!COMPARE_VIEWERS.includes(viewer)) {
    errors.push(`viewer_blocked:${viewer}`);
  }
  if (viewer === 'james' && type !== 'summary') {
    errors.push('compare_detail_blocked:james');
  }
  const approval = input.approval;
  let approved = false;
  if (approval !== undefined) {
    if (approval.approver && approval.approver !== COMPARE_APPROVER) {
      errors.push(`approver_blocked:${approval.approver}`);
    }
    if (approval.approver === input.comparer) {
      errors.push('self_approve_blocked');
    }
    if (approval.decision !== 'approve') {
      errors.push('approval_not_approve');
    }
    if (approval.conditional) errors.push('approval_conditional');
    if (!approval.letterRef) errors.push('approval_letter_missing');
    else if (approval.letterRef === input.compareRef) {
      errors.push('approval_letter_reused');
    }
    approved = errors.length === 0;
  }
  if (input.approver && input.approver !== COMPARE_APPROVER) {
    errors.push(`approver_blocked:${input.approver}`);
  }
  if ((input.scanCount ?? 1) > COMPARE_RATE_CAP) {
    errors.push('rate_over_cap');
  }
  if (input.ack) errors.push('ack_claim');
  if (input.mutate) errors.push('mutation_claim');
  if (input.overwrite) errors.push('overwrite_claim');
  if (input.deletePrior) errors.push('delete_claim');
  for (const f of input.payloadFields || []) {
    if (!RESULT_FIELDS.includes(f)) {
      errors.push(`payload_extra_field:${f}`);
    }
  }
  if (input.tierClaim) {
    const t = TIERS.find((x) => x.tier === input.tierClaim.tier);
    if (!t) errors.push(`tier_unknown:${input.tierClaim.tier}`);
    else {
      for (const f of ['capacity', 'devices', 'groups']) {
        if (input.tierClaim[f] !== undefined &&
          String(input.tierClaim[f]) !== String(t[f])) {
          errors.push(`tier_calibre_mismatch:${t.tier}.${f}`);
        }
      }
      if (input.tierClaim.audience !== undefined) {
        const want = { free: '普通用户', entry: '个人',
          mid: '个人开发者',
          high: '有用户群体的开发者和厂商' }[t.tier];
        if (input.tierClaim.audience !== want) {
          errors.push(`tier_calibre_mismatch:${t.tier}.audience`);
        }
      }
    }
  }
  if (input.calibreClaim) {
    if (input.calibreClaim.valuesHardcoded) {
      errors.push('values_hardcoded_claim');
    }
    if (input.calibreClaim.priceHardcoded) {
      errors.push('price_hardcoded_claim');
    }
  }
  const specs = compareSpecs();
  const spec = Object.fromEntries(specs.map((s) => [s.step, s]));
  const depsOf = Object.fromEntries(
    slips().map((s) => [s.step, s.deps]));
  const sides = [
    ['baseline', input.baselineRegistered, input.baselineCompleted],
    ['candidate', input.candidateRegistered,
      input.candidateCompleted]];
  const sideStates = {};
  for (const [name, regIn, doneIn] of sides) {
    const registered = regIn || specs.map((s) => s.step);
    const completed = doneIn || [];
    const regSet = new Set(registered);
    for (const st of registered) {
      if (!spec[st]) errors.push(`step_unknown:${st}`);
    }
    for (const st of completed) {
      if (!spec[st]) errors.push(`step_unknown:${st}`);
      else if (!regSet.has(st)) {
        errors.push(`completed_without_registration:${st}`);
      }
    }
    sideStates[name] = deriveStates(
      registered.filter((st) => spec[st]),
      completed.filter((st) => spec[st]));
  }
  const steps = input.steps || [];
  const chosen = new Set();
  let matched = 0;
  if (type === 'detail') {
    if (!input.steps) errors.push('steps_missing');
    else if (!steps.length) errors.push('steps_empty');
    if (steps.length > COMPARE_STEP_CAP) {
      errors.push('steps_over_cap');
    }
    for (const st of steps) {
      if (!spec[st]) errors.push(`step_unknown:${st}`);
      else if (chosen.has(st)) errors.push(`step_duplicate:${st}`);
      else { chosen.add(st); matched += 1; }
    }
    if (input.manifest !== undefined) {
      const want = manifestFor([...chosen].filter((st) => spec[st]));
      if (input.manifest.rows !== want.rows) {
        errors.push('manifest_rows_drift');
      }
      if (input.manifest.expectedReceipts !==
        want.expectedReceipts) {
        errors.push('manifest_expected_drift');
      }
      if (input.manifest.checksum !== want.checksum) {
        errors.push('manifest_checksum_drift');
      }
    }
  } else if (type === 'summary' && steps.length) {
    errors.push('summary_with_steps');
  }
  const diffScope = type === 'detail' ? [...chosen]
    : specs.map((s) => s.step);
  const diff = diffStates(sideStates.baseline, sideStates.candidate,
    diffScope);
  if (diff.counts.regressed > 0 && !input.acknowledgeRegression) {
    errors.push('regression_unacknowledged');
  }
  if (input.claimedDiffs) {
    const want = Object.fromEntries(
      diff.rows.map((r) => [r.step, r.transition]));
    for (const [st, claimed] of Object.entries(input.claimedDiffs)) {
      if (!spec[st]) errors.push(`step_unknown:${st}`);
      else if (claimed !== want[st]) {
        errors.push(`diff_drift:${st}`);
      }
    }
  }
  if (input.claimedCounts) {
    for (const k of ['unchanged', 'progressed', 'regressed']) {
      if (input.claimedCounts[k] !== undefined &&
        input.claimedCounts[k] !== diff.counts[k]) {
        errors.push('counts_drift');
      }
    }
  }
  let withinCompareEdges = 0; let danglingEdges = 0;
  for (const st of chosen) {
    for (const d of depsOf[st] || []) {
      if (chosen.has(d)) withinCompareEdges += 1;
      else danglingEdges += 1;
    }
  }
  const partialCompare = type === 'detail' && matched < specs.length
    ? 1 : 0;
  const queued = (input.night || input.offline) &&
    errors.length === 0 ? 1 : 0;
  let duplicate = 0;
  const sig = sha(JSON.stringify([input.comparer, input.purpose,
    input.reason, type, direction, input.baselineRef,
    input.candidateRef, baseAge, candAge, [...steps].sort(),
    diff.counts, approved]));
  if (input.compareRef && errors.length === 0 && !queued) {
    if (seenRefs.has(input.compareRef)) {
      if (seenRefs.get(input.compareRef) === sig) duplicate = 1;
      else errors.push('compare_ref_reused');
    } else seenRefs.set(input.compareRef, sig);
  }
  const valid = errors.length === 0;
  const active = valid && !queued && approved && !duplicate;
  const rows = valid && !queued && type === 'detail'
    ? diff.rows.map((r) => ({
      slipId: spec[r.step].slipId, step: r.step,
      seq: spec[r.step].seq, depsCount: spec[r.step].depsCount,
      expectedReceipts: spec[r.step].expectedReceipts,
      from: r.from, to: r.to, transition: r.transition,
      fingerprint: spec[r.step].compareFingerprint,
    })) : [];
  return { valid, queued, duplicate, approved,
    proposalOnly: valid && !approved ? 1 : 0,
    compared: false, registered: false, deleted: false, rows,
    manifest: valid && type === 'detail'
      ? manifestFor([...chosen]) : null,
    matched: valid ? matched : 0,
    partialCompare: valid ? partialCompare : 0,
    withinCompareEdges: valid ? withinCompareEdges : 0,
    danglingEdges: valid ? danglingEdges : 0,
    diffCounts: valid ? diff.counts
      : { unchanged: 0, progressed: 0, regressed: 0 },
    compareNow: active ? matched : 0,
    counted: 0, closed: 0, dispatched: 0, nextBatchUnlocked: 0,
    executable: false, errors: [...new Set(errors)] };
}

function scenarios() {
  const S = compareSpecs().map((s) => s.step);
  const appr = { approver: 'commander', decision: 'approve',
    conditional: false, letterRef: 'CMD-SIM-COMPARE' };
  const baseStates = deriveStates(S, []);
  const candStates = deriveStates(S, ['dispatch']);
  const claimed = Object.fromEntries(
    diffStates(baseStates, candStates, S).rows
      .map((r) => [r.step, r.transition]));
  const base = { comparer: 'liudi-s6', purpose: 'sim-compare',
    reason: 'two-cut-diff-check', type: 'detail', steps: S,
    direction: COMPARE_DIRECTION, baselineRef: 'SIM-CUT-A',
    candidateRef: 'SIM-CUT-B', baselineRegistered: S,
    baselineCompleted: [], candidateRegistered: S,
    candidateCompleted: ['dispatch'], claimedDiffs: claimed,
    claimedCounts: { unchanged: 11, progressed: 2, regressed: 0 },
    baselineAgeMinutes: 30, candidateAgeMinutes: 5,
    manifest: manifestFor(S), approval: appr };
  const run = (id, input) => ({ id,
    ...receiptDispatchRegistrationCompareGate({ ...base,
      compareRef: `SIM-CP-${id}`, ...input }) });
  const part = ['dispatch', 'delivery', 'arrival'];
  const out = [];
  out.push(run('all-compare', {}));
  out.push(run('identical-cuts', { candidateCompleted: [],
    claimedDiffs: undefined,
    claimedCounts: { unchanged: 13, progressed: 0, regressed: 0 } }));
  out.push(run('unregistered-to-registered', {
    baselineRegistered: [], claimedDiffs: undefined,
    claimedCounts: { unchanged: 0, progressed: 13, regressed: 0 } }));
  out.push(run('regression-acknowledged', {
    baselineCompleted: ['dispatch'], candidateCompleted: [],
    acknowledgeRegression: true, claimedDiffs: undefined,
    claimedCounts: { unchanged: 11, progressed: 0, regressed: 2 } }));
  out.push(run('partial-three', { steps: part,
    manifest: manifestFor(part), claimedDiffs: undefined,
    claimedCounts: { unchanged: 1, progressed: 2, regressed: 0 } }));
  out.push(run('manifest-absent', { manifest: undefined }));
  out.push(run('proposal-only', { approval: undefined }));
  out.push(run('summary-all', { type: 'summary',
    steps: undefined, manifest: undefined,
    claimedDiffs: undefined }));
  out.push(run('james-summary', { type: 'summary',
    steps: undefined, manifest: undefined, claimedDiffs: undefined,
    viewer: 'james' }));
  out.push(run('payload-subset', { payloadFields: ['slipId',
    'step'] }));
  out.push(run('rate-boundary', { scanCount: 10 }));
  out.push(run('fresh-boundary', { candidateAgeMinutes: 60,
    baselineAgeMinutes: 60 }));
  out.push(run('night-queued', { night: true }));
  out.push(run('offline-queued', { offline: true }));
  out.push(run('tier-mid-ok', { tierClaim: { tier: 'mid',
    capacity: '1G', devices: 5, groups: 1,
    audience: '个人开发者' } }));
  out.push(run('configurable-ok', { calibreClaim:
    { valuesHardcoded: false, priceHardcoded: false } }));
  out.push(run('direction-reverse', {
    direction: 'candidate-to-baseline' }));
  out.push(run('refs-identical', { candidateRef: 'SIM-CUT-A' }));
  out.push(run('baseline-ref-missing', { baselineRef: '' }));
  out.push(run('candidate-ref-missing', { candidateRef: '' }));
  out.push(run('regression-unacknowledged', {
    baselineCompleted: ['dispatch'], candidateCompleted: [],
    claimedDiffs: undefined, claimedCounts: undefined }));
  out.push(run('diff-drift', { claimedDiffs:
    { ...claimed, dispatch: 'unchanged' } }));
  out.push(run('counts-drift', { claimedCounts:
    { unchanged: 13, progressed: 0, regressed: 0 } }));
  out.push(run('completed-without-registration', {
    candidateRegistered: S.filter((x) => x !== 'dispatch'),
    claimedDiffs: undefined, claimedCounts: undefined }));
  out.push(run('age-stale', { candidateAgeMinutes: 61,
    baselineAgeMinutes: 61 }));
  out.push(run('age-future', { candidateAgeMinutes: -1 }));
  out.push(run('baseline-newer', { baselineAgeMinutes: 1,
    candidateAgeMinutes: 30 }));
  out.push(run('manifest-rows-drift', { manifest:
    { ...manifestFor(S), rows: 12 } }));
  out.push(run('manifest-expected-drift', { manifest:
    { ...manifestFor(S), expectedReceipts: 362 } }));
  out.push(run('manifest-checksum-drift', { manifest:
    { ...manifestFor(S), checksum: 'deadbeef0000' } }));
  out.push(run('steps-missing', { steps: undefined }));
  out.push(run('steps-empty', { steps: [] }));
  out.push(run('steps-over-cap', { steps: [...S, 'dispatch'] }));
  out.push(run('step-unknown', { steps: ['nope'],
    manifest: undefined, claimedDiffs: undefined,
    claimedCounts: undefined }));
  out.push(run('step-duplicate', {
    steps: ['dispatch', 'dispatch'], manifest: undefined }));
  out.push(run('summary-with-steps', { type: 'summary' }));
  out.push(run('comparer-wrong', { comparer: 'liudi-s1' }));
  out.push(run('james-detail', { viewer: 'james' }));
  out.push(run('viewer-public', { viewer: 'public',
    type: 'summary', steps: undefined, manifest: undefined,
    claimedDiffs: undefined }));
  out.push(run('purpose-missing', { purpose: '' }));
  out.push(run('reason-missing', { reason: '' }));
  out.push(run('type-unknown', { type: 'full' }));
  out.push(run('approval-reject', { approval: { ...appr,
    decision: 'reject' } }));
  out.push(run('approval-conditional', { approval: { ...appr,
    conditional: true } }));
  out.push(run('approval-wrong-seat', { approval: { ...appr,
    approver: 'liudi-s1' } }));
  out.push(run('approval-self', { approval: { ...appr,
    approver: 'liudi-s6' } }));
  out.push(run('approval-letter-missing', { approval:
    { approver: 'commander', decision: 'approve' } }));
  out.push(run('approval-letter-reused', {
    compareRef: 'SIM-CP-SAME',
    approval: { ...appr, letterRef: 'SIM-CP-SAME' } }));
  out.push(run('payload-dedupe', { payloadFields:
    ['dedupeCode'] }));
  out.push(run('payload-evidence', { payloadFields:
    ['evidence'] }));
  out.push(run('rate-over', { scanCount: 11 }));
  out.push(run('ack-claim', { ack: true }));
  out.push(run('compare-claim', { compared: true }));
  out.push(run('mutation-claim', { mutate: true }));
  out.push(run('overwrite', { overwrite: true }));
  out.push(run('delete-prior', { deletePrior: true }));
  out.push(run('tier-old-three', { tierClaim: { tier: 'mid',
    devices: 10 } }));
  out.push(run('tier-audience-wrong', { tierClaim:
    { tier: 'mid', audience: '入门开发者' } }));
  out.push(run('values-hardcoded', { calibreClaim:
    { valuesHardcoded: true } }));
  out.push(run('price-hardcoded', { calibreClaim:
    { priceHardcoded: true } }));
  out.push(run('closed-claim', { closed: true }));
  out.push(run('credential-key', { token: 'x' }));
  out.push(run('price-field', { price: 1 }));
  const dupInput = { ...base, compareRef: 'SIM-CP-DUP' };
  receiptDispatchRegistrationCompareGate(dupInput);
  out.push({ id: 'duplicate-idempotent',
    ...receiptDispatchRegistrationCompareGate(dupInput) });
  out.push({ id: 'compare-ref-reused',
    ...receiptDispatchRegistrationCompareGate({ ...dupInput,
      purpose: 'other' }) });
  return out;
}

export function buildReceiptDispatchRegistrationCompare() {
  const specs = compareSpecs();
  const tc = tierChecks();
  const totals = {
    slips: specs.length,
    expectedReceipts: specs.reduce(
      (a, s) => a + s.expectedReceipts, 0),
    ledgerReceipts: 36, priceReceiptOutsideChain: 1,
    compareFingerprintsUnique: new Set(
      specs.map((s) => s.compareFingerprint)).size,
    snapshotFingerprintsUnique: new Set(
      specs.map((s) => s.snapshotFingerprint)).size,
    dependencyEdges: slips().reduce((a, s) => a + s.deps.length, 0),
    payloadFieldCount: RESULT_FIELDS.length,
    freshMinutes: COMPARE_FRESH_MINUTES,
    compareStepCap: COMPARE_STEP_CAP,
    manifestChecksum: manifestFor(specs.map((s) => s.step)).checksum,
    fullRegisteredReady: Object.values(deriveStates(
      specs.map((s) => s.step))).filter((v) => v === 'ready').length,
    tierChecksPassed: tc.filter((x) => x.found).length,
    tierChecksTotal: tc.length,
    totalFingerprint: sha(JSON.stringify(
      specs.map((s) => s.compareFingerprint))).slice(0, 12),
  };
  return {
    package: 'package-panel-receipt-dispatch-registration-compare-precondition',
    operator: 'liudi-s6', organ: 'membership+panel',
    judgement: 'receipt-dispatch-registration-compare-precondition-awaiting-comparisons',
    synthetic: true, appendReady: false, price: null,
    pending_unique_total: null, ruling: null,
    compareSpecs: specs, tiers: TIERS, tierChecks: tc,
    scenarios: scenarios(), totals,
    trueRegistered: 0, trueCompared: 0, trueDispatched: 0,
    counted: 0, closed: 0, nextBatchUnlocked: 0,
    appendedDrafts: '0/15', litDrafts: '0/15',
    boundary: { applied: false, appendedToBody: false,
      panelLit: false, deployed: false, publicOpen: false,
      charging: false, registeredOnBus: false, executed: false,
      accepted: false, cardShown: false, announced: false,
      scriptWritten: false, registered: false,
      compared: false, deleted: false },
  };
}

export function validateReceiptDispatchRegistrationCompare(s) {
  const errors = [];
  if (s.totals.slips !== 13) errors.push('slips_not_13');
  if (s.totals.expectedReceipts !== 363) {
    errors.push('expected_not_363');
  }
  if (s.totals.compareFingerprintsUnique !== 13) {
    errors.push('compare_fingerprints_not_unique');
  }
  if (s.totals.fullRegisteredReady !== 1) {
    errors.push('full_registered_ready_not_1');
  }
  if (s.totals.tierChecksPassed !== s.totals.tierChecksTotal) {
    errors.push('tier_checks_not_all_found');
  }
  if (s.price !== null) errors.push('price_not_null');
  if (s.trueRegistered !== 0 || s.trueCompared !== 0 ||
    s.trueDispatched !== 0 || s.counted !== 0 || s.closed !== 0) {
    errors.push('true_state_not_zero');
  }
  for (const [k, v] of Object.entries(s.boundary)) {
    if (v !== false) errors.push(`boundary_not_false:${k}`);
  }
  return errors;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  if (process.argv.includes('--compare')) {
    console.error('refused: precondition only, no true compare');
    process.exit(2);
  }
  const s = buildReceiptDispatchRegistrationCompare();
  const errors = validateReceiptDispatchRegistrationCompare(s);
  if (process.argv.includes('--write')) {
    writeFileSync(new URL(
      'package-panel-receipt-dispatch-registration-compare-precondition-status-2026-12-23.json',
      dir), JSON.stringify(s, null, 2));
  }
  console.log(JSON.stringify({ totals: s.totals,
    scenarios: s.scenarios.map((x) => [x.id, x.valid, x.matched,
      x.withinCompareEdges, x.danglingEdges, x.partialCompare,
      x.compareNow, x.diffCounts, x.errors]), errors }, null, 2));
  process.exit(errors.length ? 1 : 0);
}
