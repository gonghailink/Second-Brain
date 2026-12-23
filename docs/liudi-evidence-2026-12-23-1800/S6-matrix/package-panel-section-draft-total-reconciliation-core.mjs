// 套餐面板节稿总对账包（S6续真缺口，只读本地不追加本体）
// 唯一操作人 liudi-s6。归件：器官会员+面板。
// 接口卡五栏（开工前写死，与证据同文）：
//  输入：15张套餐/会员面板节稿的 html/status/core/verify/evidence/page
//        实物（只读扫描，不改上游本体）；驾驶舱本体只读查 id 与字节；
//        口径 CMD20261223052/053 + LIUDI20261223081：三档容量群数设备、
//        试用7天年付付10用12、代理平台60-70%、删号保留30天、
//        军师接口不外卖、price=null 价格待定不自定价不开收款
//  输出：总对账状态（逐稿行+一致性实算+缺口逐名+跨稿口径对版）；
//        判定 not-ready-for-append（缺口未清+追加时点未裁，不冒充可追加）
//  字段：rows[]；totals；gaps{panelLitMissing,organNaming,enabledButtons,
//        verifyNaming}；crossChecks[]；pendingGroups；
//        pending_unique_total=null（待裁组互相重叠不报唯一总数）；
//        price=null；appendedToBody/panelLit/deployed/charging/accepted=false
//  错误态：draft_set_drift/section_id_count/section_unbalanced/script_present/
//        boundary_label_missing/status_field/artifact_missing/body_id_present/
//        cross_check_fail/price_not_null 逐名
//  验收数：verify-package-panel-section-draft-total-reconciliation.mjs 全过
// 边界：只读本地合成样机对账；不追加驾驶舱本体不点亮不部署不公开
//       不收费不登记不改上游节稿不自销账；价格/收款开通升 James。
import { writeFileSync, readFileSync, existsSync, readdirSync, statSync }
  from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));

// 15稿登记表：stem 与五件套文件名逐名写死，磁盘多/少稿即 drift 整报
export const REGISTRY = [
  ['package-panel', 'package-panel-section-draft'],
  ['membership-switch-panel', 'membership-switch-panel-section-draft'],
  ['capacity-bar-panel', 'capacity-bar-panel-section-draft'],
  ['user-repo-panel', 'user-repo-panel-section-draft'],
  ['data-activation-panel', 'data-activation-panel-section-draft'],
  ['byo-datasource-panel', 'byo-datasource-panel-section-draft'],
  ['virtual-shop-ad-panel', 'virtual-shop-ad-panel-section-draft'],
  ['iot-device-panel', 'iot-device-panel-section-draft'],
  ['matrix-group-chat-panel', 'matrix-group-chat-panel-section-draft'],
  ['package-trial-cycle-panel', 'package-trial-cycle-panel-section-draft'],
  ['tier-change-refund-panel', 'tier-change-refund-panel-section-draft'],
  ['free-tier-anti-abuse-panel', 'free-tier-anti-abuse-panel-section-draft'],
  ['datasource-agency-panel', 'datasource-agency-panel-section-draft'],
  ['region-price-panel', 'region-price-panel-section-draft'],
  ['package-copy-boundary-panel', 'package-copy-boundary-panel-section-draft'],
].map(([sectionId, stem]) => ({ sectionId, stem }));

const firstExisting = (names) => names.find((n) => existsSync(join(HERE, n))) || null;

export function artifactNames(stem) {
  return {
    html: `${stem}.html`,
    status: firstExisting([`${stem}-status-2026-12-23.json`,
      `${stem.replace('-section-draft', '')}-status-2026-12-23.json`]),
    core: firstExisting([`${stem}-core.mjs`,
      `${stem.replace('-section-draft', '')}-core.mjs`]),
    verify: firstExisting([`verify-${stem}.mjs`,
      `verify-${stem.replace('-section-draft', '')}.mjs`]),
    evidence: firstExisting([`${stem}-evidence-2026-12-23.md`,
      `${stem.replace('-section-draft', '')}-evidence-2026-12-23.md`]),
    page: firstExisting([`${stem}-page-2026-12-23.md`,
      `${stem.replace('-section-draft', '')}-page-2026-12-23.md`]),
  };
}

