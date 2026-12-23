// 接口卡五栏：归件=器官backup｜功能=备份回执全链总对账前置包(12层回执链逐层对版:台账/全链/到场/确认/投递/回送/归档/查询/导出/导入/审计/留存,只读本地)｜输入=真调用12层specs与validate+receiptStates｜输出=前置投影JSON+一页md｜唯一操作人=liudi-s5，验收=指挥官，不自销账、不派发、不真写、不删除、不真登记、不覆盖、不解密、不碰凭证、不弹卡。
// 真缺口:12层逐层交付只判本层流转——全链总对账无实算:12层是不是同一批27封(id集/裁席/批号/席位一致逐封对版)、
// 指纹钉链断没断(到场钉全链/确认钉到场/.../留存钉审计+归档)、五件套齐不齐、逐层计入宣称单调不单调
// (下层计入超上层怎样挡)、席位不一致6封在12层显不显同一状态、总对账齐是不是就等于已关闭/四证齐,无一处实算;
// 同名件施工前文件0、开关账「备份回执全链总对账」命中0。本包真调用12层specs/validate聚合,不复制流转判定、不改上游本体。
// 诚实口径:总对账齐≠已计入≠已归档≠已关闭≠四证齐(仍0/4);executable恒false;席位不一致6封待指挥官裁不擅自合并;
// 证据只记面名不记凭证值。
import { writeFileSync, existsSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ledgerRows } from './backup-receipt-ledger-total-reconciliation-precondition-2026-12-23-core.mjs';
import { receiptSpecs, validateReceiptSpec, REGISTRAR } from './backup-full-chain-receipt-precondition-2026-12-23-core.mjs';
import { arrivalSpecs, validateArrivalSpec } from './backup-receipt-arrival-precondition-2026-12-23-core.mjs';
import { confirmationSpecs, validateConfirmationSpec } from './backup-receipt-confirmation-precondition-2026-12-23-core.mjs';
import { deliverySpecs, validateDeliverySpec } from './backup-receipt-delivery-precondition-2026-12-23-core.mjs';
import { returnSpecs, validateReturnSpec } from './backup-receipt-return-precondition-2026-12-23-core.mjs';
import { archiveSpecs, validateArchiveSpec } from './backup-receipt-archive-precondition-2026-12-23-core.mjs';
import { querySpecs, validateQuerySpec, receiptStates } from './backup-receipt-query-precondition-2026-12-23-core.mjs';
import { exportSpecs, validateExportSpec } from './backup-receipt-export-precondition-2026-12-23-core.mjs';
import { importSpecs, validateImportSpec } from './backup-receipt-import-precondition-2026-12-23-core.mjs';
import { auditSpecs, validateAuditSpec } from './backup-receipt-audit-precondition-2026-12-23-core.mjs';
import { retentionSpecs, validateRetentionSpec } from './backup-receipt-retention-execution-precondition-2026-12-23-core.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));
const sha = s => createHash('sha256').update(s).digest('hex');
const FORBIDDEN = ['token', 'secret', 'password', 'passphrase', 'credential'];
// 链序提案:台账为根,流转层按投递->到场->确认计入,回送/归档终局,查询/导出/导入/审计/留存为读面
export const LAYERS = [
  { key: 'ledger', zh: '回执台账', specs: () => ledgerRows(), validate: null, base: 'backup-receipt-ledger-total-reconciliation-precondition', verifyBase: 'verify-backup-receipt-ledger-total-reconciliation-precondition-2026-12-23.mjs', pins: [] },
  { key: 'fullchain', zh: '全链回执', specs: receiptSpecs, validate: validateReceiptSpec, base: 'backup-full-chain-receipt-precondition', verifyBase: 'verify-backup-full-chain-receipt-precondition-2026-12-23.mjs', pins: [] },
  { key: 'delivery', zh: '回执投递', specs: deliverySpecs, validate: validateDeliverySpec, base: 'backup-receipt-delivery-precondition', verifyBase: 'verify-backup-receipt-delivery-precondition-2026-12-23.mjs', pins: [['confirmationSpecHash', 'confirmation']] },
  { key: 'arrival', zh: '回执到场', specs: arrivalSpecs, validate: validateArrivalSpec, base: 'backup-receipt-arrival-precondition', verifyBase: 'verify-backup-receipt-arrival-precondition-2026-12-23.mjs', pins: [['upstreamSpecHash', 'fullchain']] },
  { key: 'confirmation', zh: '回执确认', specs: confirmationSpecs, validate: validateConfirmationSpec, base: 'backup-receipt-confirmation-precondition', verifyBase: 'verify-backup-receipt-confirmation-precondition-2026-12-23.mjs', pins: [['arrivalSpecHash', 'arrival']] },
  { key: 'return', zh: '回执回送', specs: returnSpecs, validate: validateReturnSpec, base: 'backup-receipt-return-precondition', verifyBase: 'verify-backup-receipt-return-precondition-2026-12-23.mjs', pins: [['deliverySpecHash', 'delivery']] },
  { key: 'archive', zh: '回执归档', specs: archiveSpecs, validate: validateArchiveSpec, base: 'backup-receipt-archive-precondition', verifyBase: 'verify-backup-receipt-archive-precondition-2026-12-23.mjs', pins: [['returnSpecHash', 'return']] },
  { key: 'query', zh: '回执查询', specs: querySpecs, validate: validateQuerySpec, base: 'backup-receipt-query-precondition', verifyBase: 'verify-backup-receipt-query-precondition-2026-12-23.mjs', pins: [['archiveSpecHash', 'archive']] },
  { key: 'export', zh: '回执导出', specs: exportSpecs, validate: validateExportSpec, base: 'backup-receipt-export-precondition', verifyBase: 'verify-backup-receipt-export-precondition-2026-12-23.mjs', pins: [['querySpecHash', 'query']] },
  { key: 'import', zh: '回执导入', specs: importSpecs, validate: validateImportSpec, base: 'backup-receipt-import-precondition', verifyBase: 'verify-backup-receipt-import-precondition-2026-12-23.mjs', pins: [['exportSpecHash', 'export']] },
  { key: 'audit', zh: '回执审计', specs: auditSpecs, validate: validateAuditSpec, base: 'backup-receipt-audit-precondition', verifyBase: 'verify-backup-receipt-audit-precondition-2026-12-23.mjs', pins: [['importSpecHash', 'import']] },
  { key: 'retention', zh: '回执留存执行', specs: retentionSpecs, validate: validateRetentionSpec, base: 'backup-receipt-retention-execution-precondition', verifyBase: 'verify-backup-receipt-retention-execution-precondition-2026-12-23.mjs', pins: [['auditSpecHash', 'audit'], ['archiveSpecHash', 'archive']] },
];
export const LAYER_KEYS = LAYERS.map(l => l.key);
export const RECONCILE_SEATS = [REGISTRAR, 'commander', 'james']; // 提案:登记席全量对账,裁席只对本席+汇总,公开不对账
export const MAX_RECONCILE_LAYERS = 12; // 提案:单次对账上限12层
export const RECONCILE_RATE_LIMIT_PER_SEAT = 10; // 提案:同席单批对账上限10次
export function layerSpecs() {
  return Object.fromEntries(LAYERS.map(l => [l.key, l.specs()]));
}
function fivePieces(l) {
  const files = [
    `${l.base}-2026-12-23-core.mjs`, l.verifyBase,
    `${l.base}-status-2026-12-23.json`, `${l.base}-page-2026-12-23.md`,
    `${l.base}-evidence-2026-12-23.md`,
  ];
  return files.map(f => ({ file: f, exists: existsSync(join(HERE, f)), bytes: existsSync(join(HERE, f)) ? statSync(join(HERE, f)).size : 0 }));
}
// 总对账闸(干跑投影):逐件过对账层(席位∩用途∩限额∩ref唯一∩只读声明),
// 逐层对版(id集/裁席/批号/席位一致/指纹钉链/五件套),逐层计入宣称单调性由链序判。
export function reconcileGate({ reconciliations = [], specsByLayer = layerSpecs(), seatRuled = false } = {}) {
  const invalid = [], results = [], seenRef = new Map(), perSeat = {};
  let duplicates = 0;
  const root = specsByLayer.ledger ?? [];
  const rootById = new Map(root.map(s => [s.id, s]));
  for (const e of reconciliations) {
    const errs = [];
    for (const k of Object.keys(e ?? {})) if (FORBIDDEN.some(f => k.toLowerCase().includes(f))) errs.push('credential-field:' + k);
    if (e?.mutate === true || e?.deleteOriginal === true || e?.overwrite === true || e?.close === true) errs.push('reconcile-must-be-readonly');
    if (!RECONCILE_SEATS.includes(e?.reconcilerSeat)) errs.push(e?.reconcilerSeat === 'public' ? 'public-reconcile-denied' : 'reconciler-seat-unknown');
    if (!e?.purpose || typeof e.purpose !== 'string' || e.purpose.length < 4) errs.push('purpose-required');
    if (!e?.reconcileRef) errs.push('reconcile-ref-missing');
    const claims = e?.claims ?? {};
    for (const k of Object.keys(claims)) if (!LAYER_KEYS.includes(k)) errs.push('unknown-layer:' + k);
    if (!errs.length) {
      perSeat[e.reconcilerSeat] = (perSeat[e.reconcilerSeat] ?? 0) + 1;
      if (perSeat[e.reconcilerSeat] > RECONCILE_RATE_LIMIT_PER_SEAT) errs.push('rate-limit-exceeded');
    }
    if (!errs.length && e.reconcileRef && seenRef.has(e.reconcileRef)) {
      if (seenRef.get(e.reconcileRef) === JSON.stringify(claims)) { duplicates++; continue; }
      errs.push('reconcile-ref-reused-different');
    }
    // 逐层对版
    const layerRows = [];
    if (!errs.length) {
      for (const l of LAYERS) {
        const specs = specsByLayer[l.key];
        if (!specs) { errs.push('layer-missing:' + l.key); continue; }
        const ids = specs.map(s => s.id);
        if (ids.length !== root.length || ids.some(id => !rootById.has(id))) errs.push('id-set-drift:' + l.key);
        for (const s of specs) {
          const r = rootById.get(s.id);
          if (!r) continue;
          if (s.rulerSeat !== r.rulerSeat) errs.push(`ruler-drift:${l.key}:${s.id}`);
          if (s.dispatchBatch !== r.dispatchBatch) errs.push(`batch-drift:${l.key}:${s.id}`);
          if (s.seatConsistent !== r.seatConsistent) errs.push(`seat-consistent-drift:${l.key}:${s.id}`);
          for (const [field, target] of l.pins) {
            const t = (specsByLayer[target] ?? []).find(x => x.id === s.id);
            if (!t || s[field] !== t.specHash) errs.push(`pin-drift:${l.key}.${field}:${s.id}`);
          }
        }
        if (l.validate) for (const s of specs) for (const x of l.validate(s)) errs.push(`spec-invalid:${l.key}:${x}`);
        const pieces = fivePieces(l);
        if (pieces.some(p => !p.exists || p.bytes === 0)) errs.push('five-pieces-incomplete:' + l.key);
        layerRows.push({ key: l.key, zh: l.zh, specs: specs.length,
          uniqueSpecHashes: new Set(specs.map(s => s.specHash).filter(Boolean)).size,
          fivePieces: pieces.filter(p => p.exists).length,
          claimedCounted: claims[l.key] ?? null });
      }
      // 计入宣称单调:流转链 delivery>=arrival>=confirmation,archive<=confirmation,读面不超archive
      const chain = ['delivery', 'arrival', 'confirmation', 'archive', 'query', 'export', 'import', 'audit', 'retention'];
      let prev = Infinity, prevKey = null;
      for (const k of chain) {
        const v = claims[k];
        if (v == null) continue;
        if (!Number.isInteger(v) || v < 0 || v > 27) { errs.push('claim-invalid:' + k); continue; }
        if (v > prev) errs.push(`claim-exceeds-upstream:${k}>${prevKey}`);
        prev = v; prevKey = k;
      }
      if (claims.ledger != null && claims.ledger !== 27) errs.push('ledger-claim-must-be-27');
      if (!seatRuled && (claims.confirmation ?? 0) > 12) errs.push('seat-unruled-counted-over-12');
      if (e?.closedClaim === true || e?.fourEvidenceClaim === true) errs.push('close-claim-forbidden');
    }
    if (errs.length) { invalid.push({ reconcileRef: e?.reconcileRef ?? null, errs }); continue; }
    seenRef.set(e.reconcileRef, JSON.stringify(claims));
    results.push({ reconcileRef: e.reconcileRef, reconcilerSeat: e.reconcilerSeat,
      layers: layerRows, layersReconciled: layerRows.length,
      counted: claims.confirmation ?? 0, archived: claims.archive ?? 0,
      held: seatRuled ? 0 : 15, closed: false, fourEvidence: '0/4' });
  }
  return { results, invalid, duplicates, queued: 0, counted: results.at(-1)?.counted ?? 0,
    archived: results.at(-1)?.archived ?? 0, closed: false, deleted: false, executable: false };
}
export async function buildReconcile() {
  const specsByLayer = layerSpecs();
  const root = specsByLayer.ledger;
  const full = Object.fromEntries(LAYER_KEYS.map(k => [k, k === 'ledger' ? 27 : 27]));
  const unruled = { ...full, delivery: 27, arrival: 27, confirmation: 12, archive: 12, query: 12, export: 12, import: 12, audit: 12, retention: 12 };
  const mk = (name, reconciliations, opts = {}) => ({ name, ...reconcileGate({ reconciliations, ...opts }) });
  const one = (claims, extra = {}) => [{ reconcileRef: 'SIM-ONLY-' + Math.random().toString(36).slice(2, 8), reconcilerSeat: REGISTRAR, purpose: 'SIM-ONLY-reconcile', claims, ...extra }];
  const drift = structuredClone(specsByLayer); drift.query[0] = { ...drift.query[0], rulerSeat: 'james' };
  const pinDrift = structuredClone(specsByLayer); pinDrift.archive[0] = { ...pinDrift.archive[0], returnSpecHash: 'deadbeef0000' };
  const idDrift = structuredClone(specsByLayer); idDrift.audit = idDrift.audit.slice(0, 26);
  const missing = structuredClone(specsByLayer); delete missing.retention;
  const scenes = [
    mk('no-reconciliation', []),
    mk('all-layers-reconciled-seat-ruled', one(full), { seatRuled: true }),
    mk('seat-unruled-counted-12-held-15', one(unruled)),
    mk('commander-reconcile', [{ reconcileRef: 'SIM-ONLY-cmd', reconcilerSeat: 'commander', purpose: 'SIM-ONLY-reconcile', claims: unruled }]),
    mk('duplicate-reconcile-idempotent', [...one(unruled).map(x => ({ ...x, reconcileRef: 'SIM-ONLY-dup' })), ...one(unruled).map(x => ({ ...x, reconcileRef: 'SIM-ONLY-dup' }))]),
    mk('claim-exceeds-upstream-denied', one({ ...unruled, archive: 27 })),
    mk('seat-unruled-overclaim-denied', one(full)),
    mk('ruler-drift-denied', one(unruled), { specsByLayer: drift }),
    mk('pin-drift-denied', one(unruled), { specsByLayer: pinDrift }),
    mk('id-set-drift-denied', one(unruled), { specsByLayer: idDrift }),
    mk('layer-missing-denied', one(unruled), { specsByLayer: missing }),
    mk('unknown-layer-denied', one({ ...unruled, bogus: 1 })),
    mk('public-denied', [{ reconcileRef: 'SIM-ONLY-pub', reconcilerSeat: 'public', purpose: 'SIM-ONLY-reconcile', claims: unruled }]),
    mk('unknown-seat-denied', [{ reconcileRef: 'SIM-ONLY-unk', reconcilerSeat: 'nobody', purpose: 'SIM-ONLY-reconcile', claims: unruled }]),
    mk('purpose-missing', [{ reconcileRef: 'SIM-ONLY-np', reconcilerSeat: REGISTRAR, claims: unruled }]),
    mk('ref-reused-different', [...one(unruled).map(x => ({ ...x, reconcileRef: 'SIM-ONLY-reuse' })), ...one(full).map(x => ({ ...x, reconcileRef: 'SIM-ONLY-reuse' }))], { seatRuled: true }),
    mk('close-claim-denied', one(unruled, { closedClaim: true })),
    mk('four-evidence-claim-denied', one(unruled, { fourEvidenceClaim: true })),
    mk('mutate-denied', one(unruled, { mutate: true })),
    mk('credential-field-invalid', one(unruled, { apiToken: 'x' })),
    mk('rate-limit-exceeded', Array.from({ length: 11 }, (_, i) => ({ reconcileRef: 'SIM-ONLY-rate-' + i, reconcilerSeat: REGISTRAR, purpose: 'SIM-ONLY-reconcile', claims: unruled }))),
  ];
  const layerRows = LAYERS.map(l => {
    const specs = specsByLayer[l.key], pieces = fivePieces(l);
    return { key: l.key, zh: l.zh, specs: specs.length,
      specErrors: l.validate ? specs.flatMap(s => l.validate(s)).length : 0,
      uniqueSpecHashes: new Set(specs.map(s => s.specHash).filter(Boolean)).size,
      fivePieces: pieces.filter(p => p.exists && p.bytes > 0).length,
      fivePieceBytes: pieces.reduce((a, p) => a + p.bytes, 0),
      pins: l.pins.map(([f, t]) => `${f}->${t}`) };
  });
  const d = {
    organ: 'backup', operator: REGISTRAR, layers: layerRows, layerCount: LAYERS.length,
    totalReceipts: root.length,
    batchSizes: Object.fromEntries([...new Set(root.map(s => s.dispatchBatch))].sort((a, b) => a - b).map(b => [b, root.filter(s => s.dispatchBatch === b).length])),
    commanderReceipts: root.filter(s => s.rulerSeat === 'commander').length,
    jamesReceipts: root.filter(s => s.rulerSeat === 'james').length,
    seatMismatchReceipts: root.filter(s => !s.seatConsistent).length,
    seatMismatchBatches: [...new Set(root.filter(s => !s.seatConsistent).map(s => s.dispatchBatch))].sort(),
    totalSpecs: layerRows.reduce((a, l) => a + l.specs, 0),
    totalSpecErrors: layerRows.reduce((a, l) => a + l.specErrors, 0),
    fivePieceSets: layerRows.filter(l => l.fivePieces === 5).length,
    fivePieceBytes: layerRows.reduce((a, l) => a + l.fivePieceBytes, 0),
    pinEdges: LAYERS.reduce((a, l) => a + l.pins.length, 0),
    upstreamCountedNow: receiptStates({}).gate.counted,
    scenes, trueReconciliations: 0, trueCounted: 0, trueArchived: 0, fourEvidence: '0/4',
    judgement: 'receipt-full-chain-total-reconciliation-precondition-awaiting-reconciliations',
    boundary: '总对账齐≠已计入≠已归档≠已关闭≠四证齐(仍0/4);12层同一批27封逐封对版(id/裁席/批号/席位一致),指纹钉链11边,五件套逐层齐,计入宣称沿链单调不超上层,席位未裁计入上限12连带held15,席位不一致6封(批3/5)待指挥官裁不擅自合并,登记席全量对账裁席本席加汇总公开挡,单次上限12层与同席限速10次提案',
    executed: false, dispatched: false, registered: false, cardShown: false, remoteWritten: false,
    decrypted: false, mounted: false, workflowModified: false, credentialTouched: false,
    deployed: false, accepted: false, closed: false, sent: false, deleted: false, ruling: null,
  };
  d.fingerprint = sha(JSON.stringify(layerRows.map(l => [l.key, l.specs, l.uniqueSpecHashes, l.fivePieces]))).slice(0, 12);
  return d;
}
export function validateReconcile(d) {
  const errs = [];
  if (d.layerCount !== 12 || d.totalReceipts !== 27 || d.totalSpecs !== 324) errs.push('层数/封数漂移');
  if (d.commanderReceipts !== 19 || d.jamesReceipts !== 8) errs.push('裁席漂移');
  if (JSON.stringify(d.batchSizes) !== JSON.stringify({ 1: 4, 2: 2, 3: 9, 4: 3, 5: 3, 7: 5, 8: 1 })) errs.push('批封数漂移');
  if (d.seatMismatchReceipts !== 6 || d.seatMismatchBatches.join(',') !== '3,5') errs.push('席位不一致漂移');
  if (d.totalSpecErrors !== 0) errs.push('规格错漂移:' + d.totalSpecErrors);
  if (d.fivePieceSets !== 12) errs.push('五件套漂移:' + d.fivePieceSets);
  if (d.pinEdges !== 11) errs.push('钉链边漂移');
  for (const l of d.layers) if (l.specs !== 27 || l.fivePieces !== 5) errs.push('层漂移:' + l.key);
  if (d.upstreamCountedNow !== 0) errs.push('上游真计入漂移');
  const sc = Object.fromEntries(d.scenes.map(s => [s.name, s]));
  if (sc['no-reconciliation']?.results.length !== 0) errs.push('基础场景漂移');
  const full = sc['all-layers-reconciled-seat-ruled'];
  if (full?.results[0]?.layersReconciled !== 12 || full?.counted !== 27 || full?.closed !== false) errs.push('全层对账漂移');
  const un = sc['seat-unruled-counted-12-held-15'];
  if (un?.counted !== 12 || un?.results[0]?.held !== 15) errs.push('席位未裁漂移');
  if (sc['duplicate-reconcile-idempotent']?.results.length !== 1 || sc['duplicate-reconcile-idempotent']?.duplicates !== 1) errs.push('重复对账双记');
  if (sc['rate-limit-exceeded']?.results.length !== RECONCILE_RATE_LIMIT_PER_SEAT || !sc['rate-limit-exceeded']?.invalid.length) errs.push('限速漂移');
  for (const n of ['claim-exceeds-upstream-denied', 'seat-unruled-overclaim-denied', 'ruler-drift-denied',
    'pin-drift-denied', 'id-set-drift-denied', 'layer-missing-denied', 'unknown-layer-denied',
    'public-denied', 'unknown-seat-denied', 'purpose-missing', 'ref-reused-different',
    'close-claim-denied', 'four-evidence-claim-denied', 'mutate-denied', 'credential-field-invalid'])
    if (!sc[n]?.invalid?.length) errs.push(n + '未挡');
  if (d.trueReconciliations || d.trueCounted || d.trueArchived || d.fourEvidence !== '0/4') errs.push('真数漂移');
  for (const k of ['executed', 'dispatched', 'registered', 'cardShown', 'accepted', 'closed', 'sent', 'deleted'])
    if (d[k] !== false) errs.push(`${k}须false`);
  if (d.ruling !== null) errs.push('ruling须null');
  return errs;
}
export function renderPage(d) {
  return `# 备份回执全链总对账前置包(2026-12-23,未发送)\n\n判定 ${d.judgement};${d.layerCount}层共${d.totalSpecs}份规格(每层${d.totalReceipts}封,批封数${JSON.stringify(d.batchSizes)},指挥官${d.commanderReceipts}/James${d.jamesReceipts})五件套${d.fivePieceSets}/12、钉链${d.pinEdges}边、规格错${d.totalSpecErrors},真对账0、真计入0、席位不一致${d.seatMismatchReceipts}封(批${d.seatMismatchBatches.join('/')})待裁、四证0/4。\n\n${d.boundary}\n`;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv.some(x => ['--execute', '--dispatch', '--register', '--show-card', '--close', '--send', '--ack', '--deliver', '--return', '--archive', '--delete', '--query', '--export', '--import', '--audit', '--retain', '--purge', '--reconcile'].includes(x))) {
    console.error('拒绝:回执全链总对账前置包只读本地不派发不真写'); process.exit(2);
  }
  const d = await buildReconcile();
  const errs = validateReconcile(d);
  if (process.argv.includes('--write')) {
    writeFileSync(join(HERE, 'backup-receipt-full-chain-total-reconciliation-precondition-status-2026-12-23.json'), JSON.stringify(d, null, 2) + '\n');
    writeFileSync(join(HERE, 'backup-receipt-full-chain-total-reconciliation-precondition-page-2026-12-23.md'), renderPage(d));
  }
  console.log(JSON.stringify({ judgement: d.judgement, layerCount: d.layerCount, totalSpecs: d.totalSpecs,
    fivePieceSets: d.fivePieceSets, pinEdges: d.pinEdges, totalSpecErrors: d.totalSpecErrors,
    scenes: d.scenes.map(s => `${s.name}:results${s.results.length}/counted${s.counted}/invalid${s.invalid.length}`),
    fourEvidence: d.fourEvidence, fingerprint: d.fingerprint, validateErrs: errs }, null, 2));
  process.exit(1); // 四证0/4报警态
}
