// 判定门下一件·三十一节健康快照接晨包载荷第三十二节（本地样机，
// 2026-12-20 五槽补位S4）
// 接 trigintauno-hash-health 明示储备「三十一节健康快照接晨包载荷第三十二节」。
// 缺口：三十一节哈希健康已能只读计数并记晨包快照，但真发出去的
// 晨包只有昨夜/积压/哈希健康/三节健康/四节健康/五节健康/六节健康/七节健康/八节健康/九节健康/十节健康/十一节健康/十二节健康/十三节健康/十四节健康/十五节健康/十六节健康/十七节健康/十八节健康/十九节健康/二十节健康/二十一节健康/二十二节健康/二十三节健康/二十四节健康/二十五节健康/二十六节健康/二十七节健康/二十八节健康/三十节健康/三十一节健康三十二节，
// 收件人看不到三十一节哈希是否齐、trigintauno 是否漂移，事后对不上当时
// 三十一节健康是哪一版。本件包三十一节哈希健康面外不改原件：发送前现
// 读对账账生成 trigintaunoHealthSection（判定+trigintauno 计数，只出数不露
// 哈希值/幂等键/渠道），trigintaunoHealthHash 绑定该节，发送口载荷
// 带第三十二节与 trigintaduoPayloadHash（trigintaunoPayloadHash+trigintaunoHealthHash）；
// 发送尝试入对账账后条目补记 trigintaunoHealthHash/trigintaduoPayloadHash。
// 三十一节健康判不过（账损坏/trigintauno 漂移）拦截不发送 fail-closed
// 不发误导包；缺三十一节哈希判待补照发随包报出，判定只降不升。
// 身份口径：三十一节健康是发送前时变快照（不含本 attempt），只记
// 账不作身份——本件自身入账即改变计数，拿它拦重试会堵死查证
// 对账，与 aging/hashHealth/triHealth/quadHealth/pentaHealth/hexaHealth/heptaHealth/octaHealth/nonaHealth/decaHealth/duodecaHealth/tredecaHealth/quattuordecaHealth/quindecaHealth/sexdecaHealth/septdecaHealth/octodecaHealth/vigintiHealth/vigintiunaHealth/vigintiduoHealth/vigintitresHealth/vigintiquinqueHealth/vigintisexHealth/vigintiseptemHealth/vigintioctoHealth/trigintaHealth
// 节同口径。未知/查证/防双发沿三十一节发送对账面原件；public 只
// 计数不发送不写账；自报第三十二节/哈希/结果全拒。
// 继承缺口照实记：deca-section 原件未透传 healthOcta/recordOctaHashHealth，
// tredeca/quattuordeca/quindeca/sexdeca/septdeca/octodeca/nondeca/viginti/vigintiuna/vigintiduo/vigintitres/vigintiquinque/vigintisex/vigintiseptem/vigintiocto/trigintauno-hash-health 面亦未透传更早健康面，本件不暴露坏口，
// 是否补透传待指挥官裁序。
// 诚实边界：本地共享后端模拟 D1/KV + mock 发送/查证口，非真
// 分布式，未接生产总线/真通知渠道/真凭证/真定时挂载；发送与
// 记账非原子，生产须服务商幂等+查证双保险；健康节非身份与
// 发送前快照口径待指挥官裁。productionReady 仍 false。
import { createHash } from 'node:crypto';
import { createColdReminderMorningPayloadTrigintaunoHashHealth }
  from './production-audit-cold-reminder-morning-payload-trigintauno-hash-health-core.mjs';

export const AUDIT_COLD_REMINDER_MORNING_PAYLOAD_TRIGINTA_SECTION_VERSION =
  'audit-cold-reminder-morning-payload-trigintauno-section/1';
