// 套餐面板追加前置缺口处置包（S6续真缺口，只读本地不追加本体）
// 唯一操作人 liudi-s6。归件：器官会员+面板。
// 接口卡五栏（开工前写死，与证据同文）：
//  输入：上游总对账 snapshot()（15稿缺口逐名，只读真调用不复制判定）；
//        15稿 html/status 原文只读（内存模拟变换，不落盘不改上游）；
//        口径 CMD20261223052/053 + LIUDI20261223081，price=null
//  输出：缺口处置计划（逐件补丁35件：panelLit补字段6/按钮禁用18/
//        organ命名统一7/verify短名别名登记4）+ 内存模拟清零实证 +
//        追加波序提案；判定 mechanical-disposition-simulated-awaiting-ruling
//        （机械缺口可清零已实证，但执行改上游与追加时点须指挥官裁）
//  字段：patchPlan[]；simulation{panelLitMissingAfter,enabledButtonsAfter,
//        organNamingAfter,verifyCanonicalUnique,crossChecksOk}；
//        appendWavesProposal[]；blockers[]；pending_unique_total=null；
//        price=null；applied/appendedToBody/panelLit/deployed/charging/
//        accepted=false
//  错误态：gap_count_mismatch/patch_count_mismatch/simulation_not_zero/
//        patch_applied/body_touched/price_not_null/bad_verdict 逐名
//  验收数：verify-package-panel-append-gap-disposition.mjs 全过
// 边界：只读本地合成样机处置模拟；不改上游节稿不追加驾驶舱本体不点亮
//       不部署不公开不收费不登记不自销账；补丁执行与追加序待指挥官裁，
//       价格/收款开通升 James。
import { writeFileSync, readFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { snapshot as totalSnapshot, crossChecks }
  from './package-panel-section-draft-total-reconciliation-core.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const sha = (buf) => createHash('sha256').update(buf).digest('hex').slice(0, 8);

// 追加波序提案（registry 序五波，仅提案，指挥官裁定前不执行）
export const APPEND_WAVES_PROPOSAL = [
  ['package-panel', 'membership-switch-panel', 'capacity-bar-panel'],
  ['user-repo-panel', 'data-activation-panel', 'byo-datasource-panel'],
  ['virtual-shop-ad-panel', 'iot-device-panel', 'matrix-group-chat-panel'],
  ['package-trial-cycle-panel', 'tier-change-refund-panel',
    'free-tier-anti-abuse-panel'],
  ['datasource-agency-panel', 'region-price-panel',
    'package-copy-boundary-panel'],
];

export function buildDisposition() {
  const total = totalSnapshot();
  const patchPlan = [];
  const fingerprints = {};
  let simPanelLitMissing = 0;
  let simEnabledButtons = 0;
  const simOrgans = new Set();
  const simVerifyNames = [];

  for (const row of total.rows) {
    const htmlBuf = readFileSync(join(HERE, row.artifacts.html));
    const statusBuf = readFileSync(join(HERE, row.artifacts.status));
    fingerprints[row.artifacts.html] = sha(htmlBuf);
    fingerprints[row.artifacts.status] = sha(statusBuf);
    const html = htmlBuf.toString('utf8');
    const status = JSON.parse(statusBuf.toString('utf8'));

    // G1 panelLit 缺字段：html 边界行明示未点亮，补 false 不虚构状态
    if (!('panelLit' in status)) {
      patchPlan.push({ category: 'panelLit-backfill', sectionId: row.sectionId,
        file: row.artifacts.status, action: 'add-field',
        field: 'panelLit', from: 'missing', to: false,
        basis: 'html-boundary-not-lit', applied: false,
        executionGate: 'commander-ruling' });
      status.panelLit = false; // 仅内存模拟
    }
    if (!('panelLit' in status)) simPanelLitMissing += 1;

    // G2 未禁用按钮：无脚本未接线，追加前统一 disabled fail-closed
    const buttonTags = [...html.matchAll(/<button([^>]*)>([^<]*)/g)];
    for (const m of buttonTags) {
      if (!/\bdisabled\b/.test(m[1])) {
        patchPlan.push({ category: 'button-disable', sectionId: row.sectionId,
          file: row.artifacts.html, action: 'add-attribute',
          attribute: 'disabled', buttonLabel: m[2].trim(),
          from: 'enabled', to: 'disabled',
          basis: 'no-script-unwired-fail-closed', applied: false,
          executionGate: 'commander-ruling' });
      }
    }
    const simHtml = html.replace(/<button([^>]*)>/g, (tag, attrs) =>
      /\bdisabled\b/.test(attrs) ? tag : `<button${attrs} disabled>`);
    simEnabledButtons += [...simHtml.matchAll(/<button([^>]*)>/g)]
      .filter((m) => !/\bdisabled\b/.test(m[1])).length;

    // G3 organ 命名统一：中文名归一为 membership+panel（仅 status 字段）
    if (status.organ !== 'membership+panel') {
      patchPlan.push({ category: 'organ-naming-unify',
        sectionId: row.sectionId, file: row.artifacts.status,
        action: 'set-field', field: 'organ',
        from: status.organ, to: 'membership+panel',
        basis: 'single-canonical-organ-name', applied: false,
        executionGate: 'commander-ruling' });
      status.organ = 'membership+panel'; // 仅内存模拟
    }
    simOrgans.add(status.organ);

    // G4 verify 短名：不改名（改名断证据/账本引用），登记别名为正例外
    const canonical = `verify-${row.stem}.mjs`;
    if (row.artifacts.verify !== canonical) {
      patchPlan.push({ category: 'verify-alias-register',
        sectionId: row.sectionId, file: row.artifacts.verify,
        action: 'register-alias', from: row.artifacts.verify,
        to: canonical, basis: 'rename-breaks-evidence-refs-alias-only',
        applied: false, executionGate: 'commander-ruling' });
    }
    simVerifyNames.push(canonical);
  }

  const byCategory = {};
  for (const p of patchPlan) byCategory[p.category] =
    (byCategory[p.category] || 0) + 1;

  return {
    item: 'package-panel-append-gap-disposition',
    verdict: 'mechanical-disposition-simulated-awaiting-ruling',
    appendReady: false,
    price: null, synthetic: true, applied: false, appendedToBody: false,
    panelLit: false, deployed: false, publicOpen: false, charging: false,
    registeredOnBus: false, executed: false, accepted: false,
    operator: 'liudi-s6', organ: 'membership+panel', ruling: null,
    upstream: { verdict: total.verdict, totals: total.totals,
      gaps: total.gaps, bodyBytes: total.bodyBytes },
    patchPlan, patchCount: patchPlan.length, byCategory,
    simulation: {
      panelLitMissingAfter: simPanelLitMissing,
      enabledButtonsAfter: simEnabledButtons,
      organNamingAfter: [...simOrgans].sort(),
      verifyCanonicalUnique:
        new Set(simVerifyNames).size === simVerifyNames.length,
      crossChecksOk: crossChecks().every((c) => c.ok),
      bodyBytes: total.bodyBytes, idsInBody: total.totals.idsInBody,
    },
    appendWavesProposal: APPEND_WAVES_PROPOSAL,
    blockers: [
      { name: 'patch-execution', ruler: 'commander',
        detail: '35件补丁改上游文件，裁后才执行，本包未落盘' },
      { name: 'append-order-and-timing', ruler: 'commander',
        detail: '五波提案未裁，追加本体时点未定' },
      { name: 'style-finalization', ruler: 'commander',
        detail: '节稿式样定版未裁' },
      { name: 'price-and-collection', ruler: 'james',
        detail: 'price=null，价格/收款开通升 James' },
    ],
    fingerprints,
    pending_unique_total: null,
  };
}

export function validateDisposition(s) {
  const errors = [];
  if (!s || typeof s !== 'object') return { ok: false, errors: ['bad_state'] };
  if (s.price !== null) errors.push('price_not_null');
  for (const f of ['applied', 'appendedToBody', 'panelLit', 'deployed',
    'publicOpen', 'charging', 'registeredOnBus', 'executed', 'accepted',
    'appendReady']) {
    if (s[f] !== false) errors.push(`${f}_not_false`);
  }
  if (s.operator !== 'liudi-s6') errors.push('bad_operator');
  if (s.verdict !== 'mechanical-disposition-simulated-awaiting-ruling') {
    errors.push('bad_verdict');
  }
  if (s.pending_unique_total !== null) errors.push('pending_total_not_null');
  const fresh = buildDisposition();
  if (JSON.stringify(s.patchPlan) !== JSON.stringify(fresh.patchPlan)) {
    errors.push('patch_plan_drift_from_disk');
  }
  if (JSON.stringify(s.simulation) !== JSON.stringify(fresh.simulation)) {
    errors.push('simulation_drift_from_disk');
  }
  if (JSON.stringify(s.fingerprints) !== JSON.stringify(fresh.fingerprints)) {
    errors.push('body_touched:fingerprints_drift');
  }
  const g = fresh.upstream.gaps;
  const expect = {
    'panelLit-backfill': g.panelLitMissing.length,
    'button-disable': g.enabledButtons.reduce((a, r) => a + r.enabled, 0),
    'organ-naming-unify': fresh.patchPlan
      .filter((p) => p.category === 'organ-naming-unify').length,
    'verify-alias-register': g.verifyNaming.length,
  };
  for (const [cat, n] of Object.entries(expect)) {
    if ((s.byCategory?.[cat] || 0) !== n) {
      errors.push(`patch_count_mismatch:${cat}`);
    }
  }
  if (s.patchCount !== (s.patchPlan || []).length) {
    errors.push('patch_count_mismatch:total');
  }
  for (const p of s.patchPlan || []) {
    if (p.applied !== false) errors.push(`patch_applied:${p.sectionId}`);
    if (p.executionGate !== 'commander-ruling') {
      errors.push(`patch_gate:${p.sectionId}`);
    }
  }
  const sim = s.simulation || {};
  if (sim.panelLitMissingAfter !== 0 || sim.enabledButtonsAfter !== 0 ||
      JSON.stringify(sim.organNamingAfter) !== '["membership+panel"]' ||
      sim.verifyCanonicalUnique !== true || sim.crossChecksOk !== true ||
      sim.idsInBody !== 0) {
    errors.push('simulation_not_zero');
  }
  const waveFlat = (s.appendWavesProposal || []).flat();
  if (waveFlat.length !== 15 || new Set(waveFlat).size !== 15) {
    errors.push('append_waves_not_15_unique');
  }
  return { ok: errors.length === 0, errors, price: null, accepted: false };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const args = process.argv.slice(2);
  if (args.some((a) => ['--append', '--apply', '--deploy', '--charge',
    '--publish'].includes(a))) {
    console.error('refused: disposition simulation only, no apply/append');
    process.exit(2);
  }
  const s = buildDisposition();
  const v = validateDisposition(s);
  console.log(JSON.stringify({ ok: v.ok, errors: v.errors,
    verdict: s.verdict, patchCount: s.patchCount, byCategory: s.byCategory,
    simulation: s.simulation, blockers: s.blockers.map((b) => b.name),
    price: null }, null, 2));
  if (args.includes('--write')) {
    writeFileSync(join(HERE,
      'package-panel-append-gap-disposition-status-2026-12-23.json'),
      JSON.stringify({ ...s, validation: v }, null, 2) + '\n');
    writeFileSync(join(HERE,
      'package-panel-append-gap-disposition-page-2026-12-23.md'),
      '# 套餐面板追加前置缺口处置（未发送）\n\n' +
      `补丁计划${s.patchCount}件（panelLit补字段` +
      `${s.byCategory['panelLit-backfill']}/按钮禁用` +
      `${s.byCategory['button-disable']}/organ统一` +
      `${s.byCategory['organ-naming-unify']}/verify别名登记` +
      `${s.byCategory['verify-alias-register']}），内存模拟后机械缺口清零` +
      `（panelLit缺${s.simulation.panelLitMissingAfter}、未禁用按钮` +
      `${s.simulation.enabledButtonsAfter}、organ命名` +
      `${s.simulation.organNamingAfter.length}种），上游未改、本体` +
      `${s.simulation.bodyBytes}B未动。\n` +
      `判定 ${s.verdict}，price=null，补丁执行与追加波序待指挥官裁。\n`);
  }
  process.exit(v.ok ? 0 : 1);
}
