// 意义引擎真接线扩接第三批准备 · 批次名单登记 (掌舵人2026-12-25 14:38令开始真接线、
// 14:40全权授权 · liudi-real-s6w2-1225)
// 快照口径:实盘 *true-chain.ts 208 件,doors-overview.ts 已 import 真接线 52 件
// (含 S1 扩接第一批约10门),未接 156 件;本批取未接集字母序第11-20门登记 pending
// (已剔除第二批10门与 bls-labor/cdc-mortality 等已在总览走 send-judge 路径的门,
// 注册表 inOverviewViaSendJudgeOnly,不重复扩接),避重复门 96/138/139/143/145/172
// 与 190 pending(此 7 件无 true-chain 文件,不入批)。
// 本文件只登记批次名单与状态,不改 doors-overview.ts 本体(防与 S1 扩接施工冲突),
// pending≠已接线,不冒充扩接完成。
// delivered=false accepted=false price=null chainClosed=false:未经 gw 真发出、未验收、未闭环。

export interface WiringBatch3Door {
  id: string;
  trueChainFile: string;
  status: 'pending';
}

export interface DoorsWiringBatch3Plan {
  kind: 'meaning-engine-doors-wiring-batch3-plan';
  snapshotAt: string;
  batch: 3;
  status: 'pending';
  doors: WiringBatch3Door[];
  excludedSlots: { doorNumber: number; kind: 'duplicate' | 'pending' }[];
  totals: {
    trueChainFiles: number;
    wiredInOverview: number;
    unwiredTrueChain: number;
    batchDoors: number;
    delivered: 0;
    chainClosed: 0;
  };
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export const DOORS_WIRING_BATCH3_PLAN: DoorsWiringBatch3Plan = {
  kind: 'meaning-engine-doors-wiring-batch3-plan',
  snapshotAt: '2026-12-25T14:42:48+08:00',
  batch: 3,
  status: 'pending',
  doors: [
    { id: 'celestrak-stations', trueChainFile: 'celestrak-stations-true-chain.ts', status: 'pending' },
    { id: 'cern-opendata-records', trueChainFile: 'cern-opendata-records-true-chain.ts', status: 'pending' },
    { id: 'cfpb-complaints', trueChainFile: 'cfpb-complaints-true-chain.ts', status: 'pending' },
    { id: 'chesscom-leaderboards', trueChainFile: 'chesscom-leaderboards-true-chain.ts', status: 'pending' },
    { id: 'chucknorris-categories', trueChainFile: 'chucknorris-categories-true-chain.ts', status: 'pending' },
    { id: 'cisa-kev', trueChainFile: 'cisa-kev-true-chain.ts', status: 'pending' },
    { id: 'citybikes-networks', trueChainFile: 'citybikes-networks-true-chain.ts', status: 'pending' },
    { id: 'clinicaltables-rxterms', trueChainFile: 'clinicaltables-rxterms-true-chain.ts', status: 'pending' },
    { id: 'cms-provider-datasets', trueChainFile: 'cms-provider-datasets-true-chain.ts', status: 'pending' },
    { id: 'codeforces-contests', trueChainFile: 'codeforces-contests-true-chain.ts', status: 'pending' },
  ],
  excludedSlots: [
    { doorNumber: 96, kind: 'duplicate' },
    { doorNumber: 138, kind: 'duplicate' },
    { doorNumber: 139, kind: 'duplicate' },
    { doorNumber: 143, kind: 'duplicate' },
    { doorNumber: 145, kind: 'duplicate' },
    { doorNumber: 172, kind: 'duplicate' },
    { doorNumber: 190, kind: 'pending' },
  ],
  totals: {
    trueChainFiles: 208,
    wiredInOverview: 52,
    unwiredTrueChain: 156,
    batchDoors: 10,
    delivered: 0,
    chainClosed: 0,
  },
  delivered: false,
  accepted: false,
  price: null,
  chainClosed: false,
};
