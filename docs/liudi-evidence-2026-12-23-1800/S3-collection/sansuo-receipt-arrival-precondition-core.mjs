// 接口卡五栏（开工前写死）
// ①归件: 器官collection+总线（S3采集线）
// ②输入: 全链回执前置receiptSpecs()65封+arrivalGate()格式判定真调用聚合；只读本地，不弹卡不派发不立真单不销账不首抓不入湖不供数不收费
// ③输出: 采集回执到场前置包——哪条通道到场才算数、门铃重复投递幂等、乱序到场held、未派先到/同单异信隔离、未ack不计入、轮询水位重放/序号缺口检出、未钉派单35封到场挂起
// ④唯一操作人: liudi-s3；不自销账不自验收，待指挥官验收；C波三路（登记层James5封）与涉钱/商用/售卖面升James，charging恒false price=null
// ⑤验收: verify全过+证据回读；真到场0、真计入0、完整三锁0/17、登记0/83如实标，到场≠已登记≠已计入≠已销账
import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { receiptSpecs, arrivalGate } from './sansuo-full-chain-receipt-precondition-core.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));
const sha = s => createHash('sha256').update(s).digest('hex').slice(0, 12);
export const CHANNEL = 'mesh-repo-events'; // 提案：信即门铃仓内信件为唯一到场通道，聊天转述不算到场，未裁
export const LAYER_ORDER = { registration: 0, capture: 1, lake: 2, supply: 3, acceptance: 4, close: 5, card: 0 };
// 前置层（提案）：下游层须前置层全计满才放行；开卡脚本/句式登记须合并计划裁定5封先计满
const PRED = { capture: 'registration', lake: 'capture', supply: 'lake', acceptance: 'supply', close: 'acceptance' };
let cache = null;
export function intakeSpecs() {
  if (cache) return cache;
  cache = receiptSpecs().map((s, i) => {
    const spec = { id: s.id, layer: s.layer, kind: s.kind, rulerSeat: s.rulerSeat, pinnedToSlip: s.pinnedToSlip,
      proposalSheet: s.proposalSheet, seq: i + 1, channel: CHANNEL, layerOrder: LAYER_ORDER[s.layer],
      ackRequired: true, registrar: 'liudi-s3', onFile: false, upstreamFingerprint: s.fingerprint };
    spec.fingerprint = sha(JSON.stringify(spec));
    return spec;
  });
  return cache;
}
// 收件闸：通道/已派/ack/重复幂等/水位重放先分类，格式决定交上游arrivalGate，乱序与未钉held后迭代放行
export function intakeGate(events = [], opts = {}) {
  const specs = intakeSpecs(), byId = Object.fromEntries(specs.map(s => [s.id, s]));
  const empty = { valid: false, counted: 0, countedIds: [], held: 0, heldIds: [], waitingAck: 0, quarantined: [], duplicates: 0, seqGaps: [], pending: 0, closed: 0, nextBatchUnlocked: 0, executable: false };
  if (!Array.isArray(events)) return { ...empty, quarantined: [{ id: null, why: 'events-not-array' }] };
  const quarantined = [], seen = new Map(); let duplicates = 0; const eligible = [], waiting = [];
  for (const e of events) {
    const spec = byId[e?.id];
    if (!spec) { quarantined.push({ id: e?.id ?? null, why: 'unknown-receipt' }); continue; }
    if (e.channel !== CHANNEL) { quarantined.push({ id: e.id, why: 'channel-not-mesh-repo-events' }); continue; }
    if (!e.dispatchedBefore) { quarantined.push({ id: e.id, why: 'arrived-before-dispatch' }); continue; }
    if (Number.isInteger(opts.watermark) && Number.isInteger(e.seq) && e.seq <= opts.watermark && !seen.has(e.id)) { quarantined.push({ id: e.id, why: 'watermark-replay' }); continue; }
    const prev = seen.get(e.id);
    if (prev) {
      if (prev.letterRef === e.letterRef) { duplicates++; continue; } // 门铃重复投递幂等，不双计
      if (!e.supersedes) { quarantined.push({ id: e.id, why: 'same-id-different-letter-quarantine' }); continue; }
    }
    seen.set(e.id, e);
    if (!e.acked) { waiting.push(e); continue; }
    eligible.push(e);
  }
  const seqs = events.filter(e => byId[e?.id] && e.channel === CHANNEL && Number.isInteger(e.seq)).map(e => e.seq);
  const seqGaps = seqs.length ? Array.from({ length: Math.max(...seqs) }, (_, i) => i + 1).filter(n => !seqs.includes(n)) : [];
  const fmt = arrivalGate(eligible);
  for (const inv of fmt.invalid) quarantined.push(inv);
  const okIds = new Set(fmt.countedIds);
  // held迭代放行：未钉35封钉法未裁挂起；下游层前置层未全计满挂起；开卡双登记合并计划未满挂起
  const counted = new Set(); let changed = true;
  const layerFull = layer => specs.filter(s => s.layer === layer).every(s => counted.has(s.id));
  while (changed) {
    changed = false;
    for (const id of okIds) {
      if (counted.has(id)) continue;
      const s = byId[id];
      if (!s.pinnedToSlip && !opts.unpinnedRuled) continue;
      if (PRED[s.layer] && !layerFull(PRED[s.layer])) continue;
      if ((s.kind === 'script-registration' || s.kind === 'announce-registration') && !specs.filter(x => x.kind === 'merge-plan-ruling').every(x => counted.has(x.id))) continue;
      counted.add(id); changed = true;
    }
  }
  const heldIds = [...okIds].filter(id => !counted.has(id));
  return { valid: quarantined.length === 0, counted: counted.size, countedIds: [...counted],
    held: heldIds.length, heldIds, waitingAck: waiting.length, quarantined, duplicates, seqGaps,
    pending: fmt.pending, superseded: fmt.superseded, remaining: specs.length - counted.size,
    closed: 0, nextBatchUnlocked: 0, executable: false };
}
const sim = specs => specs.map((s, i) => ({ id: s.id, layer: s.layer, letterRef: `SIM-${s.id}`, rulerSeat: s.rulerSeat,
  decision: 'approve', conditional: false, evidencePath: 'comms-methods/sim-evidence.md',
  evidenceKind: receiptSpecs().find(r => r.id === s.id).evidenceKind, verify: '1/0', registrar: 'liudi-s3',
  arrivedDayOffset: 0, supersedes: null, channel: CHANNEL, seq: s.seq, acked: true, dispatchedBefore: true }));
