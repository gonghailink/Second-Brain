// doors-auto-acquire-evidence — 自动化获取升级第五片：四片证据快照
// 掌舵人 2026-12-25 16:09 设计律 + 指挥官 16:14 订正：不是新起炉灶，
// 是现役农场加引擎管线升级成总线触发、会员开关、偏差验收。
// 本片只钉证据快照：四片字节/sha/判定一处可查；默认关 fail-closed，
// 不真抓取、不碰 D1、不点火。证据快照≠已跑通≠已送达≠闭环≠验收。
// delivered=false accepted=false price=null chainClosed=false local-unpushed

export interface AutoAcquirePieceEvidence {
  piece: 'queue' | 'bus-trigger' | 'deviation-ledger' | 'consumer';
  path: string;
  bytes: number;
  sha256: string;
  verdict: string;
}

export const AUTO_ACQUIRE_EVIDENCE_SNAPSHOT = {
  snapshotAt: '2026-12-25T16:21:00+08:00',
  code: 'liudi-auto-s1w22-1225',
  enabled: false,
  delivered: false,
  accepted: false,
  price: null,
  chainClosed: false,
  pieces: [
    {
      piece: 'queue',
      path: 'src/lib/meaning-engine/doors-auto-acquire-queue.ts',
      bytes: 8273,
      sha256: '51111dbb46c149753a5113fbdeb18a10f06f43eb4b3b5460d70bab23b2fd6911',
      verdict: '队列登记模型建成，增源只改队列、合法门优先、默认关；登记≠抓取≠入仓',
    },
    {
      piece: 'bus-trigger',
      path: 'src/lib/meaning-engine/doors-auto-acquire-bus-trigger.ts',
      bytes: 10390,
      sha256: '08c044366b646a47cfc853490095f2c3e8a86fe179789a4d7e6b44a22f6e0188',
      verdict: '总线触发+会员开关+偏差验收建模，五闸 fail-closed；模型≠已真触发',
    },
    {
      piece: 'deviation-ledger',
      path: 'src/lib/meaning-engine/doors-auto-acquire-deviation-ledger.ts',
      bytes: 6210,
      sha256: '4e51ab7f9882cede858e66b032b5344941845bc5c22bea192e7a26c7f9f79930',
      verdict: '偏差清单验收台账建成，未销清零才过；台账≠偏差已修复',
    },
    {
      piece: 'consumer',
      path: 'src/lib/meaning-engine/doors-auto-acquire-consumer.ts',
      bytes: 8941,
      sha256: '78fc4e3dab2caf874c4e61e583faec0d756ae661daea2eefc774a7412a272c06',
      verdict: '四步消费口径串通，三开关默认全关；串通≠真抓取已跑',
    },
  ] as AutoAcquirePieceEvidence[],
  totalBytes: 33814,
  // 指挥官 2026-12-25 16:09 报数：本席未独立核验，不冒充实测
  commanderReported: {
    rwanda220: { gateStatus: 200, sampleEntries: 5, total: 282 },
    burundi221: 'disconnected-pending',
    southSudan222: 'disconnected-pending',
    independentlyVerified: false,
  },
  // 真数未翻
  trueNumbers: {
    membership: '0/15',
    threeLocks: '0/17',
    semantic: '0/68',
    strategist: '0/31',
    erp: '0/29',
    backup: '1/4',
    clerical: '196/201',
    delivered: 0,
    chainClosed: 0,
    d1ReadPercent: 86.2,
  },
} as const;

export function assertAutoAcquireEvidenceAllowed(enabled: boolean): void {
  if (!enabled) throw new Error('auto-acquire evidence disabled (fail-closed)');
}

export function autoAcquireEvidenceSummary(enabled = false) {
  assertAutoAcquireEvidenceAllowed(enabled);
  const s = AUTO_ACQUIRE_EVIDENCE_SNAPSHOT;
  return {
    pieces: s.pieces.length,
    totalBytes: s.pieces.reduce((n, p) => n + p.bytes, 0),
    delivered: s.delivered,
    accepted: s.accepted,
    price: s.price,
    chainClosed: s.chainClosed,
    independentlyVerified: s.commanderReported.independentlyVerified,
  };
}
