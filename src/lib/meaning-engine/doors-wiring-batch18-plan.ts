// 意义引擎真接线漏门补批 · 第十八批(4门)名单登记 (掌舵人2026-12-25 14:38令
// 开始真接线、14:40全权授权 · liudi-real-s6w10-1225)
// 名单:thecocktaildb-search/themealdb-search/tvmaze-shows-search/ucsc-genomes,
// 为第十五批字母序尾部未登门;诚实明标:此4门已于第十七批(batch17)以
// batch15-tail-unregistered 补登,本批为漏门补批复核登记,不双计扩接门数,
// 施工时以一批为准、另一批作废待指挥官裁。快照:实盘 *true-chain.ts 208 件,
// doors-overview.ts 已 import 真接线 92 件,未接 116 件,此4门均在未接集。
// 避重复门 96/138/139/143/145/172 与 190 pending(无 true-chain 文件,不入批)。
// 本文件只登记名单与状态,不改 doors-overview.ts,pending≠已接线。
// delivered=false accepted=false price=null chainClosed=false:未送达、未验收、未闭环。

export interface WiringBatch18Door {
  id: string;
  trueChainFile: string;
  status: 'pending';
  note: 'batch15-tail-unregistered';
  alsoRegisteredInBatch17: true;
}

export interface DoorsWiringBatch18Plan {
  kind: 'meaning-engine-doors-wiring-batch18-plan';
  snapshotAt: string;
  batch: 18;
  status: 'pending';
  doors: WiringBatch18Door[];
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

export const DOORS_WIRING_BATCH18_PLAN: DoorsWiringBatch18Plan = {
  kind: 'meaning-engine-doors-wiring-batch18-plan',
  snapshotAt: '2026-12-25T15:03:53+08:00',
  batch: 18,
  status: 'pending',
  doors: [
    { id: 'thecocktaildb-search', trueChainFile: 'thecocktaildb-search-true-chain.ts', status: 'pending', note: 'batch15-tail-unregistered', alsoRegisteredInBatch17: true },
    { id: 'themealdb-search', trueChainFile: 'themealdb-search-true-chain.ts', status: 'pending', note: 'batch15-tail-unregistered', alsoRegisteredInBatch17: true },
    { id: 'tvmaze-shows-search', trueChainFile: 'tvmaze-shows-search-true-chain.ts', status: 'pending', note: 'batch15-tail-unregistered', alsoRegisteredInBatch17: true },
    { id: 'ucsc-genomes', trueChainFile: 'ucsc-genomes-true-chain.ts', status: 'pending', note: 'batch15-tail-unregistered', alsoRegisteredInBatch17: true },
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
    wiredInOverview: 92,
    unwiredTrueChain: 116,
    batchDoors: 4,
    delivered: 0,
    chainClosed: 0,
  },
  delivered: false,
  accepted: false,
  price: null,
  chainClosed: false,
};
