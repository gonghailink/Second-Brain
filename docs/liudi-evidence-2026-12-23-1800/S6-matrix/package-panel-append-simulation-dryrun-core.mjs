// 套餐15稿追加模拟干跑包（S6续真缺口，只读本地不追加本体）
// 唯一操作人 liudi-s6。归件：器官会员+面板。
// 接口卡五栏（开工前写死，与证据同文）：
//  输入：上游处置包 buildDisposition()（35件补丁+五波提案，只读真调用
//        不复制判定）；15稿 html 原文只读；驾驶舱本体只读原文
//        （仅内存拼接模拟，磁盘本体不写一字）；口径
//        CMD20261223052/053 + LIUDI20261223081，price=null
//  输出：五波逐波追加模拟（原样稿/补丁后稿两景：累计字节、节开闭、
//        15节 id 逐波命中、新增未禁用按钮、脚本增量）+ 回滚截断复原
//        实证 + 重复追加守卫拒演练；判定
//        append-simulated-awaiting-ruling（模拟可拼≠可执行追加）
//  字段：waves[]；scenarios{raw,patched}；rollback；doubleAppendGuard；
//        blockers[]；pending_unique_total=null；price=null；
//        simulatedBodyWritten/applied/appendedToBody/panelLit/deployed/
//        charging/accepted=false
//  错误态：wave_count/id_collision/section_unbalanced/rollback_mismatch/
//        double_append_not_rejected/body_touched/price_not_null/
//        bad_verdict 逐名
//  验收数：verify-package-panel-append-simulation-dryrun.mjs 全过
// 边界：只读本地合成样机内存模拟；模拟本体不落盘、不追加驾驶舱本体
//       不点亮不部署不公开不收费不登记不自销账；补丁执行/追加波序时点/
//       式样定版待指挥官裁，价格/收款开通升 James。
import { writeFileSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDisposition, APPEND_WAVES_PROPOSAL }
  from './package-panel-append-gap-disposition-core.mjs';
import { REGISTRY } from
  './package-panel-section-draft-total-reconciliation-core.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const sha = (buf) => createHash('sha256').update(buf).digest('hex').slice(0, 8);
const count = (s, re) => (s.match(re) || []).length;
const sectionOpen = (s) => count(s, /<section[\s>]/g);
const sectionClose = (s) => count(s, /<\/section>/g);
const scriptCount = (s) => count(s, /<script[\s>]/gi);
const enabledButtons = (s) =>
  [...s.matchAll(/<button([^>]*)>/g)].filter((m) => !/\bdisabled\b/.test(m[1])).length;
const idHits = (s, id) => count(s, new RegExp(`id="${id}"`, 'g'));
// 与处置包同一按钮禁用变换，仅内存
const patchButtons = (html) => html.replace(/<button([^>]*)>/g, (tag, attrs) =>
  /\bdisabled\b/.test(attrs) ? tag : `<button${attrs} disabled>`);

// 追加守卫：任一节 id 已在目标体出现即整波拒（防重复追加）
export function guardAppend(targetHtml, sectionIds) {
  const collisions = sectionIds.filter((id) => idHits(targetHtml, id) > 0);
  return { ok: collisions.length === 0, collisions,
    error: collisions.length ? 'id_collision' : null };
}

