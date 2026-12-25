// 意义引擎真接线扩接第四批准备 · 批次名单登记 (掌舵人2026-12-25 14:38令开始真接线、
// 14:40全权授权 · liudi-real-s4w3-1225)
// 快照口径:实盘 *true-chain.ts 208 件,doors-overview.ts 已 import 真接线 62 件
// (含 S1 扩接第一批约10门与第二批10门已接),未接 146 件;本批取未接集字母序第21-30门登记 pending
// (已剔除第二批10门、第三批10门与 bls-labor/cdc-mortality 等已在总览走 send-judge
// 路径的门,注册表 inOverviewViaSendJudgeOnly,不重复扩接),避重复门
// 96/138/139/143/145/172 与 190 pending(此 7 件无 true-chain 文件,不入批)。
// 本文件只登记批次名单与状态,不改 doors-overview.ts 本体(防与扩接施工冲突),
// pending≠已接线,不冒充扩接完成。
// delivered=false accepted=false price=null chainClosed=false:未经 gw 真发出、未验收、未闭环。

export interface WiringBatch4Door {
  id: string;
  trueChainFile: string;
  status: 'pending';
}

export interface DoorsWiringBatch4Plan {
  kind: 'meaning-engine-doors-wiring-batch4-plan';
  snapshotAt: string;
  batch: 4;
  status: 'pending';
  doors: WiringBatch4Door[];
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

export const DOORS_WIRING_BATCH4_PLAN: DoorsWiringBatch4Plan = {
  kind: 'meaning-engine-doors-wiring-batch4-plan',
  snapshotAt: '2026-12-25T14:43:14+08:00',
  batch: 4,
  status: 'pending',
  doors: [
    { id: 'coinbase-currencies', trueChainFile: 'coinbase-currencies-true-chain.ts', status: 'pending' },
    { id: 'coinpaprika-coins', trueChainFile: 'coinpaprika-coins-true-chain.ts', status: 'pending' },
    { id: 'dailymed-spls', trueChainFile: 'dailymed-spls-true-chain.ts', status: 'pending' },
    { id: 'datagouvfr-datasets', trueChainFile: 'datagouvfr-datasets-true-chain.ts', status: 'pending' },
    { id: 'datagovsg-air-temperature', trueChainFile: 'datagovsg-air-temperature-true-chain.ts', status: 'pending' },
    { id: 'datagovuk-packages', trueChainFile: 'datagovuk-packages-true-chain.ts', status: 'pending' },
    { id: 'datamuse-words', trueChainFile: 'datamuse-words-true-chain.ts', status: 'pending' },
    { id: 'dbnomics-datasets', trueChainFile: 'dbnomics-datasets-true-chain.ts', status: 'pending' },
    { id: 'dbpedia-cities', trueChainFile: 'dbpedia-cities-true-chain.ts', status: 'pending' },
    { id: 'deezer-search', trueChainFile: 'deezer-search-true-chain.ts', status: 'pending' },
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
    wiredInOverview: 62,
    unwiredTrueChain: 146,
    batchDoors: 10,
    delivered: 0,
    chainClosed: 0,
  },
  delivered: false,
  accepted: false,
  price: null,
  chainClosed: false,
};