export function scanDrafts() {
  const onDisk = readdirSync(HERE)
    .filter((f) => f.endsWith('panel-section-draft.html'))
    .map((f) => f.replace(/\.html$/, '')).sort();
  const registered = REGISTRY.map((r) => r.stem).sort();
  const drift = {
    unregistered: onDisk.filter((s) => !registered.includes(s)),
    missing: registered.filter((s) => !onDisk.includes(s)),
  };
  const bodyPath = join(HERE, 'mothership-cockpit-slice.html');
  const body = existsSync(bodyPath) ? readFileSync(bodyPath, 'utf8') : '';
  const rows = REGISTRY.map(({ sectionId, stem }) => {
    const art = artifactNames(stem);
    const htmlPath = join(HERE, art.html);
    const html = existsSync(htmlPath) ? readFileSync(htmlPath, 'utf8') : '';
    const status = art.status
      ? JSON.parse(readFileSync(join(HERE, art.status), 'utf8')) : {};
    const buttons = (html.match(/<button[\s>]/g) || []).length;
    const disabled = (html.match(/<button[^>]*\bdisabled\b/g) || []).length;
    return {
      sectionId, stem, artifacts: art,
      htmlBytes: existsSync(htmlPath) ? statSync(htmlPath).size : 0,
      idCount: (html.match(new RegExp(`id="${sectionId}"`, 'g')) || []).length,
      sectionOpen: (html.match(/<section[\s>]/g) || []).length,
      sectionClose: (html.match(/<\/section>/g) || []).length,
      script: /<script[\s>]/i.test(html),
      boundaryLabels: html.includes('未追加') && html.includes('未点亮'),
      buttons, disabledButtons: disabled, enabledButtons: buttons - disabled,
      idInBody: (body.match(new RegExp(`id="${sectionId}"`, 'g')) || []).length,
      // price=null 是合法值，须用 in 判缺失，?? 会把 null 误判 missing
      status: Object.fromEntries(
        ['price', 'synthetic', 'appendedToBody', 'panelLit', 'deployed',
          'charging', 'accepted', 'operator', 'organ']
          .map((k) => [k, k in status ? status[k] : 'missing'])),
    };
  });
  return { rows, drift, bodyBytes: Buffer.byteLength(body) };
}

export function crossChecks() {
  const read = (stem) => {
    const p = join(HERE, `${stem}.html`);
    return existsSync(p) ? readFileSync(p, 'utf8') : '';
  };
  const pkg = read('package-panel-section-draft');
  const agency = read('datasource-agency-panel-section-draft');
  const repo = read('user-repo-panel-section-draft');
  const copy = read('package-copy-boundary-panel-section-draft');
  return [
    { name: 'tier-capacity-4M-1G-10G',
      ok: ['4M', '1G', '10G'].every((s) => pkg.includes(s)) },
    { name: 'tier-groups-0-1-10',
      ok: pkg.includes('可建群 0 个') && pkg.includes('可建群 1 个') &&
        pkg.includes('可建群 10 个') },
    { name: 'tier-devices-0-10-100',
      ok: pkg.includes('互联设备 0 台') && pkg.includes('互联设备 10 台') &&
        pkg.includes('互联设备 100 台') },
    { name: 'trial-7d-annual-pay10-use12',
      ok: pkg.includes('试用 7 天') && pkg.includes('付 10 个月用 12 个月') },
    { name: 'agency-platform-60-70', ok: agency.includes('60-70%') },
    { name: 'cancel-retain-30d', ok: repo.includes('30天') },
    { name: 'strategist-not-for-sale',
      ok: pkg.includes('军师引擎接口不对外出售') &&
        copy.includes('军师引擎接口不对外出售') },
    { name: 'price-pending-copy', ok: pkg.includes('价格待定') },
  ];
}

export function snapshot() {
  const { rows, drift, bodyBytes } = scanDrafts();
  const gaps = {
    panelLitMissing: rows.filter((r) => r.status.panelLit === 'missing')
      .map((r) => r.sectionId),
    organNaming: [...new Set(rows.map((r) => r.status.organ))].sort(),
    enabledButtons: rows.filter((r) => r.enabledButtons > 0)
      .map((r) => ({ sectionId: r.sectionId, enabled: r.enabledButtons })),
    verifyNaming: rows
      .filter((r) => r.artifacts.verify &&
        r.artifacts.verify !== `verify-${r.stem}.mjs`)
      .map((r) => r.artifacts.verify),
  };
  const totals = {
    drafts: rows.length,
    htmlBytes: rows.reduce((a, r) => a + r.htmlBytes, 0),
    buttons: rows.reduce((a, r) => a + r.buttons, 0),
    disabledButtons: rows.reduce((a, r) => a + r.disabledButtons, 0),
    enabledButtons: rows.reduce((a, r) => a + r.enabledButtons, 0),
    artifactsComplete: rows.filter((r) =>
      Object.values(r.artifacts).every(Boolean)).length,
    idsInBody: rows.reduce((a, r) => a + r.idInBody, 0),
  };
  return {
    item: 'package-panel-section-draft-total-reconciliation',
    verdict: 'not-ready-for-append',
    price: null, synthetic: true, appendedToBody: false, panelLit: false,
    deployed: false, publicOpen: false, charging: false,
    registeredOnBus: false, executed: false, accepted: false,
    operator: 'liudi-s6', organ: 'membership+panel', ruling: null,
    rows, drift, bodyBytes, gaps, totals, crossChecks: crossChecks(),
    pendingGroups: {
      panelLitFieldBackfill: gaps.panelLitMissing.length,
      enabledButtonUnify: gaps.enabledButtons.length,
      organNamingUnify: gaps.organNaming.length,
      appendOrderAndTiming: rows.length,
      styleFinalization: rows.length,
    },
    pending_unique_total: null,
  };
}