const KEY = 'audit-cold-reminder-morning-channel-reconcile';
const SCHEMA = 'audit-cold-reminder-morning-channel-reconcile/1';
const FORBIDDEN = new Set(['emailAddress', 'address', 'webhookUrl', 'url',
  'phone', 'phoneNumber', 'keyValue', 'amount', 'rawData', 'password',
  'secret', 'tokenValue', 'recipientAddress', 'morningSection', 'section',
  'sectionHash', 'agingSection', 'aging', 'agingHash', 'hashHealthSection',
  'hashHealth', 'hashHealthHash', 'triPayloadHash', 'triHealthSection',
  'triHealth', 'triHealthHash', 'quadPayloadHash', 'quadHealthSection',
  'quadHealth', 'quadHealthHash', 'pentaPayloadHash', 'pentaHealthSection',
  'pentaHealth', 'pentaHealthHash', 'hexaPayloadHash', 'hexaHealthSection',
  'hexaHealth', 'hexaHealthHash', 'heptaPayloadHash', 'heptaHealthSection',
  'heptaHealth', 'heptaHealthHash', 'octaPayloadHash', 'octaHealthSection',
  'octaHealth', 'octaHealthHash', 'nonaPayloadHash', 'nonaHealthSection',
  'nonaHealth', 'nonaHealthHash', 'decaPayloadHash', 'decaHealthSection',
  'decaHealth', 'decaHealthHash', 'undecaPayloadHash', 'undecaHealthSection',
  'undecaHealth', 'undecaHealthHash', 'duodecaPayloadHash', 'duodecaHealthSection',
  'duodecaHealth', 'duodecaHealthHash', 'tredecaPayloadHash', 'tredecaHealthSection',
  'tredecaHealth', 'tredecaHealthHash', 'quattuordecaPayloadHash', 'quattuordecaHealthSection',
  'quattuordecaHealth', 'quattuordecaHealthHash', 'quindecaPayloadHash', 'quindecaHealthSection',
  'quindecaHealth', 'quindecaHealthHash', 'sexdecaPayloadHash', 'sexdecaHealthSection',
  'sexdecaHealth', 'sexdecaHealthHash', 'septdecaPayloadHash', 'septdecaHealthSection',
  'septdecaHealth', 'septdecaHealthHash', 'octodecaPayloadHash', 'octodecaHealthSection',
  'octodecaHealth', 'octodecaHealthHash', 'nondecaPayloadHash', 'nondecaHealthSection',
  'nondecaHealth', 'nondecaHealthHash', 'vigintiPayloadHash', 'vigintiHealthSection',
  'vigintiHealth', 'vigintiHealthHash', 'vigintitresPayloadHash', 'trigintaunoHealthSection',
  'trigintaunoHealth', 'trigintaunoHealthHash', 'vigintiduoPayloadHash', 'vigintiduoHealthSection',
  'vigintiduoHealth', 'vigintiduoHealthHash', 'vigintiunaPayloadHash', 'vigintiunaHealthSection',
  'vigintiunaHealth', 'vigintiunaHealthHash', 'trigintaduoPayloadHash', 'trigintaduoHealthSection', 'trigintaduoHealth', 'trigintaduoHealthHash', 'trigintaduoCounts', 'trigintaunoPayloadHash', 'trigintaunoHealthSection', 'trigintaunoHealth', 'trigintaunoHealthHash', 'trigintaunoCounts', 'vigintiquinquePayloadHash', 'vigintiquinqueHealthSection', 'vigintiquinqueHealth', 'vigintiquinqueHealthHash', 'trigintaPayloadHash', 'vigintitresHealthSection',
  'vigintitresHealth', 'vigintitresHealthHash', 'trigintaCounts', 'vigintiquinqueCounts', 'vigintitresCounts', 'vigintiduoCounts', 'nondecaCounts', 'vigintiCounts', 'octodecaCounts', 'septdecaCounts', 'sexdecaCounts', 'quindecaCounts', 'duodecaCounts', 'tredecaCounts', 'quattuordecaCounts', 'phCounts',
  'triCounts', 'quadCounts', 'pentaCounts', 'hexaCounts', 'heptaCounts', 'octaCounts', 'nonaCounts', 'decaCounts',
  'verdict', 'outcome', 'sender', 'senderContext', 'payloadHash',
  'basePayloadHash', 'idempotencyKey', 'providerRefHash', 'lookup',
  'lookupContext', 'unknownCount', 'criticalCount', 'tier', 'capacityTier']);