export function scenes() {
  const specs = intakeSpecs(), all = sim(specs), first = all[0];
  const pick = x => ({ valid: x.valid, counted: x.counted, held: x.held, waitingAck: x.waitingAck, quarantined: x.quarantined.length, duplicates: x.duplicates, seqGaps: x.seqGaps, pending: x.pending, closed: x.closed, nextBatchUnlocked: x.nextBatchUnlocked });
  const closeOne = all.find(e => e.layer === 'close');
  return [
    { id: 'none', ...pick(intakeGate([])) },
    { id: 'frontier-one-acked', ...pick(intakeGate([first])) },
    { id: 'arrived-unacked-not-counted', ...pick(intakeGate([{ ...first, acked: false }])) },
    { id: 'all-65-unpinned-unruled-held45', ...pick(intakeGate(all)) },
    { id: 'all-65-unpinned-ruled-counted-not-closed', ...pick(intakeGate(all, { unpinnedRuled: true })) },
    { id: 'all-65-unacked', ...pick(intakeGate(all.map(e => ({ ...e, acked: false })), { unpinnedRuled: true })) },
    { id: 'pinned-30-card-held10', ...pick(intakeGate(sim(specs.filter(s => s.pinnedToSlip)))) },
    { id: 'unpinned-35-only-held', ...pick(intakeGate(sim(specs.filter(s => !s.pinnedToSlip)))) },
    { id: 'duplicate-delivery-idempotent', ...pick(intakeGate([first, { ...first }])) },
    { id: 'same-id-different-letter', ...pick(intakeGate([first, { ...first, letterRef: 'SIM-OTHER' }])) },
    { id: 'close-arrives-first-held', ...pick(intakeGate([closeOne], { unpinnedRuled: true })) },
    { id: 'registration-plus-close-held1', ...pick(intakeGate([...sim(specs.filter(s => s.layer === 'registration')), closeOne], { unpinnedRuled: true })) },
    { id: 'arrived-before-dispatch', ...pick(intakeGate([{ ...first, dispatchedBefore: false }])) },
    { id: 'chat-relay-not-arrival', ...pick(intakeGate([{ ...first, channel: 'chat-relay' }])) },
    { id: 'watermark-replay', ...pick(intakeGate([first], { watermark: 5 })) },
    { id: 'seq-gap-detected', ...pick(intakeGate([first, { ...all[2], seq: 3 }])) },
    { id: 'pending-conditional-arrived', ...pick(intakeGate([{ ...first, decision: 'conditional', conditional: true }])) },
    { id: 'unknown-receipt', ...pick(intakeGate([{ ...first, id: 'NOPE' }])) },
    { id: 'credential-key', ...pick(intakeGate([{ ...first, token: 'x' }])) },
    { id: 'closed-claim', ...pick(intakeGate([{ ...first, closedClaim: true }])) },
  ];
}
export function buildPackage() {
  const specs = intakeSpecs();
  const p = { title: '采集回执到场前置包', date: '2026-12-23', operator: 'liudi-s3', organ: 'collection+总线',
    specs, requiredReceipts: specs.length, channel: CHANNEL,
    byLayer: Object.fromEntries(['registration', 'capture', 'lake', 'supply', 'acceptance', 'close', 'card'].map(l => [l, specs.filter(s => s.layer === l).length])),
    rulerSeats: { commander: specs.filter(s => s.rulerSeat === 'commander').length, james: specs.filter(s => s.rulerSeat === 'james').length },
    pinnedToSlip: specs.filter(s => s.pinnedToSlip).length, unpinned: specs.filter(s => !s.pinnedToSlip).length,
    gates: ['到场通道唯一mesh-repo-events聊天转述不算（提案）', '未派先到隔离', '未ack不计入等ack', '门铃重复投递同单同信幂等不双计', '同单异信无替代声明隔离', '乱序到场held前置层全计满才放行（提案）', '开卡双登记合并计划5封先计满（提案）', '未钉35封钉法未裁到场挂起不计（提案）', '轮询水位重放隔离序号缺口检出', '到场计满≠已销账≠下批自动解锁'],
    scenes: scenes(), trueArrived: 0, trueCounted: 0, trueHeld: 0, trueWaitingAck: 0, closed: 0, nextBatchUnlocked: 0, executable: false,
    verdict: 'receipt-arrival-precondition-awaiting-arrivals', completeThreeLocks: '0/17', registration: '0/83',
    captureAllowed: false, inLake: false, supplied: false, charging: false, price: null,
    registered: false, captured: false, paid: false, executed: false, dispatched: false, deployed: false, accepted: false, cardShown: false, ruling: null,
    nextStep: '待指挥官裁：到场通道唯一口径、ack前不计入口径、乱序held与层序放行口径、未钉35封挂起是否硬挡、水位重放/序号缺口处置、登记落点；C波三路与涉钱商用售卖面升James，裁前不弹卡不派发不销账不收费' };
  p.fingerprint = sha(JSON.stringify(specs.map(s => [s.id, s.fingerprint])));
  return p;
}
export function validate(p = buildPackage()) {
  const errs = [], fresh = buildPackage();
  if (p.fingerprint !== fresh.fingerprint) errs.push('fingerprint-drift');
  if (p.requiredReceipts !== 65 || p.pinnedToSlip !== 30 || p.unpinned !== 35 || p.gates?.length !== 10) errs.push('specs-gates');
  if (p.rulerSeats.commander !== 60 || p.rulerSeats.james !== 5) errs.push('seats');
  if (new Set(p.specs.map(s => s.fingerprint)).size !== 65) errs.push('fingerprint-unique');
  const sc = Object.fromEntries((p.scenes || []).map(s => [s.id, s]));
  if (sc['all-65-unpinned-unruled-held45']?.counted !== 20 || sc['all-65-unpinned-unruled-held45']?.held !== 45) errs.push('scene-unpinned-held');
  if (sc['all-65-unpinned-ruled-counted-not-closed']?.counted !== 65 || sc['all-65-unpinned-ruled-counted-not-closed']?.closed !== 0) errs.push('scene-all');
  if (sc['all-65-unacked']?.counted !== 0 || sc['all-65-unacked']?.waitingAck !== 65) errs.push('scene-unacked');
  if (sc['pinned-30-card-held10']?.counted !== 20 || sc['pinned-30-card-held10']?.held !== 10) errs.push('scene-pinned');
  if (sc['unpinned-35-only-held']?.counted !== 0 || sc['unpinned-35-only-held']?.held !== 35) errs.push('scene-unpinned-only');
  if (sc['duplicate-delivery-idempotent']?.counted !== 1 || sc['duplicate-delivery-idempotent']?.duplicates !== 1) errs.push('scene-duplicate');
  if (sc['close-arrives-first-held']?.held !== 1 || sc['registration-plus-close-held1']?.counted !== 20 || sc['registration-plus-close-held1']?.held !== 1) errs.push('scene-out-of-order');
  if (JSON.stringify(sc['seq-gap-detected']?.seqGaps) !== '[2]') errs.push('scene-seq-gap');
  if (sc['pending-conditional-arrived']?.pending !== 1 || sc['pending-conditional-arrived']?.counted !== 0) errs.push('scene-pending');
  for (const id of ['same-id-different-letter', 'arrived-before-dispatch', 'chat-relay-not-arrival', 'watermark-replay', 'unknown-receipt', 'credential-key', 'closed-claim'])
    if (!sc[id]?.quarantined) errs.push(`scene-${id}`);
  if (p.trueArrived !== 0 || p.trueCounted !== 0 || p.closed !== 0 || p.nextBatchUnlocked !== 0 || p.executable) errs.push('true-state');
  if (p.completeThreeLocks !== '0/17' || p.registration !== '0/83' || p.price !== null || p.charging || p.accepted || p.dispatched || p.cardShown) errs.push('boundary');
  return errs;
}
export function renderPage(p = buildPackage()) {
  return `# 采集回执到场前置包（2026-12-23，未发送）\n\n判定 \`${p.verdict}\`：65封收件规格，通道提案mesh-repo-events，未ack不计入，重复投递幂等，乱序held，未钉35封钉法未裁挂起连带开卡双登记10封（全到场只计20、held45）。\n\n真到场0、真计入0、三锁0/17、登记0/83、price=null。到场≠已登记≠已计入≠已销账。\n\n${p.nextStep}。不自销账，待指挥官验收。\n`;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (['--dispatch', '--register', '--close', '--show-card', '--accept', '--supply', '--capture'].some(f => process.argv.includes(f))) { console.error('拒绝：只读前置包不派发不弹卡不销账'); process.exit(2); }
  const p = buildPackage(), errs = validate(p);
  if (process.argv.includes('--write')) {
    writeFileSync(join(HERE, 'sansuo-receipt-arrival-precondition-status-2026-12-23.json'), JSON.stringify(p, null, 2));
    writeFileSync(join(HERE, 'sansuo-receipt-arrival-precondition-page-2026-12-23.md'), renderPage(p));
  }
  console.log(JSON.stringify({ verdict: p.verdict, requiredReceipts: p.requiredReceipts, pinnedToSlip: p.pinnedToSlip, unpinned: p.unpinned, scenes: p.scenes, fingerprint: p.fingerprint, errs }, null, 2));
  process.exit(errs.length ? 1 : 0);
}