function buildSimulationFresh() {
  const disposition = buildDisposition();
  const bodyBuf = readFileSync(join(HERE, 'mothership-cockpit-slice.html'));
  const body = bodyBuf.toString('utf8');
  const stemOf = Object.fromEntries(REGISTRY.map((r) => [r.sectionId, r.stem]));
  const drafts = {};
  const fingerprints = { 'mothership-cockpit-slice.html': sha(bodyBuf) };
  for (const { sectionId, stem } of REGISTRY) {
    const buf = readFileSync(join(HERE, `${stem}.html`));
    drafts[sectionId] = buf.toString('utf8');
    fingerprints[`${stem}.html`] = sha(buf);
  }

  // 增量计数：本体基线只扫一次，逐波只算小 chunk，避免逐波全量扫 7.5MB
  const base = { bytes: bodyBuf.length, open: sectionOpen(body),
    close: sectionClose(body), scripts: scriptCount(body) };
  const runScenario = (patched) => {
    let sim = body; // 仅内存，永不落盘
    let cum = { ...base };
    const seen = new Set();
    const waves = APPEND_WAVES_PROPOSAL.map((ids, i) => {
      const collisions = ids.filter((id) =>
        seen.has(id) || idHits(body, id) > 0);
      const chunk = ids.map((id) =>
        patched ? patchButtons(drafts[id]) : drafts[id]).join('\n');
      const delta = { bytes: Buffer.byteLength(chunk) + 2,
        open: sectionOpen(chunk), close: sectionClose(chunk),
        scripts: scriptCount(chunk), enabled: enabledButtons(chunk) };
      sim += `\n${chunk}\n`;
      cum = { bytes: cum.bytes + delta.bytes, open: cum.open + delta.open,
        close: cum.close + delta.close, scripts: cum.scripts + delta.scripts };
      ids.forEach((id) => seen.add(id));
      return {
        wave: i + 1, sectionIds: ids, guardOk: collisions.length === 0,
        collisions,
        chunkBytes: delta.bytes,
        cumulativeBytes: cum.bytes,
        sectionOpen: cum.open, sectionClose: cum.close,
        balanced: cum.open === cum.close,
        scriptDelta: delta.scripts,
        enabledButtonDelta: delta.enabled,
        idHitsAfter: Object.fromEntries(ids.map((id) =>
          [id, idHits(body, id) + idHits(chunk, id)])),
        executionGate: 'commander-ruling', executed: false,
      };
    });
    return { waves, sim,
      finalBytes: cum.bytes,
      finalOpen: cum.open, finalClose: cum.close,
      allIdsExactlyOnce: REGISTRY.every((r) =>
        waves.some((w) => w.idHitsAfter[r.sectionId] === 1)),
      enabledButtonDeltaTotal: waves.reduce((a, w) => a + w.enabledButtonDelta, 0),
      scriptDeltaTotal: waves.reduce((a, w) => a + w.scriptDelta, 0),
    };
  };

  const raw = runScenario(false);
  const patched = runScenario(true);

  // 回滚：追加只在文末拼接，截断回原字节数即复原，哈希对版实证
  const rolledBack = patched.sim.slice(0, body.length);
  const rollback = {
    method: 'truncate-appended-suffix-in-memory',
    restoredBytes: Buffer.byteLength(rolledBack),
    restoredSha: sha(Buffer.from(rolledBack, 'utf8')),
    originalSha: fingerprints['mothership-cockpit-slice.html'],
    exact: rolledBack === body,
  };

  // 重复追加守卫：对已模拟追加体再追加第一波，须整波拒
  const second = guardAppend(patched.sim, APPEND_WAVES_PROPOSAL[0]);
  const doubleAppendGuard = {
    secondAppendRejected: second.ok === false,
    collisions: second.collisions, error: second.error,
  };

  const strip = ({ sim, ...rest }) => rest;
  return {
    item: 'package-panel-append-simulation-dryrun',
    verdict: 'append-simulated-awaiting-ruling',
    appendReady: false,
    price: null, synthetic: true, simulatedBodyWritten: false,
    applied: false, appendedToBody: false, panelLit: false,
    deployed: false, publicOpen: false, charging: false,
    registeredOnBus: false, executed: false, accepted: false,
    operator: 'liudi-s6', organ: 'membership+panel', ruling: null,
    upstream: { verdict: disposition.verdict,
      patchCount: disposition.patchCount, byCategory: disposition.byCategory },
    body: { bytes: bodyBuf.length, sectionOpen: base.open,
      sectionClose: base.close, scripts: base.scripts,
      idsPresentBefore: REGISTRY.filter((r) => idHits(body, r.sectionId) > 0)
        .map((r) => r.sectionId) },
    draftsTotalBytes: REGISTRY.reduce(
      (a, r) => a + Buffer.byteLength(drafts[r.sectionId]), 0),
    scenarios: { raw: strip(raw), patched: strip(patched) },
    rollback, doubleAppendGuard,
    blockers: disposition.blockers,
    fingerprints,
    pending_unique_total: null,
  };
}

let cachedSimulation = null;
export function buildSimulation() {
  if (!cachedSimulation) cachedSimulation = buildSimulationFresh();
  return structuredClone(cachedSimulation);
}