function scanForbidden(v) {
  if (!v || typeof v !== 'object') return null;
  for (const [k, val] of Object.entries(v)) {
    if (FORBIDDEN.has(k)) return k;
    const r = scanForbidden(val); if (r) return r;
  }
  return null;
}
const sha = s => createHash('sha256').update(String(s)).digest('hex');
const RANK = { '过': 0, '待补': 1, '不过': 2 };
const worse = (a, b) => RANK[a] >= RANK[b] ? a : b;

export function createColdReminderMorningPayloadTrigintaunoSection(
    { backend, instanceId = 'inst' } = {}) {
  if (!backend || typeof backend.get !== 'function' ||
      typeof backend.cas !== 'function')
    throw new Error('morning-payload-trigintauno-section: backend 必填，fail-closed');
  const face = createColdReminderMorningPayloadTrigintaunoHashHealth(
    { backend, instanceId });

  function annotate(idempotencyKey, attempt, trigintaunoHealthHash, trigintaduoPayloadHash) {
    for (let i = 0; i < 8; i++) {
      const { version, value } = backend.get(KEY);
      if (!value || value.schema !== SCHEMA || !value.entries ||
          value.hash !== sha(JSON.stringify(value.entries)))
        return false;
      const k = sha(idempotencyKey), e = value.entries[k];
      if (!e || e.attempt !== attempt) return false;
      if (e.trigintaunoHealthHash === trigintaunoHealthHash &&
          e.trigintaduoPayloadHash === trigintaduoPayloadHash) return true;
      const next = JSON.parse(JSON.stringify(value.entries));
      Object.assign(next[k], { trigintaunoHealthHash, trigintaduoPayloadHash });
      const r = backend.cas(KEY, version, { schema: SCHEMA, entries: next,
        hash: sha(JSON.stringify(next)) });
      if (r?.ok || r === true) return true;
    }
    return false;
  }

  function sendPayloadTrigintaunoSectionReconciled(opts = {}) {
    const bad = scanForbidden(opts.request);
    if (bad) throw new Error('morning-payload-trigintauno-section: 请求禁止字段 ' +
      bad + '，自报第三十二节/哈希/结果不入面，fail-closed 不回显值');
    const now = opts.now ?? Date.now();
    const h = face.healthTrigintauno({ now, capacityContext: opts.capacityContext,
      viewer: opts.viewer === 'public' ? 'public' : 'admin' });
    const trigintaunoHealthSection = { verdict: h.verdict, counts: h.counts };
    const trigintaunoHealthHash = sha(JSON.stringify(trigintaunoHealthSection)).slice(0, 16);
    const base = { version:
        AUDIT_COLD_REMINDER_MORNING_PAYLOAD_TRIGINTA_SECTION_VERSION,
      trigintaunoHealthSection, trigintaunoHealthHash,
      channelAttempts: 0, ackedSent: 0, ackedFailed: 0,
      unknownOutcomeCount: 0, preventedResends: 0, blockedUnknown: 0,
      hashesRecorded: 0, sends: 0, realSends: 0, executes: 0 };
    if (opts.viewer === 'public')
      return { ...base, verdict: h.verdict,
        note: 'public 只看三十一节健康计数，不出第三十二节载荷不发送不写对账账' };
    if (h.verdict === '不过')
      return { ...base, verdict: '不过', corrupt: true,
        note: '三十一节健康判不过（账损坏/trigintauno 漂移），拦截不发送 ' +
          'fail-closed，不发误导包人工跟进' };
    const sc = opts.senderContext;
    let trigintaduoPayloadHash = null, sentKey = null, sentAttempt = null;
    const wrapped = !sc || typeof sc.send !== 'function' ? sc
      : { channels: sc.channels, send(inner) {
          trigintaduoPayloadHash = sha(JSON.stringify(
            [inner.trigintaunoPayloadHash, trigintaunoHealthHash])).slice(0, 16);
          sentKey = inner.idempotencyKey; sentAttempt = inner.attempt;
          return sc.send({ ...inner, trigintaunoHealthSection, trigintaunoHealthHash,
            trigintaduoPayloadHash });
        } };
    const r = face.sendPayloadTrigintaSectionReconciled({ now,
      claimed: opts.claimed, senderContext: wrapped,
      lookupContext: opts.lookupContext,
      scheduleContext: opts.scheduleContext,
      capacityContext: opts.capacityContext });
    let hashesRecorded = 0;
    if (trigintaduoPayloadHash && sentKey &&
        annotate(sentKey, sentAttempt, trigintaunoHealthHash, trigintaduoPayloadHash))
      hashesRecorded = 1;
    return { ...r, ...base,
      channelAttempts: r.channelAttempts ?? 0,
      ackedSent: r.ackedSent ?? 0, ackedFailed: r.ackedFailed ?? 0,
      unknownOutcomeCount: r.unknownOutcomeCount ?? 0,
      preventedResends: r.preventedResends ?? 0,
      blockedUnknown: r.blockedUnknown ?? 0,
      payloadHash: r.payloadHash ?? null,
      sectionHash: r.sectionHash ?? null, agingHash: r.agingHash ?? null,
      hashHealthHash: r.hashHealthHash ?? null,
      triPayloadHash: r.triPayloadHash ?? null,
      quadPayloadHash: r.quadPayloadHash ?? null,
      pentaPayloadHash: r.pentaPayloadHash ?? null,
      hexaPayloadHash: r.hexaPayloadHash ?? null,
      heptaPayloadHash: r.heptaPayloadHash ?? null,
      decaPayloadHash: r.decaPayloadHash ?? null,
      duodecaPayloadHash: r.duodecaPayloadHash ?? null,
      tredecaPayloadHash: r.tredecaPayloadHash ?? null,
      quattuordecaPayloadHash: r.quattuordecaPayloadHash ?? null,
      quindecaPayloadHash: r.quindecaPayloadHash ?? null,
      sexdecaPayloadHash: r.sexdecaPayloadHash ?? null,
      septdecaPayloadHash: r.septdecaPayloadHash ?? null,
      octodecaPayloadHash: r.octodecaPayloadHash ?? null,
      nondecaPayloadHash: r.nondecaPayloadHash ?? null,
      vigintiPayloadHash: r.vigintiPayloadHash ?? null,
      vigintiunaPayloadHash: r.vigintiunaPayloadHash ?? null,
      vigintiduoPayloadHash: r.vigintiduoPayloadHash ?? null,
      vigintitresPayloadHash: r.vigintitresPayloadHash ?? null,
      vigintiquinquePayloadHash: r.vigintiquinquePayloadHash ?? null,
      vigintiseptemPayloadHash: r.vigintiseptemPayloadHash ?? null,
      vigintioctoPayloadHash: r.vigintioctoPayloadHash ?? null,
      trigintaPayloadHash: r.trigintaPayloadHash ?? null,
      trigintaunoPayloadHash: r.trigintaunoPayloadHash ?? null,
      trigintaduoPayloadHash, hashesRecorded,
      verdict: worse(h.verdict, worse(r.verdict,
        hashesRecorded || !r.channelAttempts ? '过' : '待补')),
      note: hashesRecorded
        ? '第三十二节载荷经发送对账面发送，尝试已记三十一节健康节哈希入对账账；' +
          '健康节为发送前快照，mock 口非真渠道，realSends=0'
        : r.note };
  }
  return { sendPayloadTrigintaunoSectionReconciled,
    sendPayloadTrigintaSectionReconciled: (opts = {}) =>
      face.sendPayloadTrigintaSectionReconciled(opts),
    sendPayloadNondecaSectionReconciled: (opts = {}) =>
      face.sendPayloadNondecaSectionReconciled(opts),
    sendPayloadOctodecaSectionReconciled: (opts = {}) =>
      face.sendPayloadOctodecaSectionReconciled(opts),
    sendPayloadSeptdecaSectionReconciled: (opts = {}) =>
      face.sendPayloadSeptdecaSectionReconciled(opts),
    sendPayloadSexdecaSectionReconciled: (opts = {}) =>
      face.sendPayloadSexdecaSectionReconciled(opts),
    sendPayloadQuindecaSectionReconciled: (opts = {}) =>
      face.sendPayloadQuindecaSectionReconciled(opts),
    sendPayloadQuattuordecaSectionReconciled: (opts = {}) =>
      face.sendPayloadQuattuordecaSectionReconciled(opts),
    sendPayloadTredecaSectionReconciled: (opts = {}) =>
      face.sendPayloadTredecaSectionReconciled(opts),
    sendPayloadDuodecaSectionReconciled: (opts = {}) =>
      face.sendPayloadDuodecaSectionReconciled(opts),
    sendPayloadDecaSectionReconciled: (opts = {}) =>
      face.sendPayloadDecaSectionReconciled(opts),
    healthTrigintauno: (opts = {}) => face.healthTrigintauno(opts),
    recordTrigintaunoHashHealth: (opts = {}) => face.recordTrigintaunoHashHealth(opts),
    healthTriginta: (opts = {}) => face.healthTriginta(opts),
    recordTrigintaHashHealth: (opts = {}) => face.recordTrigintaHashHealth(opts),
    healthNondeca: (opts = {}) => face.healthNondeca(opts),
    recordNondecaHashHealth: (opts = {}) => face.recordNondecaHashHealth(opts),
    healthOctodeca: (opts = {}) => face.healthOctodeca(opts),
    recordOctodecaHashHealth: (opts = {}) => face.recordOctodecaHashHealth(opts),
    healthSeptdeca: (opts = {}) => face.healthSeptdeca(opts),
    recordSeptdecaHashHealth: (opts = {}) => face.recordSeptdecaHashHealth(opts),
    healthSexdeca: (opts = {}) => face.healthSexdeca(opts),
    recordSexdecaHashHealth: (opts = {}) => face.recordSexdecaHashHealth(opts),
    healthQuindeca: (opts = {}) => face.healthQuindeca(opts),
    recordQuindecaHashHealth: (opts = {}) => face.recordQuindecaHashHealth(opts),
    healthQuattuordeca: (opts = {}) => face.healthQuattuordeca(opts),
    recordQuattuordecaHashHealth: (opts = {}) => face.recordQuattuordecaHashHealth(opts),
    healthTredeca: (opts = {}) => face.healthTredeca(opts),
    recordTredecaHashHealth: (opts = {}) => face.recordTredecaHashHealth(opts),
    healthDeca: (opts = {}) => face.healthDeca(opts),
    recordDecaHashHealth: (opts = {}) => face.recordDecaHashHealth(opts),
    healthNona: (opts = {}) => face.healthNona(opts),
    recordNonaHashHealth: (opts = {}) => face.recordNonaHashHealth(opts),
    healthHepta: (opts = {}) => face.healthHepta(opts),
    recordHeptaHashHealth: (opts = {}) => face.recordHeptaHashHealth(opts),
    healthHexa: (opts = {}) => face.healthHexa(opts),
    recordHexaHashHealth: (opts = {}) => face.recordHexaHashHealth(opts),
    healthPenta: (opts = {}) => face.healthPenta(opts),
    recordPentaHashHealth: (opts = {}) => face.recordPentaHashHealth(opts),
    healthQuad: (opts = {}) => face.healthQuad(opts),
    recordQuadHashHealth: (opts = {}) => face.recordQuadHashHealth(opts),
    healthTri: (opts = {}) => face.healthTri(opts),
    recordTriHashHealth: (opts = {}) => face.recordTriHashHealth(opts),
    health: (opts = {}) => face.health(opts),
    recordHashHealth: (opts = {}) => face.recordHashHealth(opts),
    journalCounts: () => face.journalCounts() };
}
export function productionReady() {
  return { ready: false,
    version: AUDIT_COLD_REMINDER_MORNING_PAYLOAD_TRIGINTA_SECTION_VERSION,
    note: '三十一节健康第三十二节接发送对账本地过；mock 发送/查证口非真' +
      '渠道，未接生产总线/真凭证/定时挂载，健康节非身份口径待指挥官裁' };
}