export function validateTotalState(s) {
  const errors = [];
  if (!s || typeof s !== 'object') return { ok: false, errors: ['bad_state'] };
  if (s.price !== null) errors.push('price_not_null');
  for (const f of ['appendedToBody', 'panelLit', 'deployed', 'publicOpen',
    'charging', 'registeredOnBus', 'executed', 'accepted']) {
    if (s[f] !== false) errors.push(`${f}_not_false`);
  }
  if (s.operator !== 'liudi-s6') errors.push('bad_operator');
  if (s.verdict !== 'not-ready-for-append') errors.push('bad_verdict');
  if (s.pending_unique_total !== null) errors.push('pending_total_not_null');
  if (s.drift?.unregistered?.length || s.drift?.missing?.length) {
    errors.push('draft_set_drift');
  }
  const fresh = snapshot();
  if (JSON.stringify(s.rows) !== JSON.stringify(fresh.rows)) {
    errors.push('rows_drift_from_disk');
  }
  if (JSON.stringify(s.gaps) !== JSON.stringify(fresh.gaps)) {
    errors.push('gaps_drift_from_disk');
  }
  if (JSON.stringify(s.totals) !== JSON.stringify(fresh.totals)) {
    errors.push('totals_drift_from_disk');
  }
  for (const r of s.rows || []) {
    if (r.idCount !== 1) errors.push(`section_id_count:${r.sectionId}`);
    if (r.sectionOpen !== r.sectionClose) {
      errors.push(`section_unbalanced:${r.sectionId}`);
    }
    if (r.script) errors.push(`script_present:${r.sectionId}`);
    if (!r.boundaryLabels) errors.push(`boundary_label_missing:${r.sectionId}`);
    if (r.idInBody !== 0) errors.push(`body_id_present:${r.sectionId}`);
    if (!Object.values(r.artifacts).every(Boolean)) {
      errors.push(`artifact_missing:${r.sectionId}`);
    }
    const st = r.status;
    if (st.price !== null || st.synthetic !== true ||
        st.appendedToBody !== false || st.deployed !== false ||
        st.charging !== false || st.accepted !== false ||
        st.operator !== 'liudi-s6') {
      errors.push(`status_field:${r.sectionId}`);
    }
    if (st.panelLit !== false && st.panelLit !== 'missing') {
      errors.push(`panel_lit_not_false:${r.sectionId}`);
    }
  }
  for (const c of s.crossChecks || []) {
    if (!c.ok) errors.push(`cross_check_fail:${c.name}`);
  }
  return { ok: errors.length === 0, errors, price: null, accepted: false };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const args = process.argv.slice(2);
  if (args.some((a) => ['--append', '--deploy', '--charge', '--publish']
      .includes(a))) {
    console.error('refused: reconciliation only, no append/deploy/charge');
    process.exit(2);
  }
  const s = snapshot();
  const v = validateTotalState(s);
  console.log(JSON.stringify({ ok: v.ok, errors: v.errors,
    verdict: s.verdict, totals: s.totals, gaps: s.gaps,
    crossChecks: s.crossChecks, bodyBytes: s.bodyBytes, price: null },
    null, 2));
  if (args.includes('--write')) {
    writeFileSync(join(HERE,
      'package-panel-section-draft-total-reconciliation-status-2026-12-23.json'),
      JSON.stringify({ ...s, validation: v }, null, 2) + '\n');
    writeFileSync(join(HERE,
      'package-panel-section-draft-total-reconciliation-page-2026-12-23.md'),
      '# 套餐面板节稿总对账（未发送）\n\n' +
      `${s.totals.drafts}稿五件套齐${s.totals.artifactsComplete}/${s.totals.drafts}，` +
      `节稿合计${s.totals.htmlBytes}B，按钮${s.totals.buttons}个` +
      `（禁用${s.totals.disabledButtons}/未禁用${s.totals.enabledButtons}），` +
      `本体id命中${s.totals.idsInBody}、本体${s.bodyBytes}B未动。\n` +
      `缺口：panelLit字段缺${s.gaps.panelLitMissing.length}稿、` +
      `organ命名${s.gaps.organNaming.length}种、` +
      `未禁用按钮${s.gaps.enabledButtons.length}稿、verify短名${s.gaps.verifyNaming.length}件。\n` +
      `判定 ${s.verdict}，price=null，待指挥官裁追加序与式样定版。\n`);
  }
  process.exit(v.ok ? 0 : 1);
}