export function validateSimulation(s) {
  const errors = [];
  if (!s || typeof s !== 'object') return { ok: false, errors: ['bad_state'] };
  if (s.price !== null) errors.push('price_not_null');
  for (const f of ['simulatedBodyWritten', 'applied', 'appendedToBody',
    'panelLit', 'deployed', 'publicOpen', 'charging', 'registeredOnBus',
    'executed', 'accepted', 'appendReady']) {
    if (s[f] !== false) errors.push(`${f}_not_false`);
  }
  if (s.operator !== 'liudi-s6') errors.push('bad_operator');
  if (s.verdict !== 'append-simulated-awaiting-ruling') {
    errors.push('bad_verdict');
  }
  if (s.pending_unique_total !== null) errors.push('pending_total_not_null');
  const fresh = buildSimulation();
  if (JSON.stringify(s.scenarios) !== JSON.stringify(fresh.scenarios)) {
    errors.push('scenarios_drift_from_disk');
  }
  if (JSON.stringify(s.rollback) !== JSON.stringify(fresh.rollback)) {
    errors.push('rollback_drift_from_disk');
  }
  if (JSON.stringify(s.fingerprints) !== JSON.stringify(fresh.fingerprints)) {
    errors.push('body_touched:fingerprints_drift');
  }
  for (const [name, sc] of Object.entries(s.scenarios || {})) {
    if (sc.waves?.length !== 5) errors.push(`wave_count:${name}`);
    for (const w of sc.waves || []) {
      if (!w.guardOk || w.collisions.length) {
        errors.push(`id_collision:${name}:${w.wave}`);
      }
      if (!w.balanced) errors.push(`section_unbalanced:${name}:${w.wave}`);
      if (w.executed !== false || w.executionGate !== 'commander-ruling') {
        errors.push(`wave_gate:${name}:${w.wave}`);
      }
      if (!Object.values(w.idHitsAfter).every((n) => n === 1)) {
        errors.push(`id_hits_not_once:${name}:${w.wave}`);
      }
    }
    if (sc.finalOpen !== sc.finalClose) {
      errors.push(`section_unbalanced:${name}:final`);
    }
    if (sc.allIdsExactlyOnce !== true) errors.push(`ids_not_once:${name}`);
    if (sc.scriptDeltaTotal !== 0) errors.push(`script_delta:${name}`);
  }
  // 原样稿带入未禁用按钮、补丁后稿清零——两景差须与处置包按钮补丁数对版
  if (s.scenarios?.raw?.enabledButtonDeltaTotal !==
      fresh.upstream.byCategory['button-disable']) {
    errors.push('raw_enabled_delta_mismatch');
  }
  if (s.scenarios?.patched?.enabledButtonDeltaTotal !== 0) {
    errors.push('patched_enabled_not_zero');
  }
  if (s.rollback?.exact !== true ||
      s.rollback?.restoredSha !== s.rollback?.originalSha) {
    errors.push('rollback_mismatch');
  }
  if (s.doubleAppendGuard?.secondAppendRejected !== true ||
      s.doubleAppendGuard?.collisions?.length !== 3) {
    errors.push('double_append_not_rejected');
  }
  if (s.body?.idsPresentBefore?.length !== 0) {
    errors.push('body_ids_present_before');
  }
  return { ok: errors.length === 0, errors, price: null, accepted: false };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const args = process.argv.slice(2);
  if (args.some((a) => ['--append', '--apply', '--deploy', '--charge',
    '--publish', '--write-body'].includes(a))) {
    console.error('refused: append simulation only, body never written');
    process.exit(2);
  }
  const s = buildSimulation();
  const v = validateSimulation(s);
  console.log(JSON.stringify({ ok: v.ok, errors: v.errors,
    verdict: s.verdict, body: s.body, draftsTotalBytes: s.draftsTotalBytes,
    rawFinalBytes: s.scenarios.raw.finalBytes,
    patchedFinalBytes: s.scenarios.patched.finalBytes,
    rawEnabledDelta: s.scenarios.raw.enabledButtonDeltaTotal,
    patchedEnabledDelta: s.scenarios.patched.enabledButtonDeltaTotal,
    rollback: s.rollback, doubleAppendGuard: s.doubleAppendGuard,
    price: null }, null, 2));
  if (args.includes('--write')) {
    writeFileSync(join(HERE,
      'package-panel-append-simulation-dryrun-status-2026-12-23.json'),
      JSON.stringify({ ...s, validation: v }, null, 2) + '\n');
    writeFileSync(join(HERE,
      'package-panel-append-simulation-dryrun-page-2026-12-23.md'),
      '# 套餐15稿追加模拟干跑（未发送）\n\n' +
      `五波逐波内存拼接模拟：本体${s.body.bytes}B、节开闭` +
      `${s.body.sectionOpen}/${s.body.sectionClose}，15稿合计` +
      `${s.draftsTotalBytes}B；原样稿模拟后${s.scenarios.raw.finalBytes}B` +
      `（带入未禁用按钮${s.scenarios.raw.enabledButtonDeltaTotal}个），` +
      `补丁后稿模拟后${s.scenarios.patched.finalBytes}B` +
      `（未禁用增量${s.scenarios.patched.enabledButtonDeltaTotal}），` +
      `两景节开闭均平衡、15节id各恰1次、脚本增量0。\n` +
      `回滚截断复原哈希对版=${s.rollback.exact}，重复追加守卫整波拒=` +
      `${s.doubleAppendGuard.secondAppendRejected}。模拟本体未落盘、磁盘本体未动。\n` +
      `判定 ${s.verdict}，price=null，补丁执行与追加波序时点待指挥官裁。\n`);
  }
  process.exit(v.ok ? 0 : 1);
}
